/** Car park bays, and the dashes between lanes, as strips on the ground whose lines the viewer's shader draws. */

import { LANE_MARK } from "../../src/lib/env/bay-paint";
import { groundTop } from "./greenery";
import { createMesh, type Mesh } from "./mesh";
import type { ScenePlane } from "./plane";

/** The middle of a row of bays, end to end, in lon/lat. */
export type BayRow = [fromLon: number, fromLat: number, toLon: number, toLat: number];
/** The same in scene metres. */
export type Row = [from: { x: number; z: number }, to: { x: number; z: number }];

export const BAY_WIDTH_M = 2.5;
export const BAY_DEPTH_M = 5;
const LIFT_M = 0.08;
/** The line between two lanes: how wide, and metres from dash to dash. */
const DASHES = { widthM: 0.18, everyM: 9 };
/** A strip is cut this often, to follow the ground. */
const STEP_M = 3;
const LANE_STEP_M = 12;

export const rowInScene = ([fromLon, fromLat, toLon, toLat]: BayRow, plane: Pick<ScenePlane, "x" | "z">): Row =>
  [{ x: plane.x(fromLon), z: plane.z(fromLat) }, { x: plane.x(toLon), z: plane.z(toLat) }];

export function buildBays(rows: Row[], standOn: (x: number, z: number) => number, lanes: Row[] = []): Mesh {
  const mesh = createMesh();
  const facade: number[] = (mesh.facade = []);
  const strips = [...rows.map((row) => ({ row, widthM: BAY_DEPTH_M, everyM: BAY_WIDTH_M, mark: 0 })), ...lanes.map((row) => ({ row, ...DASHES, mark: LANE_MARK }))];
  for (const { row: [{ x: ax, z: az }, { x: bx, z: bz }], widthM, everyM, mark } of strips) {
    const lengthM = Math.hypot(bx - ax, bz - az);
    const lines = Math.max(1, Math.round(lengthM / everyM));
    const steps = Math.ceil(lengthM / (mark ? LANE_STEP_M : STEP_M));
    const [sideX, sideZ] = [((az - bz) / lengthM) * (widthM / 2), ((bx - ax) / lengthM) * (widthM / 2)];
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
      facade.push((lines * Math.floor(i / 2)) / steps, mark + (i % 2));
    });
    for (let i = base; i < base + steps * 2; i += 2) mesh.indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  }
  return mesh;
}
