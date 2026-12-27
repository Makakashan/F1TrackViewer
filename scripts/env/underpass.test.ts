import { expect, test } from "bun:test";

import type { ScenePlane } from "./plane";
import { buildUnderpasses } from "./underpass";

// Metres straight through: lon is x, lat is z.
const plane = { x: (lon: number) => lon, z: (lat: number) => lat } as ScenePlane;

test("an underpass opens the ground over its ramps only, and its floor is one from top to top", () => {
  const { cuts, road, bore } = buildUnderpasses(
    [{ line: [[0, 0], [0, 40], [0, 90], [0, 130]], widthM: 5, depthM: 4 }],
    plane,
    () => 10,
  );
  const reach = cuts.map((ring) => [Math.min(...ring.map((p) => p.z)), Math.max(...ring.map((p) => p.z))]);
  expect(reach).toEqual([[0, 40], [90, 130]]);

  const heightAt = (z: number, { positions } = road) => {
    const near: number[] = [];
    for (let i = 0; i < positions.length; i += 3) {
      if (Math.abs(positions[i + 2] - z) < 0.01) near.push(positions[i + 1]);
    }
    return near;
  };
  for (const y of [...heightAt(0), ...heightAt(130)]) expect(y).toBeCloseTo(10);
  for (const y of [...heightAt(40), ...heightAt(90)]) expect(y).toBeCloseTo(6);
  expect(Math.min(...heightAt(65, bore))).toBeCloseTo(6);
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

test("a ramp that bends keeps its width and falls evenly to its mouth", () => {
  const bend = Array.from({ length: 13 }, (_, i): [number, number] => {
    const a = (i / 12) * (Math.PI / 2);
    return [60 * Math.cos(a) - 60, 60 * Math.sin(a)];
  });
  const line: [number, number][] = [...bend, [-110, 60], [-150, 60]];
  const { cuts, road } = buildUnderpasses([{ line, mouths: [12, 13], widthM: 8, depthM: 5 }], plane, () => 0);
  expect(cuts).toHaveLength(2);
  const ring = cuts[0].slice(0, -1);
  const pairs = ring.slice(0, ring.length / 2).map((p, i) => Math.hypot(p.x - ring[ring.length - 1 - i].x, p.z - ring[ring.length - 1 - i].z));
  expect(Math.max(...pairs) - Math.min(...pairs)).toBeLessThan(0.01);
  const heights = road.positions.filter((_, i) => i % 3 === 1);
  expect(Math.min(...heights)).toBeCloseTo(-5);
  expect(Math.min(...road.normals.filter((_, i) => i % 3 === 1))).toBeGreaterThan(0.9);
});
