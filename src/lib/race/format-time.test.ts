import { expect, test } from "bun:test";
import { formatGap } from "./format-time";

test("gaps read in thousandths, and never in sixty seconds", () => {
  expect(formatGap(5.43)).toBe("+5.430");
  expect(formatGap(59.9996)).toBe("+1:00.0");
  expect(formatGap(-0.01)).toBe("+0.000");
});
