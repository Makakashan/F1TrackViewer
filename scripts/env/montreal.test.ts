import { expect, test } from "bun:test";

import { buildLandmarks, type Landmark } from "./landmarks";
import type { ScenePlane } from "./plane";

// Metres straight through: lon is x, lat is z.
const plane = { x: (lon: number) => lon, z: (lat: number) => lat } as ScenePlane;

/** The ground ends in water at z = 12. */
function built(landmark: Landmark, groundAt = (_x: number, z: number) => (z > 12 ? NaN : 4)) {
  const { positions } = buildLandmarks([landmark], plane, groundAt);
  expect(positions.every(Number.isFinite)).toBe(true);
  return Array.from({ length: positions.length / 3 }, (_, i) => ({ x: positions[i * 3], y: positions[i * 3 + 1], z: positions[i * 3 + 2] }));
}

test("a house whose back is over the water stands on the bank at its front", () => {
  const points = built({ kind: "block", front: [[0, 0], [20, 0]], depthM: 25, heightM: 9 });
  expect(Math.max(...points.map(({ y }) => y))).toBeCloseTo(13, 0);
});

test("a tent afloat stands on its deck", () => {
  const points = built({ kind: "marquee", front: [[0, 20], [20, 20]], depthM: 12, heightM: 4, ridgeM: 2, baseM: 10 });
  expect(Math.max(...points.map(({ y }) => y))).toBeCloseTo(16, 0);
});

test("a roof of upside-down pyramids comes down only on its columns", () => {
  const points = built({ kind: "pyramid-roof", front: [[0, 0], [24, 0]], depthM: 18, bays: [4, 3], heightM: 6, baseM: 10 }, () => 10);
  expect(Math.max(...points.map(({ y }) => y))).toBeCloseTo(16, 5);
  // Outside the glass, half a bay in, nothing hangs lower than the roof itself.
  expect(Math.min(...points.filter(({ x }) => x < 2.8).map(({ y }) => y))).toBeCloseTo(14.95, 5);
});
