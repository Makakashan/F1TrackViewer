import { expect, test } from "bun:test";
import { streetLamps } from "./street-lamps";

const town = {
  streets: [{ points: [{ x: 0, z: 0 }, { x: 300, z: 0 }], highway: "primary", widthM: 10, isOneWay: false }],
  carParks: [[{ x: 0, z: 40 }, { x: 200, z: 40 }, { x: 200, z: 200 }, { x: 0, z: 200 }]],
  houses: [],
  lapDistance: () => 500,
  footAt: () => 1,
};

test("lamps stand beside a street, on both sides of it, and white ones in a car park", () => {
  const lamps = streetLamps(town);
  const amber = lamps.filter(({ isWhite }) => !isWhite);
  expect(amber.length).toBeGreaterThan(6);
  expect(new Set(amber.map(({ z }) => z)).size).toBe(2);
  for (const { z } of amber) expect(Math.abs(z)).toBeGreaterThan(5);
  for (const { z } of lamps.filter(({ isWhite }) => isWhite)) expect(z > 40 && z < 200).toBe(true);
});

test("the circuit has lamps of its own", () => {
  expect(streetLamps({ ...town, lapDistance: () => 10 })).toHaveLength(0);
});
