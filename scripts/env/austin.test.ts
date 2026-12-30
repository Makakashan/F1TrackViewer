import { expect, test } from "bun:test";

import { buildLandmarks, type Landmark } from "./landmarks";
import type { ScenePlane } from "./plane";

// Metres straight through: lon is x, lat is z.
const plane = { x: (lon: number) => lon, z: (lat: number) => lat } as ScenePlane;
const GROUND = 150;

function built(landmark: Landmark) {
  const { positions, albedo, indices } = buildLandmarks([landmark], plane, () => GROUND);
  expect(positions.every(Number.isFinite)).toBe(true);
  expect(albedo!.length).toBe(positions.length);
  expect(Math.max(...indices)).toBeLessThan(positions.length / 3);
  const axis = (k: number) => positions.filter((_, i) => i % 3 === k);
  return { x: axis(0), y: axis(1), z: axis(2) };
}

test("the observation tower is 251 feet high and its pipes reach out over the stage", () => {
  const { y, z } = built({ kind: "observation-tower", front: [[0, 0], [11.4, 0]], depthM: 17 });
  expect(Math.max(...y) - GROUND).toBeCloseTo(76.5, 0);
  expect(Math.min(...z)).toBeLessThan(-55);
});

test("the main stand's sails end over its first rows, not over the road", () => {
  const { y, z } = built({ kind: "sail-stand", front: [[0, 0], [144, 0]], depthM: 38 });
  const overhead = z.filter((_, i) => y[i] > GROUND + 18);
  expect(Math.min(...overhead)).toBeGreaterThan(-3);
  expect(Math.max(...y) - GROUND).toBeCloseTo(23.4, 0);
});

test("the pit building leaves the teams' garages to the pit lane", () => {
  const { x, y, z } = built({ kind: "balcony-pits", front: [[0, 0], [360, 0]], depthM: 27.5, teams: [[50, 90], [120, 160]] });
  const inTheWay = x.filter((u, i) => u > 51 && u < 89 && z[i] > 0 && z[i] < 3 && y[i] > GROUND + 1 && y[i] < GROUND + 4.5);
  expect(inTheWay).toEqual([]);
});

test("seats of a bowl stand on its slope and face the stage", () => {
  const { x, y, z } = built({ kind: "seat-bowl", centre: [0, 0], tiers: [{ radiiM: [34, 53], groundM: [160, 162], blocks: [[300, 330]] }], color: "#8d3b34", shade: "#6b2c28" });
  const reach = x.map((u, i) => Math.hypot(u, z[i]));
  expect(Math.min(...reach)).toBeGreaterThan(33);
  expect(Math.max(...reach)).toBeLessThan(54);
  expect(Math.min(...y)).toBeGreaterThan(159);
});
