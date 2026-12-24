import { expect, test } from "bun:test";
import type { HeightField } from "./heightfield";
import type { StreetWay } from "./overpass";
import type { ScenePlane } from "./plane";
import { buildStreetGround } from "./streets";

const plane = { x: (lon: number) => lon, z: (lat: number) => lat, lon: (x: number) => x, lat: (z: number) => z } as ScenePlane;
const street: StreetWay = { id: "way/1", points: [[60, 0], [60, 160]], highway: "residential", lanes: 2, offGround: false, area: false };
/** Level ground, lower past x = 80, with the street at 3 m on one side of that and water between where asked. */
const ground = (hasWater: boolean) => {
  const heightAt = (x: number) => (x < 80 ? 3 : hasWater && x < 96 ? Number.NaN : 1);
  const field = { heightAt, bbox: { minLon: 0, maxLon: 160, minLat: 160, maxLat: 0 } } as unknown as HeightField;
  return buildStreetGround([street], [], field, plane);
};

test("the town's level reaches a street's surroundings, but not across water", () => {
  expect(ground(false).at(112, 80)!.height).toBeGreaterThan(2);
  expect(ground(true).at(112, 80)).toBeNull();
});
