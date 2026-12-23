/**
 * What each wall of a surveyed town wears, and where a point of it is: bays along it and
 * storeys up it, whole numbers of both, so no window is cut at a corner or a roof. OSM knows
 * none of it: the kind is read off a photograph, or guessed from the roof, the height and the tag.
 */

import { FACADE_LEAD, FACADE_SHADES, FACADE_SPAN, facadeCode, type FacadeKind } from "../../src/lib/env/facade-paint";
import type { Mesh } from "./mesh";

type Point = { x: number; z: number };

/** Nobody lives behind these walls. */
const WINDOWLESS = new Set([
  "church", "cathedral", "chapel", "garage", "garages", "roof", "parking", "stadium", "grandstand",
  "greenhouse", "service", "construction", "hangar", "shed", "bunker", "ruins", "transformer_tower",
]);
const BAY_M: Record<FacadeKind, number> = { bare: 0, shutters: 2.9, balconies: 3.8, windows: 3.1, bands: 4.2, stripes: 3.2, palace: 3.4 };
const STOREY_M = 2.9;
/** Left over above the last storey, this much of one is squeezed in as another: a five-metre house has two. */
const SQUEEZED_SHARE = 0.7;
/** Blocks this tall are the flats of the sixties and since, balcony over balcony. */
const FLATS_MIN_M = 21;
/** A lower one is a villa or a shed, with no shop in it. */
const SHOPS_MIN_M = 11;
/** Two or three centimetres on the wall: finer only makes the file larger. */
const round = (cells: number) => Math.round(cells * 128) / 128;
/** Corners sharper than this start another wall; a rounded front is one. */
const CORNER_RAD = 0.35;

export interface Facade {
  code: number;
  bayM: number;
  storeyM: number;
  /** Where the ground floor starts. */
  baseM: number;
}

/** In the shares a photograph of La Condamine has them. */
function guessKind(isTiled: boolean, heightM: number, seed: number): FacadeKind {
  if (isTiled) return "shutters";
  if (heightM >= FLATS_MIN_M) return seed % 10 < 6 ? "bands" : seed % 10 < 9 ? "balconies" : "windows";
  if (heightM >= SHOPS_MIN_M && seed % 3 === 2) return "bands";
  return seed % 3 ? "windows" : "shutters";
}

export function facadeFor(
  { building, surveyed, isTiled, heightM, baseM, seed }:
  { building: string; surveyed?: FacadeKind; isTiled: boolean; heightM: number; baseM: number; seed: number },
): Facade | null {
  if (surveyed ? surveyed === "bare" : WINDOWLESS.has(building)) return null;
  const storeys = Math.max(1, Math.floor(heightM / STOREY_M + 1 - SQUEEZED_SHARE));
  const kind = surveyed ?? guessKind(isTiled, heightM, seed);
  return {
    code: facadeCode({
      kind,
      shade: Math.floor(seed / 15) % FACADE_SHADES,
      hasShops: heightM >= SHOPS_MIN_M && Math.floor(seed / 120) % 2 === 0,
    }),
    // No two blocks in a street have quite the same rhythm.
    bayM: BAY_M[kind] * (0.9 + 0.05 * (seed % 7)),
    storeyM: heightM / storeys,
    baseM,
  };
}

/** Bays at each end of every edge of a ring, counted along the wall it is part of; null on a wall too short for one. */
export function baysAlong(ring: Point[], bayM: number): ([number, number] | null)[] {
  const n = ring.length;
  const edges = ring.map((a, i) => {
    const b = ring[(i + 1) % n];
    return { lengthM: Math.hypot(b.x - a.x, b.z - a.z), heading: Math.atan2(b.z - a.z, b.x - a.x) };
  });
  const isCorner = (i: number) => {
    const turn = edges[i].heading - edges[(i + n - 1) % n].heading;
    return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) > CORNER_RAD;
  };
  const bays: ([number, number] | null)[] = Array(n).fill(null);
  const start = Math.max(0, edges.findIndex((_, i) => isCorner(i)));
  for (let k = 0; k < n; ) {
    const wall = [(start + k) % n];
    while (k + wall.length < n && !isCorner((start + k + wall.length) % n)) wall.push((start + k + wall.length) % n);
    k += wall.length;
    const lengthM = wall.reduce((sum, i) => sum + edges[i].lengthM, 0);
    const count = Math.min(FACADE_SPAN - 2 * FACADE_LEAD, Math.round(lengthM / bayM));
    if (!count) continue;
    let past = 0;
    for (const i of wall) {
      const from = past;
      past += edges[i].lengthM;
      bays[i] = [(from / lengthM) * count, (past / lengthM) * count];
    }
  }
  return bays;
}

/** Says where on its wall every vertex from `first` on is; the ones before it that nobody dressed stay bare. */
export function dressWall(mesh: Mesh, first: number, a: Point, b: Point, bays: [number, number], facade: Facade) {
  const at = (mesh.facade ??= []);
  while (at.length < first * 2) at.push(0);
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const square = dx * dx + dz * dz;
  for (let v = first; v < mesh.positions.length / 3; v++) {
    const t = ((mesh.positions[v * 3] - a.x) * dx + (mesh.positions[v * 3 + 2] - a.z) * dz) / square;
    at.push(
      facade.code * FACADE_SPAN + FACADE_LEAD + round(bays[0] + (bays[1] - bays[0]) * t),
      round((mesh.positions[v * 3 + 1] - facade.baseM) / facade.storeyM),
    );
  }
}
