"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { GridSlot } from "@/lib/race/start-grid";
import type { PoseAt } from "@/components/three/start-grid-cars";
import type { RaceController } from "@/hooks/use-race-simulation";
import { interpolateCarPose } from "@/lib/race/race-sim";
import { useLookLab } from "@/lib/look-lab";
import { CAMERA_FOV_DEG } from "@/lib/scene-config";

export interface RaceCameraRigProps {
  slots: GridSlot[];
  /** Index into `slots` — which car the camera is on. */
  focusIndex: number;
  raceSim?: RaceController | null;
  poseAt?: PoseAt;
  /** Whether the rig owns the camera. The HUD owns this state, not the rig. */
  follow?: boolean;
  /** The user took the camera — a drag, or a movement key. */
  onDetach?: () => void;
  /** Which circuit these slots belong to; a rebuilt centreline is not a new one. */
  circuitId?: string;
}

/** How far ahead of the car the camera sits on the grid, and how high. */
const DISTANCE_M = 35;
const HEIGHT_M = 16;
/** Sideways offset, for a three-quarter view rather than a head-on one. */
const LATERAL_M = 13;

/** Aim a little above the floor — the car's body, not the tarmac under it. */
const TARGET_HEIGHT_M = 0.9;

/** How the follow target catches the car. */
const VELOCITY_RATE = 9;
const ERROR_RATE = 7;

/**
 * Free-camera pan speed in m/s and the Shift multiplier. Flat, since orbit
 * distance in free flight is a leftover of the last zoom.
 */
const PAN_M_S = 30;
const PAN_BOOST = 5;
/** Free-camera yaw around the target, in radians per second. */
const YAW_RATE = 1.6;
/** Longest step a key press may move the camera, in seconds. */
const MAX_INPUT_STEP_S = 1 / 30;

const UP = new THREE.Vector3(0, 1, 0);
const NOSE = new THREE.Vector3(0, 0, 1);

/** Keys that take the camera off the car and into free flight. */
const PAN_KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD"]);
/** Keys that spin the view in place — they work in both modes. */
const YAW_KEYS = new Set(["KeyQ", "KeyE"]);
/** Held for a faster pan. Tracked, but never enough on its own to detach. */
const BOOST_KEYS = new Set(["ShiftLeft", "ShiftRight"]);

type OrbitLike = {
  target: THREE.Vector3;
  enablePan: boolean;
  domElement: HTMLElement | null;
  update: () => void;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
};

function isTypingTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  if (!element) return false;
  return (
    element.tagName === "INPUT" ||
    element.tagName === "TEXTAREA" ||
    element.isContentEditable
  );
}

/** The camera in race mode: glued to a car when `follow` is on, WASD flight when it is off. */
export default function RaceCameraRig({
  slots,
  focusIndex,
  raceSim,
  poseAt,
  follow = true,
  onDetach,
  circuitId,
}: RaceCameraRigProps) {
  const camera = useThree((state) => state.camera);
  const controls = useThree((state) => state.controls) as OrbitLike | null;
  const invalidate = useThree((state) => state.invalidate);
  const getState = useThree((state) => state.get);
  // The look spike's helicopter camera replaces the chase shot while it is on.
  const heli = useLookLab((s) => s.enabled);
  const heliHeight = useLookLab((s) => s.heliHeightM);
  const heliBack = useLookLab((s) => s.heliBackM);
  const heliLateral = useLookLab((s) => s.heliLateralM);
  const heliFov = useLookLab((s) => s.heliFovDeg);
  const lastKey = useRef<string | null>(null);
  const pressed = useRef<Set<string>>(new Set());
  // Set when the rig owes the camera a framing.
  const needsFraming = useRef(true);
  // Where the camera sits in the followed car's own frame — across, up, ahead.
  const localOffset = useRef<THREE.Vector3 | null>(null);
  const knownCircuit = useRef<string | undefined>(undefined);
  /** The side of the grid the framed car stands on: the camera keeps over the road, not the verge. */
  const framedSide = useRef<1 | -1>(1);
  const scratch = useRef({
    position: new THREE.Vector3(),
    quaternion: new THREE.Quaternion(),
    forward: new THREE.Vector3(),
    across: new THREE.Vector3(),
    desired: new THREE.Vector3(),
    target: new THREE.Vector3(),
    move: new THREE.Vector3(),
    offset: new THREE.Vector3(),
    lastTarget: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    step: new THREE.Vector3(),
    local: new THREE.Vector3(),
  });

  /** Camera position for a car frame, from the stored offset or the default. */
  function placeCamera(
    origin: THREE.Vector3,
    forward: THREE.Vector3,
    across: THREE.Vector3,
    out: THREE.Vector3,
  ) {
    const offset = localOffset.current;
    const ox = offset ? offset.x : -framedSide.current * (heli ? heliLateral : LATERAL_M);
    const oy = offset ? offset.y : heli ? heliHeight : HEIGHT_M;
    const oz = offset ? offset.z : heli ? -heliBack : DISTANCE_M;
    out
      .copy(origin)
      .addScaledVector(across, ox)
      .addScaledVector(UP, oy)
      .addScaledVector(forward, oz);
  }

  /** The reverse: remember where the user has left the camera. */
  function rememberCamera(
    origin: THREE.Vector3,
    forward: THREE.Vector3,
    across: THREE.Vector3,
  ) {
    const s = scratch.current;
    s.local.copy(camera.position).sub(origin);
    localOffset.current = (localOffset.current ?? new THREE.Vector3()).set(
      s.local.dot(across),
      s.local.dot(UP),
      s.local.dot(forward),
    );
  }

  // Movement keys are held, not tapped, so they are polled per frame.
  useEffect(() => {
    const keys = pressed.current;
    const onKeyDown = (event: KeyboardEvent) => {
      const pan = PAN_KEYS.has(event.code);
      const yaw = YAW_KEYS.has(event.code);
      const boost = BOOST_KEYS.has(event.code);
      if ((!pan && !yaw && !boost) || isTypingTarget(event.target)) return;
      keys.add(event.code);
      if (pan) onDetach?.();
      invalidate();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      keys.delete(event.code);
    };
    const onBlur = () => keys.clear();
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      keys.clear();
    };
  }, [invalidate, onDetach]);

  // A follow pulls a panned view back to its car, so while it lasts a pan is not one: a mouse's
  // takes the camera off the car, and two fingers only zoom.
  useEffect(() => {
    const orbit = getState().controls as unknown as OrbitLike | null;
    if (!orbit) return;
    orbit.enablePan = !follow;
    if (!follow) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === "touch" || !orbit.domElement?.contains(event.target as Node)) return;
      if (event.button !== 2 && !(event.button === 0 && (event.ctrlKey || event.metaKey || event.shiftKey))) return;
      // Before the controls hear of the press, or its own drag would do nothing.
      orbit.enablePan = true;
      onDetach?.();
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    return () => window.removeEventListener("pointerdown", onPointerDown, true);
  }, [getState, controls, follow, onDetach]);

  const racing =
    !!raceSim && raceSim.phase !== "standby" && raceSim.phase !== "lights";

  useEffect(() => {
    if (follow) needsFraming.current = true;
  }, [follow, focusIndex, racing]);

  // New knobs drop whatever the user had orbited to, so the frame shows what they set.
  useEffect(() => {
    localOffset.current = null;
    lastKey.current = null;
    needsFraming.current = true;
    invalidate();
  }, [heli, heliHeight, heliBack, heliLateral, invalidate]);

  useEffect(() => {
    const lens = getState().camera;
    if (!(lens instanceof THREE.PerspectiveCamera)) return;
    lens.fov = heli ? heliFov : CAMERA_FOV_DEG;
    lens.updateProjectionMatrix();
    invalidate();
    return () => {
      lens.fov = CAMERA_FOV_DEG;
      lens.updateProjectionMatrix();
    };
  }, [getState, heli, heliFov, invalidate]);

  // Parked framing on the grid.
  useEffect(() => {
    const slot = slots[focusIndex];
    // Back from free flight the car is framed again.
    if (!follow) lastKey.current = null;
    if (!slot || !controls || racing || !follow) return;

    // Re-framing on every render would undo the user's own orbit, and the editor
    // rebuilds the grid with every drag of a slider.
    const key = `${circuitId}:${focusIndex}`;
    if (lastKey.current === key) return;
    lastKey.current = key;

    // A different circuit is a different scene; the old framing means nothing in it.
    // The editor rebuilds the centreline as it is dragged, and that is the same circuit.
    if (knownCircuit.current !== circuitId) {
      knownCircuit.current = circuitId;
      localOffset.current = null;
    }

    const target = slot.position.clone().addScaledVector(UP, TARGET_HEIGHT_M);

    if (localOffset.current && framedSide.current !== slot.side) localOffset.current.x *= -1;
    framedSide.current = slot.side;
    placeCamera(slot.position, slot.forward.clone().setY(0).normalize(), slot.across, camera.position);
    camera.lookAt(target);

    controls.target.copy(target);
    controls.update();
    invalidate();
  }, [
    slots,
    circuitId,
    focusIndex,
    camera,
    controls,
    invalidate,
    racing,
    follow,
    heli,
    heliHeight,
    heliBack,
    heliLateral,
  ]);

  useFrame((_, delta) => {
    if (!controls) return;
    const s = scratch.current;
    const keys = pressed.current;

    const inputStep = Math.min(delta, MAX_INPUT_STEP_S);

    // Q/E spin the view around whatever it is looking at, in either mode.
    const yaw = (keys.has("KeyQ") ? 1 : 0) - (keys.has("KeyE") ? 1 : 0);
    if (yaw !== 0) {
      s.offset.copy(camera.position).sub(controls.target);
      s.offset.applyAxisAngle(UP, yaw * YAW_RATE * inputStep);
      camera.position.copy(controls.target).add(s.offset);
      controls.update();
      invalidate();
    }

    // Free flight: WASD pans in the camera's ground plane.
    if (!follow && keys.size > 0) {
      camera.getWorldDirection(s.forward);
      s.forward.y = 0;
      if (s.forward.lengthSq() < 1e-6) s.forward.set(0, 0, -1);
      s.forward.normalize();
      s.across.crossVectors(s.forward, UP).normalize();

      s.move.set(0, 0, 0);
      if (keys.has("KeyW")) s.move.add(s.forward);
      if (keys.has("KeyS")) s.move.sub(s.forward);
      if (keys.has("KeyD")) s.move.add(s.across);
      if (keys.has("KeyA")) s.move.sub(s.across);
      if (s.move.lengthSq() > 0) {
        const boost = keys.has("ShiftLeft") || keys.has("ShiftRight");
        const span = PAN_M_S * (boost ? PAN_BOOST : 1);
        s.move.normalize().multiplyScalar(span * inputStep);
        camera.position.add(s.move);
        controls.target.add(s.move);
      }

      controls.update();
      // Holding a key must keep frames coming when the loop is on demand.
      invalidate();
      return;
    }

    // Parked on the grid, the car is not moving, so there is nothing to track.
    if (follow && !racing) {
      const slot = slots[focusIndex];
      if (slot) rememberCamera(slot.position, s.forward.copy(slot.forward).setY(0).normalize(), slot.across);
      return;
    }

    // Follow.
    if (!follow || !racing) return;
    if (!raceSim || !poseAt) return;
    const state = raceSim.stateRef.current;
    const car = state?.cars[focusIndex];
    if (!car) return;

    const pose = interpolateCarPose(car, raceSim.alphaRef.current);
    poseAt(pose.s, pose.lateral, s.position, s.quaternion, pose.heading);
    s.target.copy(s.position).addScaledVector(UP, TARGET_HEIGHT_M);

    // Level, or the view would nod with every rise of the road.
    s.forward.copy(NOSE).applyQuaternion(s.quaternion).setY(0).normalize();
    s.across.crossVectors(s.forward, UP).normalize();

    if (needsFraming.current) {
      // Whatever view the user last had on a car.
      needsFraming.current = false;
      placeCamera(s.position, s.forward, s.across, camera.position);
      controls.target.copy(s.target);
      camera.lookAt(s.target);
      controls.update();
      s.lastTarget.copy(s.target);
      s.velocity.set(0, 0, 0);
      return;
    }

    // Velocity feed-forward plus error correction.
    if (delta > 1e-4) {
      s.step.copy(s.target).sub(s.lastTarget).divideScalar(delta);
      s.velocity.lerp(s.step, 1 - Math.exp(-VELOCITY_RATE * delta));
    }
    s.lastTarget.copy(s.target);

    s.move.copy(s.velocity).multiplyScalar(delta);
    s.offset
      .copy(s.target)
      .sub(controls.target)
      .sub(s.move)
      .multiplyScalar(1 - Math.exp(-ERROR_RATE * delta));
    s.move.add(s.offset);

    controls.target.add(s.move);
    camera.position.add(s.move);
    controls.update();

    // Read back rather than track the drag: the user orbits through OrbitControls.
    rememberCamera(s.position, s.forward, s.across);
  });

  return null;
}
