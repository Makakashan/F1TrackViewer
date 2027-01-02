import { expect, test } from "bun:test";
import { PAST_RIM, standPastRim } from "./past-rim";

test("only what is past the rim is stood on the ground there", () => {
  const records = Int16Array.from([100, 42, -50, 7, 200, PAST_RIM, 300, 7]);
  expect([...standPastRim(records, 4, (x, z) => x + z)]).toEqual([100, 42, -50, 7, 200, 500, 300, 7]);
});
