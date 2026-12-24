import { expect, test } from "bun:test";

import type { HeightField } from "./heightfield";
import { applyTerrainOverrides, type CityOverrides, type OverrideStats } from "./overrides";
import type { ScenePlane } from "./plane";

const plane = { x: (lon: number) => lon, z: (lat: number) => lat } as ScenePlane;

test("made land takes the heights it is given, inside its outline only", () => {
  const field = {
    bbox: { minLon: 0, maxLon: 20, minLat: 0, maxLat: 20 },
    width: 21,
    height: 21,
    data: new Float32Array(21 * 21),
  } as HeightField;
  const overrides = {
    terrain: { made: [{ polygon: [[4.5, 4.5], [15.5, 4.5], [15.5, 15.5], [4.5, 15.5]], spots: [[5, 10, 2], [15, 10, 8]] }] },
  } as unknown as CityOverrides;
  applyTerrainOverrides(field, overrides, plane, { terrainPoints: 0 } as OverrideStats);
  const at = (lon: number, lat: number) => field.data[(20 - lat) * 21 + lon];
  expect(at(5, 10)).toBeCloseTo(2, 1);
  expect(at(15, 10)).toBeCloseTo(8, 1);
  expect(at(10, 10)).toBeCloseTo(5, 5);
  expect(at(3, 10)).toBe(0);
});
