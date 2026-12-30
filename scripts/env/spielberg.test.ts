import { expect, test } from "bun:test";

import { buildLandmarks, type Landmark } from "./landmarks";
import type { ScenePlane } from "./plane";

// Metres straight through: lon is x, lat is z. The ground is level at zero.
const plane = { x: (lon: number) => lon, z: (lat: number) => lat } as ScenePlane;

function built(landmark: Landmark) {
  const { positions } = buildLandmarks([landmark], plane, () => 0);
  expect(positions.every(Number.isFinite)).toBe(true);
  return Array.from({ length: positions.length / 3 }, (_, i) => ({ x: positions[i * 3], y: positions[i * 3 + 1], z: positions[i * 3 + 2] }));
}
const top = (points: { y: number }[]) => Math.max(...points.map(({ y }) => y));

test("the box on the stand's roof lies over its own stretch of it and nowhere else", () => {
  const points = built({ kind: "pleated-stand", front: [[0, 0], [300, 0]], depthM: 18, baseM: 0, seatsM: [3, 9], eaveM: 13.5, wing: [100, 196] });
  expect(top(points)).toBeGreaterThan(25);
  expect(top(points.filter(({ x }) => x < 96 || x > 200))).toBeLessThan(17);
});

test("a stand without one is only its roof", () => {
  expect(top(built({ kind: "pleated-stand", front: [[0, 0], [60, 0]], depthM: 26, baseM: 0, seatsM: [3, 10], eaveM: 14 }))).toBeLessThan(18);
});
