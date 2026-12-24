/** An umbrella pine, the Riviera's street tree: a bare trunk under a flat crown. */

import { addFlatQuad, addFlatTriangle, createMesh, type Mesh } from "./mesh";

/** Stands in for a file path in a placement's `model`. */
export const PINE_MODEL = "pine";

const SIDES = 7;
/** Proportions of a pine whose crown is one unit across. */
const TRUNK = { height: 0.62, radius: 0.035, sides: 4, root: -0.06 };
/** Two cushions, the upper one smaller and off to a side: centre, radius, underside and top. */
const CROWN = [
  { x: 0, z: 0, radius: 0.5, under: 0.46, rim: 0.6, top: 0.8 },
  { x: 0.1, z: -0.07, radius: 0.33, under: 0.7, rim: 0.82, top: 0.98 },
];
const TRUNK_COLOR = [0.3, 0.22, 0.16];
const CROWN_COLORS = [
  [0.13, 0.2, 0.08],
  [0.17, 0.25, 0.1],
  [0.11, 0.17, 0.07],
];

export function pineModel(): Mesh {
  const mesh = createMesh();
  mesh.albedo = [];
  const paint = (color: number[]) => {
    while (mesh.albedo!.length < mesh.positions.length) mesh.albedo!.push(...color);
  };
  const turn = (i: number, sides: number) => (i / sides) * Math.PI * 2;

  for (let i = 0; i < TRUNK.sides; i++) {
    const [a, b] = [turn(i, TRUNK.sides), turn(i + 1, TRUNK.sides)];
    const { radius: r, height, root } = TRUNK;
    const [ax, az, bx, bz] = [Math.cos(a) * r, Math.sin(a) * r, Math.cos(b) * r, Math.sin(b) * r];
    addFlatQuad(mesh, ax, root, az, ax, height, az, bx, height, bz, bx, root, bz);
  }
  paint(TRUNK_COLOR);

  CROWN.forEach(({ x, z, radius, under, rim, top }, cushion) => {
    // Every other point of the rim is pulled in, or the crown is a parasol.
    const at = (i: number) => {
      const reach = radius * (i % 2 ? 0.86 : 1);
      return [x + Math.cos(turn(i, SIDES)) * reach, z + Math.sin(turn(i, SIDES)) * reach] as const;
    };
    for (let i = 0; i < SIDES; i++) {
      const [ax, az] = at(i);
      const [bx, bz] = at((i + 1) % SIDES);
      addFlatTriangle(mesh, x, top, z, bx, rim, bz, ax, rim, az);
      addFlatTriangle(mesh, x, under, z, ax, rim, az, bx, rim, bz);
      paint(CROWN_COLORS[(i + cushion) % CROWN_COLORS.length]);
    }
  });
  return mesh;
}
