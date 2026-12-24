import { expect, test } from "bun:test";
import { stepBack } from "./buildings";

const square = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10 }, { x: 0, z: 10 }];

test("a wall that steps back moves into its own building, whichever way the ring runs", () => {
  expect(stepBack(square, [0.2, 0, 0, 0])).toEqual([{ x: 0, z: 0.2 }, { x: 10, z: 0.2 }, { x: 10, z: 10 }, { x: 0, z: 10 }]);
  const [a, b, c, d] = [...square].reverse();
  // Its third edge is the one along z = 0.
  expect(stepBack([a, b, c, d], [0, 0, 0.2, 0])).toEqual([a, b, { x: 10, z: 0.2 }, { x: 0, z: 0.2 }]);
});

test("both walls of a corner step back by their own distance, and a ring with nothing to move is left alone", () => {
  expect(stepBack(square, [0.2, 0.3, 0, 0])[1]).toEqual({ x: 9.7, z: 0.2 });
  expect(stepBack(square, [0, 0, 0, 0])).toBe(square);
});
