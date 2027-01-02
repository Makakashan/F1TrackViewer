"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import type { CameraPreset } from "@/components/track/track-viewer";
import { seenFrom } from "@/data/opening-views";
import { isRebuilt } from "@/lib/circuit-meta";
import { frameLap } from "@/lib/track/lap-framing";

type OrbitLike = THREE.EventDispatcher<{ start: object }> & { target: THREE.Vector3; update: () => void };

/** The site's name lies over the top of the screen, and under it a note where the circuit is a white model. */
const TOP_PX = 70;
const NOTE_PX = 45;
/** Points of the lap it is framed by. */
const POINTS = 160;
/** How high over the horizon each view looks down from. Straight down leaves the map's turn to chance. */
const ELEVATION_DEG: Record<CameraPreset, number> = { iso: 42, top: 88, side: 14 };

/** Fills the screen with the lap when a circuit comes up, and again from the side the user asks for. */
export default function MapCamera({ circuitId, curve, preset }: { circuitId: string; curve: THREE.Curve<THREE.Vector3>; preset?: CameraPreset | null }) {
  const camera = useThree((state) => state.camera) as THREE.PerspectiveCamera;
  const controls = useThree((state) => state.controls) as OrbitLike | null;
  const { width, height } = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);

  /** The circuit and view the user has taken the camera from: heights that arrive late, or a turned phone, must not take it back. */
  const taken = useRef<string | null>(null);
  const view = `${circuitId} ${preset ?? "iso"}`;
  useEffect(() => {
    const take = () => {
      taken.current = view;
    };
    controls?.addEventListener("start", take);
    return () => controls?.removeEventListener("start", take);
  }, [controls, view]);

  useEffect(() => {
    if (!controls || taken.current === view) return;
    const { position, target } = frameLap(curve.getPoints(POINTS), { fovDeg: camera.fov, width, height, topPx: TOP_PX + (isRebuilt(circuitId) ? 0 : NOTE_PX) }, {
      fromDeg: seenFrom(circuitId),
      isEven: preset === "side",
      elevationDeg: ELEVATION_DEG[preset ?? "iso"],
    });
    camera.position.set(position.x, position.y, position.z);
    controls.target.set(target.x, target.y, target.z);
    controls.update();
    invalidate();
  }, [view, circuitId, preset, curve, camera, controls, width, height, invalidate]);

  return null;
}
