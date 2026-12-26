import { describe, expect, test } from "bun:test";
import { benchEdges, buildBenches } from "./benches";
import type { HeightField } from "./heightfield";
import type { ScenePlane } from "./plane";

const PLANE = { x: (lon: number) => lon, z: (lat: number) => lat, lon: (x: number) => x, lat: (z: number) => z } as ScenePlane;
const fieldOf = (heightAt: (x: number, z: number) => number) => ({ heightAt }) as HeightField;
/** A street along x, 6 m wide with its shoulders. */
const STREET = { points: [[0, 0], [100, 0]] as [number, number][], widthM: 6, isLap: false };
const OPEN = () => Infinity;

describe("street benches", () => {
  test("a street across a slope is level from edge to edge", () => {
    const benches = buildBenches([STREET], fieldOf((_, z) => z * 0.5), PLANE, OPEN);
    const levels = [-2.5, 0, 2.5].map((z) => benches.at(50, z)!.level);
    expect(levels[0]).toBeCloseTo(levels[1], 6);
    expect(levels[2]).toBeCloseTo(levels[1], 6);
    expect(benches.at(50, 2.5)!.insideM).toBeCloseTo(0.5, 6);
    expect(benches.at(50, 4)!.insideM).toBeCloseTo(-1, 6);
  });

  test("flat ground needs no bench", () => {
    expect(buildBenches([STREET], fieldOf(() => 7), PLANE, OPEN).at(50, 0)).toBeNull();
  });

  test("a street that ends on the lap's verge comes up to its level", () => {
    const lapLevel = (x: number) => (x > 90 ? 53 : Number.NaN);
    const benches = buildBenches([STREET], fieldOf((_, z) => 50 + z * 0.5), PLANE, OPEN, lapLevel);
    expect(benches.at(100, 0)!.level).toBeCloseTo(53, 6);
    expect(benches.at(10, 0)!.level).toBeLessThan(51);
  });

  test("the lap's own bench lies on its camber, a street's stays level", () => {
    const camberAt = (_: number, z: number) => z * 0.3;
    const field = fieldOf((_, z) => 50 + z * 0.5);
    const lap = buildBenches([{ ...STREET, isLap: true }], field, PLANE, OPEN, () => 50, camberAt);
    expect(lap.at(50, 2)!.level - lap.at(50, -2)!.level).toBeCloseTo(1.2, 6);
    const street = buildBenches([STREET], field, PLANE, OPEN, undefined, camberAt);
    expect(street.at(50, 2)!.level).toBeCloseTo(street.at(50, -2)!.level, 6);
  });

  test("two streets side by side at two levels have a bank between them", () => {
    const above = { ...STREET, points: [[0, 5], [100, 5]] as [number, number][] };
    const benches = buildBenches([STREET, above], fieldOf((_, z) => (z > 2.5 ? 10 : 0)), PLANE, OPEN);
    expect(benches.at(50, 0)!.level).toBeLessThan(1);
    expect(benches.at(50, 5)!.level).toBeGreaterThan(9);
    // They overlap by a metre, and neither holds the ground in the middle.
    expect(benches.at(50, 2.5)!.insideM).toBeLessThan(0);
    const levels = benchEdges(benches, 48, 0.5, 4).flatMap(([, a, , , b]) => [a, b]);
    expect(levels.some((y) => y < 1) && levels.some((y) => y > 9)).toBe(true);
    expect(levels.every((y) => y < 1 || y > 9)).toBe(true);
  });

  test("an edge through a cell's corner keeps clear of it, or the bench tears there", () => {
    const benches = buildBenches([STREET], fieldOf((_, z) => z * 0.5), PLANE, OPEN);
    // The bench ends at z = 3, a hair past this cell's corners.
    const pieces = benchEdges(benches, 40, 2.99, 4);
    expect(pieces.length).toBeGreaterThan(0);
    for (const [, , az, , , bz] of pieces) {
      expect(az - 2.99).toBeGreaterThan(0.05);
      expect(bz - 2.99).toBeGreaterThan(0.05);
    }
  });
});
