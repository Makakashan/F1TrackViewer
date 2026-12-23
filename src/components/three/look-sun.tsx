"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useLookLab } from "@/lib/look-lab";
import type { Daylight } from "@/lib/env/city-loader";
import { DEFAULT_EXPOSURE } from "@/lib/scene-config";

/** Half the side of the shadow box: a helicopter frame and a margin round it. */
const SHADOW_EXTENT_M = 110;
const SUN_DISTANCE_M = 400;
const SHADOW_MAP_SIZE = 2048;

type Targeted = { target: THREE.Vector3 };

interface LookSunProps {
  /** The sun crosses the south of the sky north of the equator, and the north of it south of that. */
  latitude: number;
  /** What the ground throws back up at the walls. */
  bounce: string;
  /** The place's own light, which the knobs then turn up and down. */
  daylight?: Daylight;
}

/**
 * The spike's light: sky fill and one sun whose shadow box rides along with what
 * the camera is looking at, so a single map stays sharp in the helicopter frame.
 */
export default function LookSun({ latitude, bounce, daylight }: LookSunProps) {
  const light = useRef<THREE.DirectionalLight>(null);
  const controls = useThree((state) => state.controls) as Targeted | null;
  const get = useThree((state) => state.get);
  const invalidate = useThree((state) => state.invalidate);
  const azimuth = useLookLab((s) => s.sunAzimuthDeg);
  const elevation = useLookLab((s) => s.sunElevationDeg);
  const sunIntensity = useLookLab((s) => s.sunIntensity);
  const skyIntensity = useLookLab((s) => s.skyIntensity);
  const exposure = useLookLab((s) => s.exposure);
  const softness = useLookLab((s) => s.shadowSoftness);
  const normalBias = useLookLab((s) => s.shadowNormalBias);

  const direction = useMemo(() => {
    const az = THREE.MathUtils.degToRad(azimuth);
    const el = THREE.MathUtils.degToRad(elevation);
    return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el) * (latitude < 0 ? -1 : 1));
  }, [azimuth, elevation, latitude]);

  useEffect(() => {
    const { gl } = get();
    gl.toneMappingExposure = exposure * (daylight?.exposure ?? 1);
    // The film curve greys a pale wall and washes the scene out when it is turned up.
    if (daylight) gl.toneMapping = THREE.NeutralToneMapping;
    invalidate();
    return () => {
      gl.toneMappingExposure = DEFAULT_EXPOSURE;
      gl.toneMapping = THREE.ACESFilmicToneMapping;
    };
  }, [get, exposure, invalidate]);

  useEffect(() => {
    const camera = light.current?.shadow.camera;
    if (!camera) return;
    camera.left = -SHADOW_EXTENT_M;
    camera.right = SHADOW_EXTENT_M;
    camera.top = SHADOW_EXTENT_M;
    camera.bottom = -SHADOW_EXTENT_M;
    camera.near = 1;
    camera.far = SUN_DISTANCE_M * 2;
    camera.updateProjectionMatrix();
  }, []);

  useEffect(() => {
    invalidate();
  }, [direction, sunIntensity, skyIntensity, softness, normalBias, invalidate]);

  useFrame(() => {
    const sun = light.current;
    if (!sun || !controls) return;
    sun.position.copy(controls.target).addScaledVector(direction, SUN_DISTANCE_M);
    sun.target.position.copy(controls.target);
    sun.target.updateMatrixWorld();
  });

  return (
    <>
      <hemisphereLight args={[daylight?.sky ?? "#d6e6ff", daylight?.bounce ?? bounce, skyIntensity * (daylight?.fill ?? 1)]} />
      <directionalLight
        ref={light}
        castShadow
        color={daylight?.sun ?? "#fff3e0"}
        intensity={sunIntensity}
        shadow-mapSize={[SHADOW_MAP_SIZE, SHADOW_MAP_SIZE]}
        shadow-radius={softness}
        shadow-bias={-0.0003}
        shadow-normalBias={normalBias}
      />
    </>
  );
}
