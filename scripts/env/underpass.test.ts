import { expect, test } from "bun:test";

import type { ScenePlane } from "./plane";
import { buildUnderpasses } from "./underpass";

// Metres straight through: lon is x, lat is z.
const plane = { x: (lon: number) => lon, z: (lat: number) => lat } as ScenePlane;

test("an underpass opens the ground over its ramps only, and its road is one floor from top to top", () => {
  const { cuts, road } = buildUnderpasses(
    [{ line: [[0, 0], [0, 40], [0, 90], [0, 130]], widthM: 5, depthM: 4 }],
    plane,
    () => 10,
  );
  const reach = cuts.map((ring) => [Math.min(...ring.map((p) => p.z)), Math.max(...ring.map((p) => p.z))]);
  expect(reach).toEqual([[0, 40], [90, 130]]);

  const heightAt = (z: number) => {
    const near: number[] = [];
    for (let i = 0; i < road.positions.length; i += 3) {
      if (Math.abs(road.positions[i + 2] - z) < 0.01) near.push(road.positions[i + 1]);
    }
    return near;
  };
  for (const y of [...heightAt(0), ...heightAt(130)]) expect(y).toBeCloseTo(10);
  for (const y of [...heightAt(40), ...heightAt(65), ...heightAt(90)]) expect(y).toBeCloseTo(6);
  expect(Math.min(...road.normals.filter((_, i) => i % 3 === 1))).toBeGreaterThan(0.9);
});

test("a footbridge spans the ramp it stands over, at the height of the walls", () => {
  const build = (footbridges?: [number, number][]) =>
    buildUnderpasses([{ line: [[0, 0], [0, 40], [0, 90], [0, 130]], widthM: 5, depthM: 4, footbridges }], plane, () => 10).walls;
  const heights = build([[0, 20]]).positions.slice(build().positions.length).filter((_, i) => i % 3 === 1);
  // Only the ramp it is on builds it: a top and two edges.
  expect(build([[0, 20]]).positions.length - build().positions.length).toBe(3 * 6 * 3);
  expect(Math.max(...heights)).toBeGreaterThan(10);
});
