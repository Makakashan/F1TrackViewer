"use client";

import { useEffect } from "react";
import { useThree } from "@react-three/fiber";

/** Smooth enough for waves, boats and traffic, at half the work of a screen's own rate. */
const FRAME_MS = 1000 / 30;

/** The canvas draws on demand, so what moves by itself has to ask. A hidden tab gets no animation frames. */
export function useSteadyFrames(isStill: boolean) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    if (isStill || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let [frame, last] = [0, 0];
    const ask = (now: number) => {
      frame = requestAnimationFrame(ask);
      if (now - last < FRAME_MS - 2) return;
      last = now;
      invalidate();
    };
    frame = requestAnimationFrame(ask);
    return () => cancelAnimationFrame(frame);
  }, [isStill, invalidate]);
}
