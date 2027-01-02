import { expect, test } from "bun:test";
import { buildBays, rowInScene } from "./bays";

const plane = { x: (lon: number) => lon, z: (lat: number) => -lat };

test("a row of bays lies face up on the ground, a line to every bay", () => {
  const mesh = buildBays([rowInScene([0, 0, 25, 10], plane)], (x) => x / 100);
  expect(Math.max(...mesh.facade!.filter((_, i) => i % 2 === 0))).toBe(Math.round(Math.hypot(25, 10) / 2.5));
  const at = (i: number) => mesh.positions.slice(i * 3, i * 3 + 3);
  const [a, b, c] = mesh.indices.slice(0, 3).map(at);
  expect((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2])).toBeGreaterThan(0);
  for (let i = 0; i < mesh.positions.length / 3; i++) expect(at(i)[1]).toBeGreaterThan(at(i)[0] / 100);
});

test("a row that leaves the ground is left out", () => {
  expect(buildBays([rowInScene([0, 0, 25, 0], plane)], () => Number.NaN).indices).toHaveLength(0);
});
