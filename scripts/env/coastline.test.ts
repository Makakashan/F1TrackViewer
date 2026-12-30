import { describe, expect, test } from "bun:test";
import { buildCoastline } from "./coastline";
import type { HeightField } from "./heightfield";
import type { ScenePlane } from "./plane";

const PLANE = { x: (lon: number) => lon, z: (lat: number) => lat, lon: (x: number) => x, lat: (z: number) => z } as ScenePlane;
/** A quay coming to a 40° point at the origin, land behind it. */
const SLOPE = Math.tan((20 * Math.PI) / 180);
const field = { heightAt: (x: number, z: number) => (Math.abs(z) < -x * SLOPE ? 2 : Number.NaN) } as HeightField;
const points: [number, number][] = [[-100, 100 * SLOPE], [0, 0], [-100, -100 * SLOPE]];

describe("the surveyed shore", () => {
  test("water past a sharp corner is water on both sides of it", () => {
    for (const way of [points, [...points].reverse()]) {
      const coast = buildCoastline([{ id: "quay", points: way, kind: "quay" }], field, PLANE);
      expect(coast.corners).toEqual([{ x: 0, z: 0 }]);
      for (const z of [-0.8, 0, 0.8]) expect(coast.signedDistance(1, z)).toBeCloseTo(-Math.hypot(1, z), 6);
      expect(coast.signedDistance(-10, 0)).toBeGreaterThan(0);
    }
  });

  test("a pontoon moored by the bank is not a shore", () => {
    const ring: [number, number][] = [[-8, -2], [-8, 2], [8, 2], [8, -2], [-8, -2]];
    expect(buildCoastline([{ id: "pontoon", points: ring, kind: "quay" }], field, PLANE).stats.segments).toBe(0);
  });
});
