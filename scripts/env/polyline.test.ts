import { expect, test } from "bun:test";
import { straightened } from "./polyline";

test("a corner stays and a wobble goes", () => {
  expect(straightened([{ x: 0, z: 0 }, { x: 50, z: 0.2 }, { x: 100, z: 0 }, { x: 100, z: 80 }])).toEqual([{ x: 0, z: 0 }, { x: 100, z: 0 }, { x: 100, z: 80 }]);
});

test("a way that ends a step from where it began is not cut for ever", () => {
  expect(straightened([{ x: 0, z: 0 }, { x: 0.3, z: 0.1 }, { x: 0.9, z: 0 }])).toHaveLength(2);
});
