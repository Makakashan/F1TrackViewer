import { expect, test } from "bun:test";

import { runoffReach } from "./ground-map";

/** A stadium lap: two 600 m straights joined by bends of 80 m radius, a sample every ~10 m. */
function stadium(clockwise: boolean): { x: number; z: number }[] {
  const points: { x: number; z: number }[] = [];
  for (let x = -300; x < 300; x += 10) points.push({ x, z: -80 });
  for (let i = 0; i < 25; i++) {
    const a = -Math.PI / 2 + (i / 25) * Math.PI;
    points.push({ x: 300 + Math.cos(a) * 80, z: Math.sin(a) * 80 });
  }
  for (let x = 300; x > -300; x -= 10) points.push({ x, z: 80 });
  for (let i = 0; i < 25; i++) {
    const a = Math.PI / 2 + (i / 25) * Math.PI;
    points.push({ x: -300 + Math.cos(a) * 80, z: Math.sin(a) * 80 });
  }
  return clockwise ? points : points.reverse();
}

test("run-off lies outside the corner and nowhere on a straight", () => {
  // Eastward along the north side with z south: a right-hander, so its outside is the left.
  const right = runoffReach(stadium(true));
  expect(Math.max(...right.left)).toBeGreaterThan(50);
  expect(Math.max(...right.right)).toBe(0);
  expect(right.left[30]).toBe(0);

  const left = runoffReach(stadium(false));
  expect(Math.max(...left.right)).toBeGreaterThan(50);
  expect(Math.max(...left.left)).toBe(0);
});

test("run-off eases along the lap, across the start line too", () => {
  const { left } = runoffReach(stadium(true));
  for (let i = 0; i < left.length; i++) {
    expect(Math.abs(left[i] - left[(i + 1) % left.length])).toBeLessThan(8);
  }
});
