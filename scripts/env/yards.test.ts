import { expect, test } from "bun:test";
import { yardBoxes } from "./yards";

const square = (x: number, z: number, sideM: number) => [{ x, z }, { x: x + sideM, z }, { x: x + sideM, z: z + sideM }, { x, z: z + sideM }];
const town = { houses: [{ ring: square(0, 0, 16), base: 2, heightM: 9 }], streets: [], lapDistance: () => 200, standOn: () => 2 };

test("what is on a roof stands on it, clear of its edge", () => {
  const things = yardBoxes(town).filter(({ kind }) => kind !== "wall");
  expect(things.length).toBeGreaterThan(1);
  for (const { x, y, z } of things) {
    expect(y).toBeCloseTo(10.9);
    expect(Math.min(x, z)).toBeGreaterThan(1);
    expect(Math.max(x, z)).toBeLessThan(15);
  }
});

test("a villa's plot is walled, but for a gate and for where the street is", () => {
  const walls = yardBoxes(town).filter(({ kind }) => kind === "wall");
  expect(new Set(walls.map(({ turn }) => Math.abs(Math.sin(turn)).toFixed(0))).size).toBe(2);
  const byStreet = yardBoxes({ ...town, streets: [{ points: [{ x: -50, z: -4 }, { x: 50, z: -4 }], widthM: 7 }] }).filter(({ kind }) => kind === "wall");
  expect(byStreet.some(({ z }) => z < 0 && z > -4)).toBe(false);
});

test("a tower and a hall have no garden wall, and nothing is built by the lap", () => {
  expect(yardBoxes({ ...town, houses: [{ ...town.houses[0], heightM: 60 }] }).some(({ kind }) => kind === "wall")).toBe(false);
  expect(yardBoxes({ ...town, lapDistance: () => 10 }).some(({ kind }) => kind === "wall")).toBe(false);
});
