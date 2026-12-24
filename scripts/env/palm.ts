/** A date palm, built here because no kit in `assets/` has one. */

import { addFlatQuad, addFlatTriangle, createMesh, type Mesh } from "./mesh";

/** Stands in for a file path in a placement's `model`. */
export const PALM_MODEL = "palm";

const FRONDS = 9;
const TRUNK_SIDES = 4;
/** Proportions of a palm whose crown is one unit across. */
const TRUNK_HEIGHT = 1.05;
/** Buried, so a slope or the mesh's rounding never shows air under so thin a trunk. */
const TRUNK_ROOT = -0.06;
const TRUNK_RADIUS = 0.045;
const FROND = { reach: 0.5, shoulder: 0.27, rise: 0.12, droop: 0.24, halfWidth: 0.1 };
const TRUNK_COLOR = [0.5, 0.36, 0.22];
const FROND_COLORS = [
  [0.3, 0.44, 0.16],
  [0.38, 0.52, 0.2],
  [0.25, 0.38, 0.14],
];

export function palmModel(): Mesh {
  const mesh = createMesh();
  mesh.albedo = [];
  const paint = (color: number[]) => {
    while (mesh.albedo!.length < mesh.positions.length) mesh.albedo!.push(...color);
  };
  const around = (angle: number, radius: number) => [Math.cos(angle) * radius, Math.sin(angle) * radius] as const;

  for (let i = 0; i < TRUNK_SIDES; i++) {
    const from = (i / TRUNK_SIDES) * Math.PI * 2;
    const to = ((i + 1) / TRUNK_SIDES) * Math.PI * 2;
    const [ax, az] = around(from, TRUNK_RADIUS);
    const [bx, bz] = around(to, TRUNK_RADIUS);
    addFlatQuad(mesh, ax, TRUNK_ROOT, az, ax * 0.7, TRUNK_HEIGHT, az * 0.7, bx * 0.7, TRUNK_HEIGHT, bz * 0.7, bx, TRUNK_ROOT, bz);
  }
  paint(TRUNK_COLOR);

  for (let i = 0; i < FRONDS; i++) {
    const angle = (i / FRONDS) * Math.PI * 2;
    // Every other frond hangs lower, or the crown is an umbrella.
    const drop = i % 2 ? 0.1 : 0;
    const [sx, sz] = around(angle, FROND.shoulder);
    const [tx, tz] = around(angle, FROND.reach);
    const [wx, wz] = around(angle + Math.PI / 2, FROND.halfWidth);
    const root = [0, TRUNK_HEIGHT, 0] as const;
    const left = [sx + wx, TRUNK_HEIGHT + FROND.rise - drop, sz + wz] as const;
    const right = [sx - wx, TRUNK_HEIGHT + FROND.rise - drop, sz - wz] as const;
    const tip = [tx, TRUNK_HEIGHT - FROND.droop - drop, tz] as const;
    // Both faces: the scene draws one side of a triangle, and a frond is seen from under too.
    addFlatTriangle(mesh, ...root, ...left, ...right);
    addFlatTriangle(mesh, ...left, ...tip, ...right);
    addFlatTriangle(mesh, ...root, ...right, ...left);
    addFlatTriangle(mesh, ...left, ...right, ...tip);
    paint(FROND_COLORS[i % FROND_COLORS.length]);
  }
  return mesh;
}
