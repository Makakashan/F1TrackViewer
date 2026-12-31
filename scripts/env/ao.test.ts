import { expect, test } from "bun:test";

import { applyAlbedo, clearShade, keepLights, ringDistance } from "./ao";
import { createMesh } from "./mesh";

test("shade is let go beside ground that carries none, and comes back past it", () => {
  const square = [[0, 0], [10, 0], [10, 10], [0, 10]].map(([x, z]) => ({ x, z }));
  const { at } = clearShade({ at: () => [0.6, 0.6, 0.6], sloped: 0 }, (x, z) => ringDistance(square)(x, z) - 4, 10);
  expect(at(5, 5, 4)).toEqual([1, 1, 1]);
  expect(at(13, 5, 4)).toEqual([1, 1, 1]);
  expect(at(19, 5, 4)![0]).toBeCloseTo(0.8, 5);
  expect(at(40, 5, 4)![0]).toBeCloseTo(0.6, 5);
});

test("no shade lies on what gives light, nor on a roof over the lamps", () => {
  const mesh = createMesh();
  mesh.colors = Array(9).fill(0.5);
  mesh.albedo = [1, 1, 1, 1, 1, 0.95, 0.9, 0.9, 0.9];
  applyAlbedo(mesh, [1, 1, 1], 1);
  keepLights(mesh);
  expect(mesh.colors.slice(0, 6)).toEqual([1, 1, 1, 1, 1, 0.95]);
  expect(mesh.colors[6]).toBeCloseTo(0.45, 5);
});
