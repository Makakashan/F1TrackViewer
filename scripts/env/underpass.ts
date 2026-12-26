/** A road that dives under the lap: two open ramps cut into the ground, and the bore between them. */

import { addFlatQuad, createMesh, type Mesh } from "./mesh";
import type { ScenePlane } from "./plane";
import type { RibbonPoint } from "./ribbon";

export interface Underpass {
  /** Top of one ramp, its mouth, the far mouth, the top of the far ramp. */
  line: [[number, number], [number, number], [number, number], [number, number]];
  widthM: number;
  /** The road under the ground at either mouth, or at each of the two. */
  depthM: number | [number, number];
  /** Where a slab spans a ramp from wall to wall. */
  footbridges?: [number, number][];
  note?: string;
}

const STEP_M = 4;
const PARAPET_M = 0.9;
const WALL_M = 0.3;
/** What is left of the depth over the bore's roof. */
const DECK_M = 1.1;
const FOOTBRIDGE = { widthM: 2.2, thickM: 0.35 };

type Point = [number, number, number];

/** Drawn on the side `toward` looks from. */
function face(mesh: Mesh, a: Point, b: Point, c: Point, d: Point, toward: Point) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const facing =
    (u[1] * v[2] - u[2] * v[1]) * toward[0] + (u[2] * v[0] - u[0] * v[2]) * toward[1] + (u[0] * v[1] - u[1] * v[0]) * toward[2];
  if (facing >= 0) addFlatQuad(mesh, ...a, ...b, ...c, ...d);
  else addFlatQuad(mesh, ...a, ...d, ...c, ...b);
}

export function buildUnderpasses(
  underpasses: Underpass[],
  plane: ScenePlane,
  groundAt: (x: number, z: number) => number,
): { /** Closed rings the terrain is left out of. */ cuts: RibbonPoint[][]; walls: Mesh; bore: Mesh; road: Mesh } {
  const cuts: RibbonPoint[][] = [];
  const walls = createMesh();
  const bore = createMesh();
  const road = createMesh();
  const up: Point = [0, 1, 0];

  for (const { line, widthM, depthM: depths, footbridges = [] } of underpasses) {
    const [topA, mouthA, mouthB, topB] = line.map(([lon, lat]) => ({ x: plane.x(lon), z: plane.z(lat) }));
    const half = widthM / 2;

    const [depthA, depthB] = typeof depths === "number" ? [depths, depths] : depths;

    for (const { top, mouth, beyond, depthM, beyondM } of [
      { top: topA, mouth: mouthA, beyond: mouthB, depthM: depthA, beyondM: depthB },
      { top: topB, mouth: mouthB, beyond: mouthA, depthM: depthB, beyondM: depthA },
    ]) {
      const length = Math.hypot(mouth.x - top.x, mouth.z - top.z);
      const [ux, uz] = [(mouth.x - top.x) / length, (mouth.z - top.z) / length];
      const steps = Math.ceil(length / STEP_M);
      const topY = groundAt(top.x, top.z);
      const mouthY = groundAt(mouth.x, mouth.z) - depthM;
      const at = (i: number, offset: number) => ({
        x: top.x + (ux * length * i) / steps - uz * offset,
        z: top.z + (uz * length * i) / steps + ux * offset,
      });
      const floorY = (i: number) => topY + ((mouthY - topY) * i) / steps;
      const rim = (i: number, offset: number): Point => {
        const { x, z } = at(i, offset);
        return [x, groundAt(x, z), z];
      };
      const lifted = ([x, y, z]: Point, by: number): Point => [x, y + by, z];
      const floor = (i: number, offset: number): Point => {
        const { x, z } = at(i, offset);
        return [x, floorY(i), z];
      };

      const ring: RibbonPoint[] = [];
      for (let i = 0; i <= steps; i++) ring.push(asPoint(rim(i, -half)));
      for (let i = steps; i >= 0; i--) ring.push(asPoint(rim(i, half)));
      cuts.push([...ring, ring[0]]);

      // Tucked under the ground at the top, or the sea shows through the joint.
      const under = (offset: number): Point => {
        const { x, z } = at(-0.2, offset);
        return [x, topY - 0.3, z];
      };
      face(road, under(-half), floor(0, -half), floor(0, half), under(half), up);
      for (let i = 0; i < steps; i++) {
        face(road, floor(i, -half), floor(i + 1, -half), floor(i + 1, half), floor(i, half), up);
        for (const side of [-1, 1]) {
          const inward: Point = [uz * side, 0, -ux * side];
          const outward: Point = [-inward[0], 0, -inward[2]];
          const [a, b] = [rim(i, side * half), rim(i + 1, side * half)];
          const [c, d] = [rim(i, side * (half + WALL_M)), rim(i + 1, side * (half + WALL_M))];
          face(walls, floor(i, side * half), floor(i + 1, side * half), lifted(b, PARAPET_M), lifted(a, PARAPET_M), inward);
          face(walls, lifted(a, PARAPET_M), lifted(b, PARAPET_M), lifted(d, PARAPET_M), lifted(c, PARAPET_M), up);
          face(walls, lifted(c, -0.4), lifted(d, -0.4), lifted(d, PARAPET_M), lifted(c, PARAPET_M), outward);
        }
      }

      for (const [lon, lat] of footbridges) {
        const along = (((plane.x(lon) - top.x) * ux + (plane.z(lat) - top.z) * uz) * steps) / length;
        if (along < 0 || along > steps) continue;
        const reach = ((FOOTBRIDGE.widthM / 2) * steps) / length;
        // As high as the walls, which it rests on.
        const corner = (end: number, side: number, drop = 0) =>
          lifted(rim(along + end * reach, side * (half + WALL_M)), PARAPET_M + 0.02 - drop);
        face(walls, corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1), up);
        for (const end of [-1, 1]) {
          const out: Point = [ux * end, 0, uz * end];
          face(walls, corner(end, -1), corner(end, 1), corner(end, 1, FOOTBRIDGE.thickM), corner(end, -1, FOOTBRIDGE.thickM), out);
        }
      }

      // The deck's edge over the mouth.
      const roof = mouthY + depthM - DECK_M;
      const [left, right] = [rim(steps, -half), rim(steps, half)];
      const [leftIn, rightIn] = [left, right].map(([x, y, z]): Point => [x + ux * WALL_M, y, z + uz * WALL_M]);
      const out: Point = [-ux, 0, -uz];
      face(walls, [left[0], roof, left[2]], [right[0], roof, right[2]], lifted(right, PARAPET_M), lifted(left, PARAPET_M), out);
      face(walls, lifted(left, PARAPET_M), lifted(right, PARAPET_M), lifted(rightIn, PARAPET_M), lifted(leftIn, PARAPET_M), up);
      face(walls, lifted(leftIn, -0.4), lifted(rightIn, -0.4), lifted(rightIn, PARAPET_M), lifted(leftIn, PARAPET_M), [ux, 0, uz]);

      // Half the bore from each mouth, so both meet the ramp they belong to.
      const mid = { x: (mouth.x + beyond.x) / 2, z: (mouth.z + beyond.z) / 2 };
      const midY = (mouthY + groundAt(beyond.x, beyond.z) - beyondM) / 2;
      const along = Math.hypot(mid.x - mouth.x, mid.z - mouth.z);
      const [nx, nz] = [-(mid.z - mouth.z) / along, (mid.x - mouth.x) / along];
      const roofM = depthM - DECK_M;
      const midRoofM = (depthM + beyondM) / 2 - DECK_M;
      const near = (offset: number, height: number): Point => {
        const { x, z } = at(steps, offset);
        return [x, mouthY + height, z];
      };
      const far = (offset: number, height: number): Point => [mid.x + nx * offset, midY + height, mid.z + nz * offset];
      face(road, near(-half, 0), far(-half, 0), far(half, 0), near(half, 0), up);
      face(bore, near(-half, roofM), far(-half, midRoofM), far(half, midRoofM), near(half, roofM), [0, -1, 0]);
      for (const side of [-1, 1]) {
        face(bore, near(side * half, 0), far(side * half, 0), far(side * half, midRoofM), near(side * half, roofM), [-nx * side, 0, -nz * side]);
      }
    }
  }
  return { cuts, walls, bore, road };
}

const asPoint = ([x, y, z]: Point): RibbonPoint => ({ x, y, z });
