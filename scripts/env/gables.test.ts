import { expect, test } from "bun:test";

import { addGable } from "./gables";
import { createMesh } from "./mesh";

const colors = { roof: [1, 0, 0] as [number, number, number], wall: [1, 1, 1] as [number, number, number], isTiled: false };
/** Ten metres from west to east, six from north to south. */
const ring = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 6 }, { x: 0, z: 6 }];

for (const isHipped of [false, true]) {
  test(`a ${isHipped ? "hipped" : "gabled"} roof has its ridge on the bearing it is given, and is seen from above`, () => {
    const mesh = createMesh();
    addGable(mesh, ring, { bearingDeg: 90, eaveM: 100, riseM: 3, isHipped }, colors, 1);
    const points = Array.from({ length: mesh.positions.length / 3 }, (_, i) => mesh.positions.slice(i * 3, i * 3 + 3));
    const ridge = points.filter(([, y]) => Math.abs(y - 103) < 1e-6);
    expect(ridge.every(([, , z]) => Math.abs(z - 3) < 1e-6)).toBe(true);
    expect(Math.max(...ridge.map(([x]) => x)) - Math.min(...ridge.map(([x]) => x))).toBeGreaterThan(isHipped ? 2 : 10);
    for (let i = 1; i < mesh.normals.length; i += 3) expect(mesh.normals[i]).toBeGreaterThan(-1e-6);
  });
}
