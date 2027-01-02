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
  map.add([square]);
  expect(at(map, 20, 20)).toBe(8);
  expect(at(map, 12, 20)).toBeCloseTo(2.5);
  expect(at(map, 7, 20)).toBeCloseTo(-2.5);
  map.cut([[{ x: 20, z: 0 }, { x: 40, z: 0 }, { x: 40, z: 40 }, { x: 20, z: 40 }]]);
  expect(at(map, 25, 20)).toBeCloseTo(-5.5);
  expect(at(map, 15, 20)).toBeCloseTo(4.5);
});

test("a ring within a ring is a hole", () => {
  const map = field();
  const ring = (from: number, to: number) => [{ x: from, z: from }, { x: to, z: from }, { x: to, z: to }, { x: from, z: to }];
  map.add([ring(5, 35), ring(15, 25)]);
  expect(at(map, 10, 20)).toBeCloseTo(4.5);
  expect(at(map, 20, 20)).toBeCloseTo(-4.5);
});

test("a texel longer than it is wide is measured as it lies", () => {
  const field = new DistanceField(4, 4, { x: 0, z: 0 }, 1, 8, 2);
  field.line([{ x: -10, z: 7 }, { x: 10, z: 7 }], 2);
  // The last row's middle is seven metres down, on the line itself.
  expect(field.values[3 * 4]).toBeCloseTo(1);
  expect(field.values[2 * 4]).toBeCloseTo(-1);
});
