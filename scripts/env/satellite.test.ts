import { expect, test } from "bun:test";

import { toUtm } from "./satellite";

test("a place falls where its UTM zone's grid has it", () => {
  // The CN Tower, 17N 630084 4833438.
  const [east, north] = toUtm(-79.387139, 43.642567, 17);
  expect(Math.abs(east - 630084)).toBeLessThan(1);
  expect(Math.abs(north - 4833438)).toBeLessThan(1);
});
