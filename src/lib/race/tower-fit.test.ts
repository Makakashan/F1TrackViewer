import { expect, test } from "bun:test";
import { towerFit } from "./tower-fit";

const [NATURAL, ROW] = [990, 44];

test("a television picture gets the tower at its own size", () => {
  expect(towerFit({ width: 1920, height: 1080 }, NATURAL, ROW)).toBeCloseTo(1, 2);
});

test("on a phone held upright most of the width stays the race's", () => {
  expect(246 * towerFit({ width: 390, height: 780 }, NATURAL, ROW)).toBeLessThan(145);
});

test("a tower the control bar would meet ends above it", () => {
  const height = 1120;
  expect(NATURAL * towerFit({ width: 820, height }, NATURAL, ROW)).toBeLessThanOrEqual(height - 152);
});

test("a short screen keeps rows large enough to press", () => {
  expect(ROW * towerFit({ width: 844, height: 320 }, NATURAL, ROW)).toBe(20);
});
