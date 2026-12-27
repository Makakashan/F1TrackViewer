import { expect, test } from "bun:test";

import { clearShade, ringDistance } from "./ao";

test("shade is let go beside ground that carries none, and comes back past it", () => {
  const square = [[0, 0], [10, 0], [10, 10], [0, 10]].map(([x, z]) => ({ x, z }));
  const { at } = clearShade({ at: () => [0.6, 0.6, 0.6], sloped: 0 }, (x, z) => ringDistance(square)(x, z) - 4, 10);
  expect(at(5, 5, 4)).toEqual([1, 1, 1]);
  expect(at(13, 5, 4)).toEqual([1, 1, 1]);
  expect(at(19, 5, 4)![0]).toBeCloseTo(0.8, 5);
  expect(at(40, 5, 4)![0]).toBeCloseTo(0.6, 5);
});
