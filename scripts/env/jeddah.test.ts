import { expect, test } from "bun:test";

import { buildLandmarks, type Landmark } from "./landmarks";
import type { ScenePlane } from "./plane";

// Metres straight through: lon is x, lat is z.
const plane = { x: (lon: number) => lon, z: (lat: number) => lat } as ScenePlane;
const GROUND = 4;

function built(landmark: Landmark) {
  const { positions, albedo, indices } = buildLandmarks([landmark], plane, () => GROUND);
  expect(positions.every(Number.isFinite)).toBe(true);
  expect(albedo!.length).toBe(positions.length);
  expect(Math.max(...indices)).toBeLessThan(positions.length / 3);
  return Array.from({ length: positions.length / 3 }, (_, i) => ({ x: positions[i * 3], y: positions[i * 3 + 1] - GROUND, z: positions[i * 3 + 2] }));
}

test("the pit building has no top floor and no rail over the podium's bay", () => {
  const points = built({ kind: "roof-garden", front: [[0, 0], [284, 0]], depthM: 29, floorsM: [4.9, 9.2, 13.6], reachM: [2.2, 0.6], banner: "#e2b22a", stage: [122, 145.5] });
  const inBay = points.filter(({ x }) => x > 122.1 && x < 145.4);
  expect(Math.max(...inBay.map(({ y }) => y))).toBeLessThan(10);
  expect(Math.max(...points.map(({ y }) => y))).toBeGreaterThan(14);
});

test("the woven roof stands on trunks clear of the road before it", () => {
  const points = built({ kind: "lattice-grove", front: [[0, 0], [24, 0]], depthM: 82, heightM: 18, rows: [13.5, 25] });
  expect(Math.min(...points.filter(({ y }) => y < 9).map(({ z }) => z))).toBeGreaterThan(11);
  expect(Math.max(...points.map(({ y }) => y))).toBeCloseTo(18.5, 0);
});
