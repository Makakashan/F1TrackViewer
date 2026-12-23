import { expect, test } from "bun:test";
import type { HeightField } from "./heightfield";
import type { PierResult } from "./piers";
import type { ScenePlane } from "./plane";
import { berthYachts, type Quay } from "./props";

const plane = { x: (lon: number) => lon, z: (lat: number) => lat, lon: (x: number) => x, lat: (z: number) => z } as ScenePlane;
// The sea is south of a shore a few metres past the line drawn for the quay.
const field = { isWater: (_: number, z: number) => z > 4 } as HeightField;
const moored = (boats: Quay["boats"]) =>
  berthYachts({ decks: [] } as unknown as PierResult, [{ boats, from: [0, 0], to: [100, 0] }], field, plane);

test("boats lie off a quay in the water, bows out to sea", () => {
  const boats = moored("motorboats");
  expect(boats.length).toBeGreaterThan(15);
  for (const { lat, headingDeg, lengthM } of boats) {
    expect(lat).toBeGreaterThan(4);
    expect(headingDeg).toBeCloseTo(0);
    expect(lengthM).toBeLessThanOrEqual(15);
  }
});

test("a quay for yachts holds fewer and longer", () => {
  const yachts = moored("yachts");
  expect(yachts.length).toBeLessThan(moored("motorboats").length);
  for (const { lengthM } of yachts) expect(lengthM).toBeGreaterThanOrEqual(18);
});

test("some of the marina has masts", () => {
  const kinds = moored("motorboats").concat(moored("yachts")).map(({ kind }) => kind);
  const sails = kinds.filter((kind) => kind === "sailboat").length;
  expect(sails).toBeGreaterThan(0);
  expect(sails).toBeLessThan(kinds.length / 3);
});
