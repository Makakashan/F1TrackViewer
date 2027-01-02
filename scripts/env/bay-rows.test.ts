import { expect, test } from "bun:test";
import { rowsOfBays } from "./bay-rows";

const square = (x0: number, z0: number, x1: number, z1: number) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];
const town = {
  aisles: [[{ x: 10, z: 20 }, { x: 110, z: 20 }]],
  streets: [{ points: [{ x: 0, z: 60 }, { x: 400, z: 60 }], widthM: 7 }],
  carParks: [square(0, 0, 120, 40)],
  houses: [square(40, 24, 60, 32)],
  lapDistance: () => 500,
};

test("rows of bays lie on both sides of an aisle, and stop at a house", () => {
  const rows = rowsOfBays(town, []);
  expect(rows).toHaveLength(3);
  for (const row of rows) for (const { x, z } of row) expect(Math.abs(z - 20) === 5.5 && x >= 10 && x <= 110).toBe(true);
  expect(rows.some(([a, b]) => a.z > 20 && a.x < 50 && b.x > 50)).toBe(false);
});

test("a car park with no aisles mapped gets its own, along its longest side and inside it", () => {
  const rows = rowsOfBays({ ...town, aisles: [], houses: [] }, []);
  expect(rows.length).toBeGreaterThan(2);
  for (const [a, b] of rows) {
    expect(Math.abs(a.z - b.z)).toBeLessThan(0.01);
    for (const { x, z } of [a, b]) expect(x >= 0 && x <= 120 && z >= 0 && z <= 40).toBe(true);
  }
});

test("there are no bays outside a car park or by the lap", () => {
  expect(rowsOfBays({ ...town, carParks: [] }, [])).toHaveLength(0);
  expect(rowsOfBays({ ...town, lapDistance: () => 5 }, [])).toHaveLength(0);
});
