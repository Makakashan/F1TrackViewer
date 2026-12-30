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

test("the podium's lower deck keeps to the gap between the teams' garages", () => {
  const points = built({ kind: "podium", front: [[0, 0], [23.5, 0]], depthM: 5, style: "grove" });
  const belowDeck = points.filter(({ y }) => y < 5);
  expect(Math.min(...belowDeck.map(({ x }) => x))).toBeGreaterThan(8.5);
  expect(Math.min(...points.map(({ z }) => z))).toBeGreaterThan(-0.3);
});

test("the woven roof stands on trunks clear of the road before it", () => {
  const points = built({ kind: "lattice-grove", front: [[0, 0], [24, 0]], depthM: 82, heightM: 18, rows: [13.5, 25] });
  expect(Math.min(...points.filter(({ y }) => y < 9).map(({ z }) => z))).toBeGreaterThan(11);
  expect(Math.max(...points.map(({ y }) => y))).toBeCloseTo(18.5, 0);
});

test("a bridge over the lap leaves the cars their height", () => {
  const points = built({ kind: "deck-bridge", line: [[0, 0], [20, 0], [40, 0]], topsM: [7.5, 7.5, 7.5], widthM: 5, style: "tube", legs: [0, 2] });
  const overRoad = points.filter(({ x }) => x > 6 && x < 34);
  expect(Math.min(...overRoad.map(({ y }) => y))).toBeGreaterThan(5);
});
