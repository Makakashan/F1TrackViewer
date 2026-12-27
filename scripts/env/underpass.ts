/** A road that dives under the lap: two open ramps cut into the ground, and the bore between them. */

import { addFlatQuad, createMesh, type Mesh } from "./mesh";
import type { ScenePlane } from "./plane";
import type { RibbonPoint } from "./ribbon";

export interface Underpass {
  /** From the top of one ramp through both mouths to the top of the far one. */
  line: [number, number][];
  /** Which points of the line are its mouths, where a ramp bends on its way down: else the second and the last but one. */
  mouths?: [number, number];
  widthM: number;
  /** The road under the ground at either mouth, or at each of the two. */
  depthM: number | [number, number];
  /** How long the parapet over a mouth is, where it runs on past the ramp's walls. */
  headwallM?: number;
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

export function mouthsOf({ line, mouths: [a, b] = [1, line.length - 2] }: Underpass): [[number, number], [number, number]] {
  return [line[a], line[b]];
}

/** The way down in even steps, and which way it heads at each. */
function stationsOf(path: { x: number; z: number }[]) {
  const alongM = [0];
  for (let i = 1; i < path.length; i++) alongM.push(alongM[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z));
  const length = alongM[alongM.length - 1];
  const steps = Math.ceil(length / STEP_M);
  const heading = (i: number) => {
    const m = alongM[i] - alongM[i - 1];
    return { x: (path[i].x - path[i - 1].x) / m, z: (path[i].z - path[i - 1].z) / m };
  };
  let leg = 1;
  const stations = Array.from({ length: steps + 1 }, (_, k) => {
    const m = (length * k) / steps;
    while (leg < path.length - 1 && alongM[leg] < m) leg++;
    const u = heading(leg);
    return { x: path[leg - 1].x + u.x * (m - alongM[leg - 1]), z: path[leg - 1].z + u.z * (m - alongM[leg - 1]), u };
  });
  // Across the bend rather than across either leg, or the walls tear at the joint.
  const bent = stations.map((at, k) => {
    const [a, b] = [stations[Math.max(0, k - 1)], stations[Math.min(steps, k + 1)]];
    const m = Math.hypot(b.x - a.x, b.z - a.z);
    return { ...at, u: { x: (b.x - a.x) / m, z: (b.z - a.z) / m } };
  });
  return { stations: path.length > 2 ? bent : stations, steps, length };
}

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

  for (const { line, mouths: [atA, atB] = [1, line.length - 2], widthM, depthM: depths, headwallM = 0, footbridges = [] } of underpasses) {
    const points = line.map(([lon, lat]) => ({ x: plane.x(lon), z: plane.z(lat) }));
    const [mouthA, mouthB] = [points[atA], points[atB]];
    const half = widthM / 2;

    const [depthA, depthB] = typeof depths === "number" ? [depths, depths] : depths;

    for (const { path, mouth, beyond, depthM, beyondM } of [
      { path: points.slice(0, atA + 1), mouth: mouthA, beyond: mouthB, depthM: depthA, beyondM: depthB },
      { path: points.slice(atB).reverse(), mouth: mouthB, beyond: mouthA, depthM: depthB, beyondM: depthA },
    ]) {
      const [top] = path;
      const { stations, steps, length } = stationsOf(path);
      const { x: ux, z: uz } = stations[steps].u;
      const topY = groundAt(top.x, top.z);
      const mouthY = groundAt(mouth.x, mouth.z) - depthM;
      const at = (i: number, offset: number) => {
        const { x, z, u } = stations[Math.min(steps, Math.max(0, Math.floor(i)))];
        const past = ((i - Math.floor(i)) * length) / steps - (i < 0 ? length / steps : 0);
        return { x: x + u.x * past - u.z * offset, z: z + u.z * past + u.x * offset };
      };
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
      // Under the middle of the walls: at their face the ground's edge shows through it.
      const edge = half + WALL_M / 2;
      for (let i = 0; i <= steps; i++) ring.push(asPoint(rim(i, -edge)));
      for (let i = steps; i >= 0; i--) ring.push(asPoint(rim(i, edge)));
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
          const { u } = stations[i];
          const inward: Point = [u.z * side, 0, -u.x * side];
          const outward: Point = [-inward[0], 0, -inward[2]];
          const [a, b] = [rim(i, side * half), rim(i + 1, side * half)];
          const [c, d] = [rim(i, side * (half + WALL_M)), rim(i + 1, side * (half + WALL_M))];
          face(walls, floor(i, side * half), floor(i + 1, side * half), lifted(b, PARAPET_M), lifted(a, PARAPET_M), inward);
          face(walls, lifted(a, PARAPET_M), lifted(b, PARAPET_M), lifted(d, PARAPET_M), lifted(c, PARAPET_M), up);
          face(walls, lifted(c, -0.4), lifted(d, -0.4), lifted(d, PARAPET_M), lifted(c, PARAPET_M), outward);
        }
      }

      // The walls' own ends, which the road comes up between.
      for (const side of [-1, 1]) {
        const [a, b] = [rim(0, side * half), rim(0, side * (half + WALL_M))];
        const { u } = stations[0];
        face(walls, lifted(a, -0.4), lifted(b, -0.4), lifted(b, PARAPET_M), lifted(a, PARAPET_M), [-u.x, 0, -u.z]);
      }

      for (const [lon, lat] of footbridges) {
        const [x, z] = [plane.x(lon), plane.z(lat)];
        const near = stations.reduce((best, at, i) => (Math.hypot(at.x - x, at.z - z) < Math.hypot(stations[best].x - x, stations[best].z - z) ? i : best), 0);
        const { u, ...on } = stations[near];
        const along = near + (((x - on.x) * u.x + (z - on.z) * u.z) * steps) / length;
        if (along < 0 || along > steps) continue;
        const reach = ((FOOTBRIDGE.widthM / 2) * steps) / length;
        // As high as the walls, which it rests on.
        const corner = (end: number, side: number, drop = 0) =>
          lifted(rim(along + end * reach, side * (half + WALL_M)), PARAPET_M + 0.02 - drop);
        face(walls, corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1), up);
        for (const end of [-1, 1]) {
          const out: Point = [u.x * end, 0, u.z * end];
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

      // It runs on past the ramp's walls, on the ground.
      for (const side of headwallM > widthM ? [-1, 1] : []) {
        const [a, b] = [rim(steps, side * half), rim(steps, (side * headwallM) / 2)];
        const [aIn, bIn] = [a, b].map(([x, y, z]): Point => [x + ux * WALL_M, y, z + uz * WALL_M]);
        face(walls, lifted(a, -0.4), lifted(b, -0.4), lifted(b, PARAPET_M), lifted(a, PARAPET_M), out);
        face(walls, lifted(a, PARAPET_M), lifted(b, PARAPET_M), lifted(bIn, PARAPET_M), lifted(aIn, PARAPET_M), up);
        face(walls, lifted(aIn, -0.4), lifted(bIn, -0.4), lifted(bIn, PARAPET_M), lifted(aIn, PARAPET_M), [ux, 0, uz]);
        face(walls, lifted(b, -0.4), lifted(bIn, -0.4), lifted(bIn, PARAPET_M), lifted(b, PARAPET_M), [-uz * side, 0, ux * side]);
      }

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
      // Its floor is as dark as the rest of it: the ground's paint is what lies on top.
      face(bore, near(-half, 0), far(-half, 0), far(half, 0), near(half, 0), up);
      face(bore, near(-half, roofM), far(-half, midRoofM), far(half, midRoofM), near(half, roofM), [0, -1, 0]);
      for (const side of [-1, 1]) {
        face(bore, near(side * half, 0), far(side * half, 0), far(side * half, midRoofM), near(side * half, roofM), [-nx * side, 0, -nz * side]);
      }
    }
  }
  return { cuts, walls, bore, road };
}

const asPoint = ([x, y, z]: Point): RibbonPoint => ({ x, y, z });
