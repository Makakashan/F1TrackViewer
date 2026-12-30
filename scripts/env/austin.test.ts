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

test("the pit building leaves the teams' garages to the pit lane", () => {
  const { x, y, z } = built({ kind: "balcony-pits", front: [[0, 0], [360, 0]], depthM: 27.5, teams: [[50, 90], [120, 160]] });
  const inTheWay = x.filter((u, i) => u > 51 && u < 89 && z[i] > 0 && z[i] < 3 && y[i] > GROUND + 1 && y[i] < GROUND + 4.5);
  expect(inTheWay).toEqual([]);
});
