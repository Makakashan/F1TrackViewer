"use client";

import { useFrame } from "@react-three/fiber";
import type { watchPixelRatio } from "@/lib/pixel-ratio";

/** Mounted while every frame is drawn: on demand, the time between two says nothing of what one costs. */
export default function PixelRatioWatch({
  watch,
  onChange,
}: {
  /** Kept by the parent, or a race that starts would forget what the map found out. */
  watch: ReturnType<typeof watchPixelRatio>;
  onChange: (ratio: number) => void;
}) {
  useFrame((_, deltaS) => {
    const ratio = watch(deltaS * 1000);
    if (ratio !== null) onChange(ratio);
  });
  return null;
}
