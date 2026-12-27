/** Car park bays as strips on the ground, whose lines the viewer's shader draws. */

import { groundTop } from "./greenery";
import { createMesh, type Mesh } from "./mesh";
import type { ScenePlane } from "./plane";

/** The middle of a row of bays, end to end, in lon/lat. */
export type BayRow = [fromLon: number, fromLat: number, toLon: number, toLat: number];

const BAY_WIDTH_M = 2.5;
const BAY_DEPTH_M = 5;
const LIFT_M = 0.08;
/** A strip is cut this often, to follow the ground. */
const STEP_M = 3;

export function buildBays(rows: BayRow[], plane: Pick<ScenePlane, "x" | "z">, standOn: (x: number, z: number) => number): Mesh {
  const mesh = createMesh();
  const facade: number[] = (mesh.facade = []);
  for (const [fromLon, fromLat, toLon, toLat] of rows) {
    const [ax, az, bx, bz] = [plane.x(fromLon), plane.z(fromLat), plane.x(toLon), plane.z(toLat)];
    const lengthM = Math.hypot(bx - ax, bz - az);
    const bays = Math.round(lengthM / BAY_WIDTH_M);
    const steps = Math.ceil(lengthM / STEP_M);
    const [sideX, sideZ] = [((az - bz) / lengthM) * (BAY_DEPTH_M / 2), ((bx - ax) / lengthM) * (BAY_DEPTH_M / 2)];
    const corners = Array.from({ length: steps + 1 }, (_, i) =>
      [-1, 1].map((side) => {
        const x = ax + ((bx - ax) * i) / steps + side * sideX;
        const z = az + ((bz - az) * i) / steps + side * sideZ;
        return [x, groundTop(standOn, x, z) + LIFT_M, z];
      }),
    ).flat();
    if (corners.some(([, y]) => Number.isNaN(y))) continue;
    const base = mesh.positions.length / 3;
    corners.forEach((corner, i) => {
      mesh.positions.push(...corner);
      mesh.normals.push(0, 1, 0);
      facade.push((bays * Math.floor(i / 2)) / steps, i % 2);
    });
    for (let i = base; i < base + steps * 2; i += 2) mesh.indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  }
  return mesh;
}
