import { expect, test } from "bun:test";
import { closeMedians } from "./medians";
import type { StreetWay } from "./overpass";

const half = (id: string, z: number, isBack = false): StreetWay => {
  const points: [number, number][] = [[0, z], [300, z]];
  return { id, points: isBack ? points.reverse() : points, highway: "secondary", lanes: 10, offGround: false, area: false };
};
const inScene = (points: [number, number][]) => points.map(([x, z]) => ({ x, z }));
const widths = (ways: StreetWay[]) => closeMedians(ways, new Set(["a", "b"]), inScene).map(({ lanes }) => lanes);

test("two halves a metre apart close up, and a median with room for palms stays", () => {
  const [a, b] = widths([half("a", 0), half("b", 11, true)]);
  expect((a + b) / 2).toBeGreaterThan(11);
  expect(widths([half("a", 0), half("b", 16, true)])).toEqual([10, 10]);
});

test("a road that only runs beside another the same way is left alone", () => {
  expect(widths([half("a", 0), half("b", 11)])).toEqual([10, 10]);
});
