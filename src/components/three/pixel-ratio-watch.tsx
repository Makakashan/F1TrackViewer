"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { EventDispatcher } from "three";
import type { watchPixelRatio } from "@/lib/pixel-ratio";

/** Judges frames only while they follow one another: on demand, the time between two says nothing of what one costs. */
export default function PixelRatioWatch({
  watch,
  isAlwaysMoving,
  onChange,
}: {
  /** Kept by the parent, or a race that starts would forget what the map found out. */
  watch: ReturnType<typeof watchPixelRatio>;
  isAlwaysMoving: boolean;
  onChange: (ratio: number) => void;
}) {
  const controls = useThree((state) => state.controls) as EventDispatcher<{ start: object; end: object }> | null;
  const isHeld = useRef(false);

  useEffect(() => {
    if (!controls) return;
    const start = () => void (isHeld.current = true);
    const end = () => void (isHeld.current = false);
    controls.addEventListener("start", start);
    controls.addEventListener("end", end);
    return () => {
      controls.removeEventListener("start", start);
      controls.removeEventListener("end", end);
    };
  }, [controls]);

  useFrame((_, deltaS) => {
    if (!isAlwaysMoving && !isHeld.current) return;
    const ratio = watch(deltaS * 1000);
    if (ratio !== null) onChange(ratio);
  });
  return null;
}
