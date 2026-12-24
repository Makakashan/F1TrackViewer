"use client";

/**
 * Depth is shared out from the near plane: at 2 m, a camera 3 km up cannot tell surfaces half
 * a metre apart, and whatever is laid on something else flickers. So the plane backs off with
 * the camera.
 */

import * as THREE from "three";
import { useFrame } from "@react-three/fiber";

/** The near plane's share of the way to what is looked at. */
const SHARE = 0.01;
/** Moved in steps this large, or the projection is rebuilt on every frame of a zoom. */
const STEP = 1.1;

export default function CameraNearPlane({ nearestM }: { nearestM: number }) {
  useFrame(({ camera, controls }) => {
    const target = (controls as { target?: THREE.Vector3 } | null)?.target;
    if (!target || !(camera instanceof THREE.PerspectiveCamera)) return;
    const near = Math.max(nearestM, camera.position.distanceTo(target) * SHARE);
    if (near === camera.near || (near > nearestM && near / camera.near < STEP && camera.near / near < STEP)) return;
    camera.near = near;
    camera.updateProjectionMatrix();
  });
  return null;
}
