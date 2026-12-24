"use client";

import { useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import type { CameraPreset } from "@/components/track/track-viewer";

type OrbitLike = { target: { set: (x: number, y: number, z: number) => void }; update: () => void };

/** Frames the whole circuit when it comes up, and again from the side the user asks for. */
export default function MapCamera({
  radius,
  peakY,
  hasEnvironment,
  preset,
}: {
  radius: number;
  /** Highest point of the circuit over its mean. */
  peakY: number;
  hasEnvironment: boolean;
  preset?: CameraPreset | null;
}) {
  const camera = useThree((state) => state.camera);
  const controls = useThree((state) => state.controls) as OrbitLike | null;

  // Read, not depended on: heights that arrive late must not take the camera from the user.
  const peak = useRef(peakY);
  useEffect(() => {
    peak.current = peakY;
  });

  const distance = radius * (hasEnvironment ? 2.6 : 2.4);

  useEffect(() => {
    const back = distance * (1 + Math.min(1, peak.current / Math.max(radius, 1)));
    camera.position.set(back, back * 0.6 + Math.max(radius * 0.3, peak.current * 1.2), back);
    camera.lookAt(0, 0, 0);
    controls?.target.set(0, 0, 0);
    controls?.update();
  }, [camera, controls, radius, distance]);

  useEffect(() => {
    if (!preset) return;
    const rise = Math.max(radius * 0.3, peak.current * 1.2);
    if (preset === "top") camera.position.set(0, distance * 2, 0);
    else if (preset === "side") camera.position.set(distance * 1.5, rise * 0.5, 0);
    else camera.position.set(distance, distance * 0.6 + rise, distance);
    camera.lookAt(0, 0, 0);
    controls?.target.set(0, 0, 0);
    controls?.update();
  }, [preset, camera, controls, radius, distance]);

  return null;
}
