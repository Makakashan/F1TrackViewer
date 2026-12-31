import { expect, test } from "bun:test";
import { formatGap, formatTime } from "./format-time";

test("gaps read in thousandths, and never in sixty seconds", () => {
  expect(formatGap(5.43)).toBe("+5.430");
  expect(formatGap(59.9996)).toBe("+1:00.0");
  expect(formatGap(-0.01)).toBe("+0.000");
  expect(formatGap(null)).toBe("");
});

test("a lap has minutes, a race has hours", () => {
  expect(formatTime(98.335)).toBe("1:38.335");
  expect(formatTime(59.9996)).toBe("1:00.000");
  expect(formatTime(4405.0071)).toBe("1:13:25.007");
});
