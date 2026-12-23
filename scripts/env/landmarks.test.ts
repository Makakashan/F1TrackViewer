import { expect, test } from "bun:test";

import { buildLandmarks, type Landmark } from "./landmarks";
import type { ScenePlane } from "./plane";

// Metres straight through: lon is x, lat is z.
const plane = { x: (lon: number) => lon, z: (lat: number) => lat } as ScenePlane;
const GROUND = 7;
const front: [[number, number], [number, number]] = [[0, 0], [90, 0]];

const landmarks: Landmark[] = [
  { kind: "tent-stand", front, depthM: 28, bays: 2, lanterns: true },
  { kind: "truss-stand", front, depthM: 17 },
  { kind: "tent-hall", front, depthM: 25, heightM: 10, bays: 2, masts: 3, blockM: 8 },
  { kind: "block", front, depthM: 20, heightM: 9 },
  { kind: "round-tower", centre: [45, 15], radiusM: 15, floors: 5 },
];

for (const landmark of landmarks) {
  test(`a ${landmark.kind} stands on its ground, behind its front, with a colour at every vertex`, () => {
    const { positions, normals, albedo, indices } = buildLandmarks([landmark], plane, () => GROUND);
    const axis = (k: number) => positions.filter((_, i) => i % 3 === k);
    expect(Math.min(...axis(1))).toBeCloseTo(GROUND - 0.1, 0);
    // A roof reaches a few metres past the walls, no more.
    expect(Math.min(...axis(2))).toBeGreaterThan(-5);
    expect(Math.max(...axis(2))).toBeLessThan(40);
    expect(normals.length).toBe(positions.length);
    expect(albedo!.length).toBe(positions.length);
    expect(Math.max(...indices)).toBeLessThan(positions.length / 3);
    expect(positions.every(Number.isFinite)).toBe(true);
  });
}

test("a stand's seats look at the track", () => {
  const { positions, normals } = buildLandmarks([landmarks[1]], plane, () => GROUND);
  // The wall under the first row is the front-most upright face.
  const at = positions.findIndex((z, i) => i % 3 === 2 && Math.abs(z - 0.5) < 1e-6);
  expect(normals[at]).toBeCloseTo(-1);
});
