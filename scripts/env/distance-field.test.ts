import { expect, test } from "bun:test";

import { DistanceField } from "./distance-field";

const field = () => new DistanceField(40, 40, { x: 0, z: 0 }, 1, 8);
const at = (map: DistanceField, x: number, z: number) => map.values[z * map.width + x];

test("a road's distance runs straight through its edge", () => {
  const map = field();
  map.line([{ x: -10, z: 20 }, { x: 50, z: 20 }], 5);
  // Texel centres stand at .5, so row 20 is half a metre off the middle.
  expect(at(map, 20, 20)).toBeCloseTo(2);
  expect(at(map, 20, 23)).toBeCloseTo(-1);
  expect(at(map, 20, 39)).toBe(-8);
});

test("a polygon is positive inside, and a cut takes it away again", () => {
  const map = field();
  const square = [{ x: 10, z: 10 }, { x: 30, z: 10 }, { x: 30, z: 30 }, { x: 10, z: 30 }];
  map.add(square);
  expect(at(map, 20, 20)).toBe(8);
  expect(at(map, 12, 20)).toBeCloseTo(2.5);
  expect(at(map, 7, 20)).toBeCloseTo(-2.5);
  map.cut([{ x: 20, z: 0 }, { x: 40, z: 0 }, { x: 40, z: 40 }, { x: 20, z: 40 }]);
  expect(at(map, 25, 20)).toBeCloseTo(-5.5);
  expect(at(map, 15, 20)).toBeCloseTo(4.5);
});

test("ground beside a line lies on the side asked for", () => {
  const map = field();
  // Heading east, left is north, where z is smaller.
  map.beside([{ x: 5, z: 20 }, { x: 35, z: 20 }, { x: 20, z: 60 }], [10, 10, 0], 1);
  expect(at(map, 20, 15)).toBeCloseTo(5.5);
  expect(at(map, 20, 25)).toBeLessThan(0);
});
