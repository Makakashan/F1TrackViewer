/** Pitched roofs, where a survey has the way of the ridge: guessed from a footprint it comes out across the house. */

import type { BuildingColors } from "./city-colors";
import { addFlatQuad, addFlatTriangle, type Mesh } from "./mesh";

type Point = [number, number, number];

export interface Gable {
  /** Compass bearing of the ridge. */
  bearingDeg: number;
  /** Over the sea. */
  eaveM: number;
  riseM: number;
  /** The roof slopes at its ends too. */
  isHipped: boolean;
}

/** How far a roof reaches over its walls. */
const EAVES_M = 0.7;

/** Lays a pitched roof over a ring whose walls end at the eave. North is -z. */
export function addGable(mesh: Mesh, ring: { x: number; z: number }[], { bearingDeg, eaveM, riseM, isHipped }: Gable, colors: BuildingColors, tone: number): void {
  const bearing = (bearingDeg * Math.PI) / 180;
  const [ux, uz] = [Math.sin(bearing), -Math.cos(bearing)];
  const along = ring.map(({ x, z }) => x * ux + z * uz);
  const across = ring.map(({ x, z }) => -x * uz + z * ux);
  const [u0, u1, v0, v1] = [Math.min(...along), Math.max(...along), Math.min(...across), Math.max(...across)];
  const [middle, half] = [(v0 + v1) / 2, (v1 - v0) / 2];
  const at = (u: number, v: number, y: number): Point => [u * ux - v * uz, y, u * uz + v * ux];
  const quad = (a: Point, b: Point, c: Point, d: Point) => addFlatQuad(mesh, ...a, ...b, ...c, ...d);
  const triangle = (a: Point, b: Point, c: Point) => addFlatTriangle(mesh, ...a, ...b, ...c);

  const ridge = eaveM + riseM;
  const drop = eaveM - (EAVES_M * riseM) / half;
  const [from, to] = [u0 - EAVES_M, u1 + EAVES_M];
  const inset = isHipped ? Math.min(half + EAVES_M, (to - from) / 2 - 0.1) : 0;
  const [near, far] = [middle - half - EAVES_M, middle + half + EAVES_M];
  mesh.tone = tone;
  mesh.tint = colors.roof;
  quad(at(to, far, drop), at(to - inset, middle, ridge), at(from + inset, middle, ridge), at(from, far, drop));
  mesh.tone = tone * 0.94;
  quad(at(from, near, drop), at(from + inset, middle, ridge), at(to - inset, middle, ridge), at(to, near, drop));
  if (isHipped) {
    triangle(at(from, far, drop), at(from + inset, middle, ridge), at(from, near, drop));
    triangle(at(to, near, drop), at(to - inset, middle, ridge), at(to, far, drop));
    return;
  }
  mesh.tone = 1;
  mesh.tint = colors.wall;
  triangle(at(u0, v1, eaveM), at(u0, middle, ridge), at(u0, v0, eaveM));
  triangle(at(u1, v0, eaveM), at(u1, middle, ridge), at(u1, v1, eaveM));
}
