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

test("the white beams reach out behind the roof they carry", () => {
  const points = built({ kind: "beam-stand", front: [[0, 0], [126, 0]], depthM: 27, baseM: 0, seatsM: [7.2, 17], roofM: [20.6, 20], beams: 14, floors: 2 });
  const over = points.filter(({ y }) => y > 20.2);
  expect(Math.max(...over.map(({ z }) => z))).toBeGreaterThan(30);
  expect(Math.max(...points.map(({ y }) => y))).toBeLessThan(23);
});
