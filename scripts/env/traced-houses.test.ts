import { expect, test } from "bun:test";

import type { BuildingWay } from "./overpass";
import { quadkeyOf, unmapped } from "./traced-houses";

const square = (id: string, lon: number, lat: number, half = 0.0001): BuildingWay => ({
  id,
  tags: {},
  footprint: [[lon - half, lat - half], [lon + half, lat - half], [lon + half, lat + half], [lon - half, lat + half]],
});

test("a place is in the square the set files it under", () => {
  expect(quadkeyOf(39.1037, 21.6377)).toBe("122310111");
});

test("a house the map has is not drawn a second time", () => {
  const kept = unmapped([square("a", 39, 21), square("b", 39.001, 21)], [square("m", 39.00005, 21, 0.0003)]);
  expect(kept.map(({ id }) => id)).toEqual(["b"]);
});
