import { describe, expect, test } from "bun:test";

import { bakeGallery, galleryHollow, MOUTH_FRONT_M, vaultedRuns, type GallerySurvey } from "./gallery";
import type { HeightField } from "./heightfield";
import type { ScenePlane } from "./plane";
import type { TunnelMask } from "./tunnels";

// Metres straight through: lon is x, lat is z.
const plane = { x: (lon) => lon, z: (lat) => lat, lon: (x) => x, lat: (z) => z } as ScenePlane;
const tunnels = { buried: () => true } as unknown as TunnelMask;
const HILL_M = 30;

/** A road along x at sea level, under a hill between 50 and 150. */
const field = {
  trackProfile: {
    coords: Array.from({ length: 101 }, (_, i): [number, number] => [i * 2, 0]),
    elevations: Array.from({ length: 101 }, () => 0),
  },
  heightAt: (lon: number) => (lon > 50 && lon < 150 ? HILL_M : 0),
} as unknown as HeightField;
const survey: GallerySurvey = { mouths: [[40, 0], [160, 0]], leftM: 8, rightM: 6, open: "left" };

describe("the gallery", () => {
  test("runs from mouth to mouth as surveyed, and from the hill where nobody did", () => {
    const surveyed = vaultedRuns(field, plane, tunnels, survey);
    expect([surveyed.covers(40, 0), surveyed.covers(160, 0), surveyed.covers(38, 0)]).toEqual([true, true, false]);
    const found = vaultedRuns(field, plane, tunnels);
    expect([found.covers(100, 0), found.covers(44, 0)]).toEqual([true, false]);
  });

  test("leaves the road clear and reaches no further out than its lintel", () => {
    const { shell, lamps } = bakeGallery(vaultedRuns(field, plane, tunnels, survey), field, plane, survey);
    for (const { positions } of [shell, lamps]) {
      for (let i = 0; i < positions.length; i += 3) {
        const [x, y, z] = positions.slice(i, i + 3);
        expect(x).toBeGreaterThan(40 - MOUTH_FRONT_M - 1);
        expect(x).toBeLessThan(160 + MOUTH_FRONT_M + 1);
        if (Math.abs(z) < 5) expect(y < 0.01 || y > 4).toBe(true);
      }
    }
  });

  test("takes away the ground that would come through, and keeps the hill over it", () => {
    const hollow = galleryHollow(vaultedRuns(field, plane, tunnels, survey), field, plane, survey);
    expect(hollow.at(100, 0, 2)).toBe(true);
    expect(hollow.at(100, 0, HILL_M)).toBe(false);
    expect(hollow.at(100, 20, 2)).toBe(false);
    expect(hollow.roofAt(100, 0)).toBeGreaterThan(4.6);
    expect(hollow.roofAt(100, 20)).toBeNaN();
  });
});
