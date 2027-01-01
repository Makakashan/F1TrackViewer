/**
 * Where a street goes into the hill: a concrete mouth, square and dark. The ground is a height
 * field and cannot open, and paint that stops at the foot of a slope reads as a torn road.
 */

import { BELT_RADIUS_M, type Corridor } from "./belts";
import type { Benches } from "./benches";
import { drawnStreets } from "./ground-map";
import { addFlatQuad, createMesh, type Mesh } from "./mesh";
import type { HeightField } from "./heightfield";
import type { StreetWay, SurfaceWay } from "./overpass";
import type { ScenePlane } from "./plane";
import { mouthsOf, type Underpass } from "./underpass";

/** The survey's hill has to climb this much, this soon, or the way passes under a house or a deck instead. */
const HILL_M = 2;
const HILL_WITHIN_M = 12;
/** The opening: clear of the street's edge on both sides, and no taller than the hill can hide. */
const SIDE_M = 0.6;
const HEIGHT_M = { least: 3, most: 4.6 };
/** The concrete round the opening, how far it stands out of the hill and how far it runs in. */
const FRAME_M = 0.6;
const OUT_M = 0.6;
const IN_M = 5;
/** A passage this short is one box from end to end. */
const PASSAGE_M = 30;
/** Its roof stays this far off the middle of the lap it runs in under, or it lies across the road. */
const LAP_M = 10;
/** The dark lies this far behind the frame's face. */
const RECESS_M = 0.5;
/** Dug this far into the lowest ground under it. */
const DIG_M = 1;
/** The town's own concrete, over a portal's cooler grey. */
const CONCRETE = [0.82, 0.76, 0.66];
/** A mapped tunnel that ends this near an underpass's mouth is that underpass. */
const UNDERPASS_M = 15;
type Spot = [number, number, number];
const FOR_FEET = new Set(["footway", "path", "steps", "cycleway", "pedestrian", "track"]);

export function buildStreetMouths(
  streets: StreetWay[],
  surfaces: SurfaceWay[],
  field: HeightField,
  /** The ground as it is drawn. */
  groundAt: (x: number, z: number) => number,
  plane: ScenePlane,
  benches: Benches,
  corridor: Corridor,
  /** Those have ramps and mouths of their own. */
  underpasses: Underpass[] = [],
): { frame: Mesh; dark: Mesh } {
  const [frame, dark] = [createMesh(), createMesh()];

  const heightAt = (x: number, z: number) => field.heightAt(plane.lon(x), plane.lat(z));

  /** Node by node, the next point of the way that goes under, and how long it stays there. */
  const under = new Map<string, { next: [number, number]; lengthM: number }>();
  const crow = (a: [number, number], b: [number, number]) =>
    Math.hypot(plane.x(b[0]) - plane.x(a[0]), plane.z(b[1]) - plane.z(a[1]));
  for (const { offGround, area, highway, points } of streets) {
    if (!offGround || area || FOR_FEET.has(highway) || points.length < 2) continue;
    const [first, last] = [points[0], points[points.length - 1]];
    const lengthM = crow(first, last);
    // The two halves of a short passage point at each other, whatever the way does between.
    const isPassage = lengthM < PASSAGE_M;
    under.set(first.join(), { next: isPassage ? last : points[1], lengthM });
    under.set(last.join(), { next: isPassage ? first : points[points.length - 2], lengthM });
  }

  const done = new Set<string>();
  for (const way of drawnStreets(streets, surfaces, plane)) {
    if (way.area) continue;
    for (const end of [way.points[0], way.points[way.points.length - 1]]) {
      const tunnel = under.get(end.join());
      if (!tunnel || done.has(end.join())) continue;
      if (underpasses.some((underpass) => mouthsOf(underpass).some((mouth) => crow(end, mouth) < UNDERPASS_M))) continue;
      const { next, lengthM } = tunnel;
      const [x, z] = [plane.x(end[0]), plane.z(end[1])];
      const [dx, dz] = [plane.x(next[0]) - x, plane.z(next[1]) - z];
      const length = Math.hypot(dx, dz);
      const survey = heightAt(x, z);
      const floor = benches.at(x, z)?.level ?? survey;
      const lapM = corridor.distance(x, z);
      // The lap's own tunnel stands on the lap; the far belt has no streets.
      if (!length || Number.isNaN(floor) || lapM < way.lanes || lapM > BELT_RADIUS_M.city) continue;
      const [ux, uz] = [dx / length, dz / length];
      let hill = 0;
      for (let along = 2; along <= HILL_WITHIN_M; along += 2) {
        const rise = heightAt(x + ux * along, z + uz * along) - survey;
        if (rise > hill) hill = rise;
      }
      if (hill < HILL_M) continue;
      done.add(end.join());

      const height = Math.min(HEIGHT_M.most, Math.max(HEIGHT_M.least, hill));
      const half = way.lanes / 2 + SIDE_M;
      /** Corners across the street, up from it and into the hill, wound to face the way given. */
      const quad = (mesh: Mesh, facing: Spot, corners: Spot[]) => {
        const place = ([across, up, along]: Spot): Spot => [ux * along - uz * across, up, uz * along + ux * across];
        const [a, b, c, d] = corners.map(place);
        const [p, q] = [b.map((v, i) => v - a[i]), c.map((v, i) => v - a[i])];
        const normal = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
        const out = place(facing);
        const isFacing = normal[0] * out[0] + normal[1] * out[1] + normal[2] * out[2] > 0;
        const [A, B, C, D] = (isFacing ? [a, b, c, d] : [d, c, b, a]).map((v): Spot => [v[0] + x, v[1] + floor, v[2] + z]);
        addFlatQuad(mesh, ...A, ...B, ...C, ...D);
      };
      const upright = (mesh: Mesh, from: number, to: number, low: number, high: number, along: number, facing: 1 | -1 = -1) =>
        quad(mesh, [0, 0, facing], [[from, low, along], [from, high, along], [to, high, along], [to, low, along]]);
      const level = (facing: 1 | -1, half: number, up: number, to: number) =>
        quad(frame, [0, facing, 0], [[-half, up, -OUT_M], [-half, up, to], [half, up, to], [half, up, -OUT_M]]);
      const flank = (facing: 1 | -1, across: number, high: number, to: number) =>
        quad(frame, [facing, 0, 0], [[across, foot, -OUT_M], [across, high, -OUT_M], [across, high, to], [across, foot, to]]);

      const fullM = lengthM < PASSAGE_M ? lengthM / 2 : IN_M;
      const sides = [-half - FRAME_M, half + FRAME_M];
      let inM = fullM;
      while (inM > RECESS_M && sides.some((across) => corridor.distance(x + ux * inM - uz * across, z + uz * inM + ux * across) < LAP_M)) inM -= RECESS_M;
      const footings = sides.flatMap((across) => [0, inM / 2, inM].map((along) =>
        groundAt(x + ux * along - uz * across, z + uz * along + ux * across)));
      const foot = Math.min(0, ...footings.map((y) => y - floor).filter((y) => !Number.isNaN(y))) - DIG_M;
      const [wide, top] = [half + FRAME_M, height + FRAME_M];
      upright(dark, -half, half, foot, height, RECESS_M);
      upright(frame, -wide, -half, foot, top, -OUT_M);
      upright(frame, half, wide, foot, top, -OUT_M);
      upright(frame, -half, half, height, top, -OUT_M);
      // The opening's own sides and ceiling, then what stands out of the hill.
      flank(1, -half, height, RECESS_M);
      flank(-1, half, height, RECESS_M);
      level(-1, half, height, RECESS_M);
      flank(-1, -wide, top, inM);
      flank(1, wide, top, inM);
      level(1, wide, top, inM);
      if (lengthM >= PASSAGE_M || inM < fullM) upright(frame, -wide, wide, foot, top, inM, 1);
    }
  }
  frame.colors = Array.from({ length: frame.positions.length }, (_, i) => CONCRETE[i % 3]);
  return { frame, dark };
}
