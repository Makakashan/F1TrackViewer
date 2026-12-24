import { describe, expect, test } from "bun:test";
import { watchPixelRatio } from "./pixel-ratio";

/** Runs a phone whose frame takes as long as its pixels do, and lists the ratios it was told to take. */
function run(frameMs: (ratio: number, frame: number) => number, frames = 2000): number[] {
  const watch = watchPixelRatio();
  const told: number[] = [];
  for (let i = 0, ratio = 1.5; i < frames; i++) {
    const next = watch(frameMs(ratio, i));
    if (next === null) continue;
    told.push(next);
    ratio = next;
  }
  return told;
}

describe("the pixel ratio follows the frame rate", () => {
  test("a fast phone keeps its sharpness", () => {
    expect(run(() => 16.7)).toEqual([]);
  });

  test("a slow one gives it up a step at a time, and no further than it must", () => {
    expect(run((ratio) => 14 * ratio ** 2)).toEqual([1.25]);
    expect(run((ratio) => 20 * ratio ** 2)).toEqual([1.25, 1]);
  });

  test("a phone held to 30 frames takes its sharpness back for good", () => {
    expect(run(() => 33.3)).toEqual([1.25, 1.5]);
  });

  test("long frames while the city lands, and a tab that was away, decide nothing", () => {
    expect(run((_, frame) => (frame % 4 === 0 ? 120 : 16.7))).toEqual([]);
    expect(run((_, frame) => (frame % 50 === 0 ? 5000 : 60), 49)).toEqual([]);
  });
});
