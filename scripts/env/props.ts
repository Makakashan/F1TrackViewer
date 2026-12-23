/**
 * Props placed by coordinate: from the overrides file, or derived from trusted
 * geometry (yachts along surveyed pontoons). Parametric shapes, or a named `.glb`.
 */

import { readFile } from "node:fs/promises";

import { Document, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { PNG } from "pngjs";

import type { HeightField } from "./heightfield";
import { addFlatQuad, addFlatTriangle, createMesh, type Mesh } from "./mesh";
import type { PierResult } from "./piers";
import { PALM_MODEL, palmModel } from "./palm";
import { PINE_MODEL, pineModel } from "./pine";
import type { ScenePlane } from "./plane";

export type PropKind = "yacht" | "sailboat" | "crane" | "grandstand";

/** Models made here rather than read from a kit. */
const BUILT_MODELS: Record<string, () => Mesh> = { [PALM_MODEL]: palmModel, [PINE_MODEL]: pineModel };

export interface PropPlacement {
  kind?: PropKind;
  /** A `.glb` under the repo root, placed instead of a parametric shape. */
  model?: string;
  lon: number;
  lat: number;
  /** Degrees clockwise from north, the way a compass bearing reads. */
  headingDeg?: number;
  /** Overall length along the heading. Each kind has its own default. */
  lengthM?: number;
  /**
   * Multiplier on a model's units; files disagree on what a unit is. Parametric kinds use
   * `lengthM`.
   */
  scale?: number;
  /** Scale so the longest horizontal side is this many metres. Wins over `scale`. */
  fitLengthM?: number;
  /**
   * Also fit the short side and height, so a building matches its plot instead of
   * the author's proportions.
   */
  fitWidthM?: number;
  fitHeightM?: number;
  /** Floor height in scene metres. Defaults to the ground under the placement. */
  groundY?: number;
  note?: string;
}

export interface PropResult {
  /** Below the waterline and the road: hulls, tower legs, stand frames. */
  dark: Mesh;
  /** Above it: superstructure, jibs, seating decks. */
  light: Mesh;
  /** Merged `.glb` models. Their colour rides in `albedo` so a kit keeps its palette. */
  models: Mesh;
  stats: {
    placed: number;
    berthed: number;
    fromOverrides: number;
    fromModels: number;
    skippedAground: number;
    byKind: Record<string, number>;
  };
}

// berthing
/** Least edge a boat is worth berthing against. Shorter is a pontoon's end. */
const MIN_BERTH_EDGE_M = 14;
/** A pontoon narrower than this is a marina's finger, lined with motorboats; yachts lie at the wide ones. */
const YACHT_PIER_M = 4;
const BOAT_MIN_M = 7;
const BOAT_MAX_M = 15;
/** Lengths to a beam. */
const YACHT_SLIM = 4.6;
const BOAT_SLIM = 3.1;
/** Clear water a hull needs, measured from the pontoon it is tied to. */
const BERTH_CLEAR_M = 1.5;
/** The water of a hand-drawn quay starts within this of its line. */
const QUAY_SLACK_M = 16;
/** Gap between neighbouring hulls, on top of their beam: yachts have fenders and crew, boats a rope. */
const BERTH_GAP_M = { yacht: 3, boat: 0.8 };
/** Both ends of an edge are left free, so boats do not stack into a corner. */
const BERTH_MARGIN_M = { yacht: 7, boat: 3 };
const YACHT_MIN_M = 18;
const YACHT_MAX_M = 46;
/** One hull in so many has a mast, off a count of the marina in photographs. */
const SAIL_SHARE = { yacht: 0.07, boat: 0.16 };
/** How far ahead of a berth the water is probed for room. */
const BERTH_PROBE_M = 60;
/** Clear water kept ahead of the bow. */
const BOW_CLEAR_M = 2;

type Point = { x: number; z: number };

/** The edge of a quay boats lie along, stern to it. */
export interface Quay {
  boats: "yachts" | "motorboats";
  from: [lon: number, lat: number];
  to: [lon: number, lat: number];
  note?: string;
}

/** Square to an edge, a metre long. */
function acrossEdge(a: Point, b: Point): [number, number] {
  const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  return [-(b.z - a.z) / length, (b.x - a.x) / length];
}

/** Mean width of a long thin deck. */
function widthOf(ring: Point[]): number {
  let area = 0;
  let around = 0;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    area += a.x * b.z - b.x * a.z;
    around += Math.hypot(b.x - a.x, b.z - a.z);
  });
  return Math.abs(area) / around;
}

/** Repeatable pseudo-randomness: the same berth gets the same boat every bake. */
function hashed(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function pointInRing(ring: { x: number; z: number }[], x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i];
    const b = ring[j];
    if (a.z > z === b.z > z) continue;
    if (x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

interface Hull {
  cx: number;
  cz: number;
  /** Along the hull, unit. The beam runs across it. */
  ux: number;
  uz: number;
  halfLength: number;
  halfBeam: number;
}

/**
 * Do two moored hulls overlap? Separating axes on two rectangles: boats on facing
 * pontoons have sterns apart and bows crossed.
 */
function hullsOverlap(a: Hull, b: Hull): boolean {
  const axes = [
    [a.ux, a.uz],
    [-a.uz, a.ux],
    [b.ux, b.uz],
    [-b.uz, b.ux],
  ];
  const dx = b.cx - a.cx;
  const dz = b.cz - a.cz;
  for (const [ax, az] of axes) {
    const centre = Math.abs(dx * ax + dz * az);
    const reachA =
      a.halfLength * Math.abs(a.ux * ax + a.uz * az) +
      a.halfBeam * Math.abs(-a.uz * ax + a.ux * az);
    const reachB =
      b.halfLength * Math.abs(b.ux * ax + b.uz * az) +
      b.halfBeam * Math.abs(-b.uz * ax + b.ux * az);
    if (centre > reachA + reachB) return false;
  }
  return true;
}

/** How far the water runs out from a berth before it meets ground. */
function openWaterAhead(
  sternX: number,
  sternZ: number,
  nx: number,
  nz: number,
  field: HeightField,
  plane: ScenePlane,
): { metres: number; hitsLand: boolean } {
  for (let t = 2; t <= BERTH_PROBE_M; t += 2) {
    if (!field.isWater(plane.lon(sternX + nx * t), plane.lat(sternZ + nz * t))) {
      return { metres: t - 2, hitsLand: true };
    }
  }
  return { metres: BERTH_PROBE_M, hitsLand: false };
}

/**
 * Yachts moored stern-to, a row per pontoon edge facing away from the deck, so a
 * comb or L-shaped pier does not fan boats out. Placed only over water.
 */
/** Shorter berths get a modelled boat: a superyacht hull shrunk to 20 m looks wrong. */
const KIT_BOAT_MAX_M = 22;

export function berthYachts(
  piers: PierResult,
  /** Quays the map does not tell from the shore, drawn by hand along their edge. */
  quays: Quay[],
  field: HeightField,
  plane: ScenePlane,
  /** Small-craft models to draw the short berths with, if any are downloaded. */
  kitBoats: string[] = [],
): PropPlacement[] {
  const berths: PropPlacement[] = [];
  /** Hulls already in the water, so nothing is moored through anything else. */
  const taken: Hull[] = [];
  let seed = 1;
  const isWater = (x: number, z: number) => field.isWater(plane.lon(x), plane.lat(z));

  /** A row of sterns along an edge, bows to the side `n` points to. */
  const moor = (a: Point, b: Point, [nx, nz]: [number, number], isMarina: boolean) => {
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    if (length < MIN_BERTH_EDGE_M) return;
    const ux = (b.x - a.x) / length;
    const uz = (b.z - a.z) / length;
    const [minM, maxM] = isMarina ? [BOAT_MIN_M, BOAT_MAX_M] : [YACHT_MIN_M, YACHT_MAX_M];
    const slim = isMarina ? BOAT_SLIM : YACHT_SLIM;
    const gapM = isMarina ? BERTH_GAP_M.boat : BERTH_GAP_M.yacht;
    const marginM = isMarina ? BERTH_MARGIN_M.boat : BERTH_MARGIN_M.yacht;

    let along = marginM;
    while (along <= length - marginM) {
      seed++;
      let clearM = BERTH_CLEAR_M;
      const isDry = (across: number) => !isWater(a.x + ux * (along + across) + nx * clearM, a.z + uz * (along + across) + nz * clearM);
      while (clearM < QUAY_SLACK_M && [0, minM / slim, -minM / slim].some(isDry)) clearM++;
      const sternX = a.x + ux * along + nx * clearM;
      const sternZ = a.z + uz * along + nz * clearM;

      // A berth is as long as the water in front of it. Facing rows split the gap.
      const room = openWaterAhead(sternX, sternZ, nx, nz, field, plane);
      const berthLength = room.hitsLand
        ? room.metres / 2 - BOW_CLEAR_M
        : room.metres - BOW_CLEAR_M;
      if (berthLength < minM) {
        along += minM / slim + gapM;
        continue;
      }
      const wanted = minM + hashed(seed) * (maxM - minM);
      const lengthM = Math.min(wanted, berthLength);
      const beam = lengthM / slim;
      along += beam + gapM;

      // Water under the whole hull, checked across the beam as well as along the keel.
      let afloat = true;
      for (let t = 0; t <= 1.0001 && afloat; t += 0.125) {
        for (const across of [-beam / 2, 0, beam / 2]) {
          if (!isWater(sternX + nx * lengthM * t + ux * across, sternZ + nz * lengthM * t + uz * across)) {
            afloat = false;
            break;
          }
        }
      }
      if (!afloat) continue;

      const hull: Hull = {
        cx: sternX + nx * (lengthM / 2),
        cz: sternZ + nz * (lengthM / 2),
        ux: nx,
        uz: nz,
        halfLength: lengthM / 2,
        halfBeam: beam / 2,
      };
      if (taken.some((other) => hullsOverlap(hull, other))) continue;

      taken.push(hull);
      const headingDeg = (Math.atan2(nx, nz) * 180) / Math.PI;
      if (kitBoats.length && lengthM < KIT_BOAT_MAX_M) {
        berths.push({
          model: kitBoats[Math.floor(hashed(seed + 0.5) * kitBoats.length) % kitBoats.length],
          // A model is placed by its middle, and the berth is measured from
          // its stern.
          lon: plane.lon(hull.cx),
          lat: plane.lat(hull.cz),
          headingDeg,
          fitLengthM: lengthM,
          groundY: 0,
        });
        continue;
      }
      berths.push({
        kind: hashed(seed + 0.25) < (isMarina ? SAIL_SHARE.boat : SAIL_SHARE.yacht) ? "sailboat" : "yacht",
        lon: plane.lon(sternX),
        lat: plane.lat(sternZ),
        headingDeg,
        lengthM,
      });
    }
  };

  for (const { kind, ring } of piers.decks) {
    if (kind !== "pier" || ring.length < 3) continue;
    const isMarina = widthOf(ring) < YACHT_PIER_M;
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      const out = acrossEdge(a, b);
      // Outward is decided by asking the ring, not by trusting its winding: a
      // surveyed way is drawn in whichever direction the mapper walked.
      const isInward = pointInRing(ring, (a.x + b.x) / 2 + out[0], (a.z + b.z) / 2 + out[1]);
      moor(a, b, isInward ? [-out[0], -out[1]] : out, isMarina);
    });
  }
  for (const { boats, from, to } of quays) {
    const [a, b] = [from, to].map(([lon, lat]) => ({ x: plane.x(lon), z: plane.z(lat) }));
    const [nx, nz] = acrossEdge(a, b);
    const isWet = isWater((a.x + b.x) / 2 + nx * QUAY_SLACK_M, (a.z + b.z) / 2 + nz * QUAY_SLACK_M);
    moor(a, b, isWet ? [nx, nz] : [-nx, -nz], boats === "motorboats");
  }
  return berths;
}

// parametric shapes
interface Frame {
  /** Origin, at the stern for a boat and at the centre for anything else. */
  x: number;
  y: number;
  z: number;
  /** Along the heading, and across it to the right. */
  ux: number;
  uz: number;
  nx: number;
  nz: number;
}

function at(frame: Frame, along: number, across: number, up: number) {
  return {
    x: frame.x + frame.ux * along + frame.nx * across,
    y: frame.y + up,
    z: frame.z + frame.uz * along + frame.nz * across,
  };
}

function box(
  mesh: Mesh,
  frame: Frame,
  from: number,
  to: number,
  halfWidth: number,
  base: number,
  top: number,
) {
  const corners = [
    [from, -halfWidth],
    [to, -halfWidth],
    [to, halfWidth],
    [from, halfWidth],
  ] as const;
  for (let i = 0; i < 4; i++) {
    const [a0, a1] = corners[i];
    const [b0, b1] = corners[(i + 1) % 4];
    const a = at(frame, a0, a1, base);
    const b = at(frame, b0, b1, base);
    const c = at(frame, b0, b1, top);
    const d = at(frame, a0, a1, top);
    addFlatQuad(mesh, a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z);
  }
  const [p, q, r, s] = corners.map(([a0, a1]) => at(frame, a0, a1, top));
  addFlatQuad(mesh, p.x, p.y, p.z, q.x, q.y, q.z, r.x, r.y, r.z, s.x, s.y, s.z);
}

/** A quad wound to face `out`, whichever order its corners came in. */
function facing(
  mesh: Mesh,
  corners: { x: number; y: number; z: number }[],
  out: [number, number, number],
) {
  const [a, b, c, d] = corners;
  const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
  const vx = d.x - a.x, vy = d.y - a.y, vz = d.z - a.z;
  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;
  if (nx * out[0] + ny * out[1] + nz * out[2] >= 0) {
    addFlatQuad(mesh, a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z);
  } else {
    addFlatQuad(mesh, a.x, a.y, a.z, d.x, d.y, d.z, c.x, c.y, c.z, b.x, b.y, b.z);
  }
}

/** Half-beam stern to bow: square transom, full middle, fine raked bow. */
const HULL_STATIONS: [number, number][] = [
  [0.0, 0.43],
  [0.1, 0.48],
  [0.4, 0.5],
  [0.65, 0.47],
  [0.82, 0.35],
  [0.94, 0.16],
  [1.0, 0.0],
];
/** The bow overhangs its waterline by this share of the length: a raked stem. */
const BOW_RAKE = 0.07;
/** One deck of superstructure, in metres: a real one, whatever the boat's size. */
const DECK_M = 2.4;

/** A motor yacht: white hull, raked bow, one to three stepped decks with dark glass. */
function yacht(dark: Mesh, light: Mesh, frame: Frame, lengthM: number) {
  const beam = lengthM / 4.8;
  const freeboard = 0.6 + lengthM * 0.06;
  const draught = 0.6;
  const sheerAt = (t: number) => freeboard * (1 + 0.3 * t * t);
  const side = (s: number): [number, number, number] => [frame.nx * s, 0, frame.nz * s];
  const ahead: [number, number, number] = [frame.ux, 0, frame.uz];
  const astern: [number, number, number] = [-frame.ux, 0, -frame.uz];
  const up: [number, number, number] = [0, 1, 0];

  // Topsides, from the sheer down to under the water, the waterline drawn in
  // from the deck and short of the bow.
  for (let i = 0; i < HULL_STATIONS.length - 1; i++) {
    const [t0, w0] = HULL_STATIONS[i];
    const [t1, w1] = HULL_STATIONS[i + 1];
    const wl = (t: number) => t * (1 - BOW_RAKE) * lengthM;
    for (const s of [-1, 1]) {
      facing(light, [
        at(frame, t0 * lengthM, w0 * beam * s, sheerAt(t0)),
        at(frame, t1 * lengthM, w1 * beam * s, sheerAt(t1)),
        at(frame, wl(t1), w1 * beam * 0.85 * s, -draught),
        at(frame, wl(t0), w0 * beam * 0.85 * s, -draught),
      ], side(s));
    }
    facing(light, [
      at(frame, t0 * lengthM, -w0 * beam, sheerAt(t0)),
      at(frame, t1 * lengthM, -w1 * beam, sheerAt(t1)),
      at(frame, t1 * lengthM, w1 * beam, sheerAt(t1)),
      at(frame, t0 * lengthM, w0 * beam, sheerAt(t0)),
    ], up);
  }
  const [, w0] = HULL_STATIONS[0];
  facing(dark, [
    at(frame, 0, -w0 * beam, sheerAt(0)),
    at(frame, 0, w0 * beam, sheerAt(0)),
    at(frame, 0, w0 * beam * 0.85, -draught),
    at(frame, 0, -w0 * beam * 0.85, -draught),
  ], astern);

  // Decks of superstructure, each set back from the one under it, its front
  // raked. Painted in three bands: bulkhead, glass, roof edge.
  const decks = lengthM < 24 ? 1 : lengthM < 34 ? 2 : 3;
  for (let deck = 0; deck < decks; deck++) {
    const aft = lengthM * (0.12 + 0.07 * deck);
    const fore = lengthM * (0.64 - 0.1 * deck);
    const half = beam * (0.4 - 0.06 * deck);
    const base = sheerAt(0.4) + deck * DECK_M;
    const rake = DECK_M * 0.6;
    const foreAt = (f: number) => fore - rake * f;
    const bands: [number, number, Mesh][] = [[0, 0.35, light], [0.35, 0.8, dark], [0.8, 1, light]];
    for (const [f0, f1, mesh] of bands) {
      const y0 = base + f0 * DECK_M;
      const y1 = base + f1 * DECK_M;
      for (const s of [-1, 1]) {
        facing(mesh, [
          at(frame, aft, half * s, y0),
          at(frame, foreAt(f0), half * s, y0),
          at(frame, foreAt(f1), half * s, y1),
          at(frame, aft, half * s, y1),
        ], side(s));
      }
      facing(mesh, [
        at(frame, foreAt(f0), -half, y0),
        at(frame, foreAt(f0), half, y0),
        at(frame, foreAt(f1), half, y1),
        at(frame, foreAt(f1), -half, y1),
      ], ahead);
      facing(light, [
        at(frame, aft, -half, y0),
        at(frame, aft, half, y0),
        at(frame, aft, half, y1),
        at(frame, aft, -half, y1),
      ], astern);
    }
    const top = base + DECK_M;
    facing(light, [
      at(frame, aft, -half, top),
      at(frame, foreAt(1), -half, top),
      at(frame, foreAt(1), half, top),
      at(frame, aft, half, top),
    ], up);
  }
}

const BOAT_STATIONS: [number, number][] = [[0, 0.46], [0.55, 0.5], [0.85, 0.3], [1, 0]];

/** The hull of a small boat or a sailing one; the first station's deck is `cockpit`. */
function smallHull(light: Mesh, cockpit: Mesh, frame: Frame, lengthM: number, beam: number, deck: number) {
  const side = (s: number): [number, number, number] => [frame.nx * s, 0, frame.nz * s];
  const astern: [number, number, number] = [-frame.ux, 0, -frame.uz];
  const up: [number, number, number] = [0, 1, 0];
  for (let i = 0; i < BOAT_STATIONS.length - 1; i++) {
    const [[t0, w0], [t1, w1]] = [BOAT_STATIONS[i], BOAT_STATIONS[i + 1]];
    const edge = (t: number, across: number, y: number) => at(frame, t * lengthM, across * beam, y);
    for (const s of [-1, 1]) {
      facing(light, [edge(t0, w0 * s, deck), edge(t1, w1 * s, deck), edge(t1 * 0.93, w1 * 0.85 * s, -0.3), edge(t0 * 0.93, w0 * 0.85 * s, -0.3)], side(s));
    }
    facing(i ? light : cockpit, [edge(t0, -w0, deck), edge(t1, -w1, deck), edge(t1, w1, deck), edge(t0, w0, deck)], up);
  }
  facing(light, [at(frame, 0, -0.46 * beam, deck), at(frame, 0, 0.46 * beam, deck), at(frame, 0, 0.39 * beam, -0.3), at(frame, 0, -0.39 * beam, -0.3)], astern);
}

/** A motorboat, a few dozen triangles of one: hundreds lie side by side, seen from the Rock. */
function motorboat(dark: Mesh, light: Mesh, frame: Frame, lengthM: number) {
  const beam = lengthM / BOAT_SLIM;
  const deck = 0.5 + lengthM * 0.06;
  const side = (s: number): [number, number, number] => [frame.nx * s, 0, frame.nz * s];
  const ahead: [number, number, number] = [frame.ux, 0, frame.uz];
  const up: [number, number, number] = [0, 1, 0];
  smallHull(light, dark, frame, lengthM, beam, deck);

  // The cabin: glass all round under a white top, its screen raked.
  const [aft, fore, half, top] = [0.3 * lengthM, 0.72 * lengthM, 0.34 * beam, deck + 1.1 + lengthM * 0.05];
  const roofFore = 0.56 * lengthM;
  for (const s of [-1, 1]) facing(dark, [at(frame, aft, half * s, deck), at(frame, fore, half * s, deck), at(frame, roofFore, half * s, top), at(frame, aft, half * s, top)], side(s));
  facing(dark, [at(frame, fore, -half, deck), at(frame, fore, half, deck), at(frame, roofFore, half, top), at(frame, roofFore, -half, top)], ahead);
  facing(light, [at(frame, aft * 0.7, -half, top), at(frame, roofFore, -half, top), at(frame, roofFore, half, top), at(frame, aft * 0.7, half, top)], up);
}

/** A sailing boat with its sail furled on the boom: from the Rock a marina is told by its masts. */
function sailboat(dark: Mesh, light: Mesh, frame: Frame, lengthM: number) {
  const beam = lengthM / 3.8;
  const deck = 0.5 + lengthM * 0.045;
  smallHull(light, light, frame, lengthM, beam, deck);
  box(dark, frame, 0.3 * lengthM, 0.62 * lengthM, 0.22 * beam, deck, deck + 0.35 + lengthM * 0.015);
  const [foot, half] = [0.56 * lengthM, 0.07 + lengthM * 0.004];
  const boom = deck + 1 + lengthM * 0.05;
  box(light, frame, foot - half, foot + half, half, deck, deck + lengthM * 1.25);
  box(dark, frame, 0.16 * lengthM, foot, half * 1.6, boom, boom + 0.3 + lengthM * 0.01);
}

/** A harbour crane: a tower on the quay and a jib reaching over the water. */
function crane(dark: Mesh, light: Mesh, frame: Frame, lengthM: number) {
  const leg = lengthM * 0.15;
  box(dark, frame, -leg, leg, leg, 0, lengthM * 0.86);
  box(light, frame, -leg * 0.7, lengthM * 0.9, leg * 0.35, lengthM * 0.86, lengthM);
}

/** A grandstand: a bank of seating raked back from the track. */
function grandstand(dark: Mesh, light: Mesh, frame: Frame, lengthM: number) {
  const depth = lengthM * 0.28;
  const height = lengthM * 0.22;
  box(dark, frame, -lengthM / 2, lengthM / 2, depth / 2, 0, height * 0.25);
  // The rake: a single sloped face is what reads as seating at this distance.
  const a = at(frame, -lengthM / 2, -depth / 2, height * 0.25);
  const b = at(frame, lengthM / 2, -depth / 2, height * 0.25);
  const c = at(frame, lengthM / 2, depth / 2, height);
  const d = at(frame, -lengthM / 2, depth / 2, height);
  addFlatQuad(light, a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z);
  for (const [end, side] of [[-lengthM / 2, -1], [lengthM / 2, 1]] as const) {
    const p = at(frame, end, -depth / 2, height * 0.25);
    const q = at(frame, end, depth / 2, height * 0.25);
    const r = at(frame, end, depth / 2, height);
    if (side < 0) addFlatTriangle(light, p.x, p.y, p.z, q.x, q.y, q.z, r.x, r.y, r.z);
    else addFlatTriangle(light, p.x, p.y, p.z, r.x, r.y, r.z, q.x, q.y, q.z);
  }
}

const DEFAULT_LENGTH_M: Record<PropKind, number> = {
  yacht: 30,
  sailboat: 12,
  crane: 28,
  grandstand: 40,
};

// models
/**
 * A `.glb` merged in where it is placed, for anything with a name. Its transforms
 * are baked down first.
 */
/** A texture, decoded once and sampled per vertex. */
interface Texel {
  width: number;
  height: number;
  data: Buffer;
}

/** Texture bytes are sRGB; vertex colours are linear. */
export function toLinear(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function sample(texture: Texel, u: number, v: number): [number, number, number] {
  // Nearest, and wrapped: a kit's atlas puts a flat colour under each island,
  // so filtering would only fetch a neighbouring island across a seam.
  const px = Math.min(texture.width - 1, Math.max(0, Math.floor((u - Math.floor(u)) * texture.width)));
  const py = Math.min(texture.height - 1, Math.max(0, Math.floor((v - Math.floor(v)) * texture.height)));
  const at = (py * texture.width + px) * 4;
  return [
    toLinear(texture.data[at]),
    toLinear(texture.data[at + 1]),
    toLinear(texture.data[at + 2]),
  ];
}

/**
 * Read a `.glb`, centre it on its footprint and stand it on y = 0, since authors
 * pick any origin.
 */
export async function readModel(path: string): Promise<Mesh> {
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ "meshopt.decoder": MeshoptDecoder });
  // Read by path rather than from bytes: a kit's `.glb` names its atlas as a
  // relative file, and only the path form can go and find it.
  const document: Document = await io.read(path);
  const mesh = createMesh();
  mesh.albedo = [];
  const decoded = new Map<string, Texel | null>();

  for (const node of document.getRoot().listNodes()) {
    const source = node.getMesh();
    if (!source) continue;
    const matrix = node.getWorldMatrix();
    for (const primitive of source.listPrimitives()) {
      const position = primitive.getAttribute("POSITION");
      const indices = primitive.getIndices();
      if (!position || !indices) continue;

      const material = primitive.getMaterial();
      const factor = material?.getBaseColorFactor() ?? [1, 1, 1, 1];
      const uv = primitive.getAttribute("TEXCOORD_0");
      const image = material?.getBaseColorTexture();
      let texture: Texel | null = null;
      if (image && uv) {
        const key = image.getName() || String(decoded.size);
        if (!decoded.has(key)) {
          const bytes = image.getImage();
          decoded.set(key, bytes ? (PNG.sync.read(Buffer.from(bytes)) as Texel) : null);
        }
        texture = decoded.get(key) ?? null;
      }

      const v = [0, 0, 0];
      const uvAt = [0, 0];
      const world = (index: number) => {
        position.getElement(index, v);
        return [
          matrix[0] * v[0] + matrix[4] * v[1] + matrix[8] * v[2] + matrix[12],
          matrix[1] * v[0] + matrix[5] * v[1] + matrix[9] * v[2] + matrix[13],
          matrix[2] * v[0] + matrix[6] * v[1] + matrix[10] * v[2] + matrix[14],
        ];
      };
      const colourAt = (index: number): [number, number, number] => {
        if (!texture || !uv) return [factor[0], factor[1], factor[2]];
        uv.getElement(index, uvAt);
        const texel = sample(texture, uvAt[0], uvAt[1]);
        return [texel[0] * factor[0], texel[1] * factor[1], texel[2] * factor[2]];
      };

      for (let i = 0; i < indices.getCount(); i += 3) {
        const ia = indices.getScalar(i);
        const ib = indices.getScalar(i + 1);
        const ic = indices.getScalar(i + 2);
        const a = world(ia);
        const b = world(ib);
        const c = world(ic);
        if (!addFlatTriangle(mesh, a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2])) continue;
        for (const index of [ia, ib, ic]) mesh.albedo.push(...colourAt(index));
      }
    }
  }
  const size = modelSize(mesh);
  for (let i = 0; i < mesh.positions.length; i += 3) {
    mesh.positions[i] -= size.centreX;
    mesh.positions[i + 1] -= size.floorY;
    mesh.positions[i + 2] -= size.centreZ;
  }
  return mesh;
}

export interface ModelSize {
  /** The longer horizontal side, which is what a placement fits to. */
  lengthM: number;
  /** The shorter one. */
  widthM: number;
  /** Which model axis the long side runs along, for turning it to match. */
  lengthAxis: "x" | "z";
  heightM: number;
  centreX: number;
  centreZ: number;
  floorY: number;
}

export function modelSize(mesh: Mesh): ModelSize {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < mesh.positions.length; i += 3) {
    minX = Math.min(minX, mesh.positions[i]);
    maxX = Math.max(maxX, mesh.positions[i]);
    minY = Math.min(minY, mesh.positions[i + 1]);
    maxY = Math.max(maxY, mesh.positions[i + 1]);
    minZ = Math.min(minZ, mesh.positions[i + 2]);
    maxZ = Math.max(maxZ, mesh.positions[i + 2]);
  }
  const spanX = maxX - minX;
  const spanZ = maxZ - minZ;
  return {
    lengthM: Math.max(spanX, spanZ),
    widthM: Math.min(spanX, spanZ),
    lengthAxis: spanX > spanZ ? "x" : "z",
    heightM: maxY - minY,
    centreX: (minX + maxX) / 2,
    centreZ: (minZ + maxZ) / 2,
    floorY: minY,
  };
}

/** Stretch per axis. Three values fit a kit to a surveyed footprint and measured height. */
export interface ModelScale {
  x: number;
  y: number;
  z: number;
}

function placeModel(target: Mesh, source: Mesh, frame: Frame, scale: ModelScale) {
  const base = target.positions.length / 3;
  for (let i = 0; i < source.positions.length; i += 3) {
    const along = source.positions[i + 2] * scale.z;
    const across = source.positions[i] * scale.x;
    const point = at(frame, along, across, source.positions[i + 1] * scale.y);
    target.positions.push(point.x, point.y, point.z);
    // A normal does not stretch with the surface: it goes the other way, or a
    // stretched wall lights as if it were still square to the sun.
    let nx = source.normals[i] / scale.x;
    let ny = source.normals[i + 1] / scale.y;
    let nz = source.normals[i + 2] / scale.z;
    const length = Math.hypot(nx, ny, nz) || 1;
    nx /= length;
    ny /= length;
    nz /= length;
    target.normals.push(
      frame.ux * nz + frame.nx * nx,
      ny,
      frame.uz * nz + frame.nz * nx,
    );
  }
  for (const index of source.indices) target.indices.push(base + index);
  if (source.albedo) {
    target.albedo ??= [];
    target.albedo.push(...source.albedo);
  }
}

// build
export async function buildProps(
  placements: PropPlacement[],
  /** The drawn ground, by the same rule the terrain was meshed with. */
  groundAt: (x: number, z: number) => number,
  plane: ScenePlane,
  repoRoot: string,
  /** Caller's hook to repaint a model by path, for kits in palettes that do not fit. */
  recolour?: (path: string, mesh: Mesh) => void,
): Promise<PropResult> {
  const dark = createMesh();
  const light = createMesh();
  const models = createMesh();
  models.albedo = [];
  const stats: PropResult["stats"] = {
    placed: 0,
    berthed: 0,
    fromOverrides: 0,
    fromModels: 0,
    skippedAground: 0,
    byKind: {},
  };

  const library = new Map<string, Mesh>();
  for (const placement of placements) {
    if (!placement.model || library.has(placement.model)) continue;
    const mesh = BUILT_MODELS[placement.model]?.() ?? (await readModel(`${repoRoot}/${placement.model}`));
    recolour?.(placement.model, mesh);
    library.set(placement.model, mesh);
  }

  for (const placement of placements) {
    const x = plane.x(placement.lon);
    const z = plane.z(placement.lat);
    const heading = ((placement.headingDeg ?? 0) * Math.PI) / 180;
    // A boat floats at the datum; everything else stands on the ground, and
    // where there is no ground there is nothing to stand on.
    const floats = (placement.kind === "yacht" || placement.kind === "sailboat") && placement.groundY === undefined;
    const ground = groundAt(x, z);
    if (!floats && placement.groundY === undefined && Number.isNaN(ground)) {
      stats.skippedAground++;
      continue;
    }
    const frame: Frame = {
      x,
      y: placement.groundY ?? (floats ? 0 : ground),
      z,
      ux: Math.sin(heading),
      uz: Math.cos(heading),
      nx: Math.cos(heading),
      nz: -Math.sin(heading),
    };

    const model = placement.model ? library.get(placement.model) : undefined;
    if (model) {
      const size = modelSize(model);
      const uniform = placement.fitLengthM && size.lengthM > 0
        ? placement.fitLengthM / size.lengthM
        : placement.scale ?? 1;
      // Width and height are fitted only where the placement asked for them:
      // a boat and a tree have no measured footprint to fill, so they keep
      // their own proportion and take the one scale.
      const across =
        placement.fitWidthM && size.widthM > 0 ? placement.fitWidthM / size.widthM : uniform;
      const up =
        placement.fitHeightM && size.heightM > 0 ? placement.fitHeightM / size.heightM : uniform;
      const scale: ModelScale =
        size.lengthAxis === "x"
          ? { x: uniform, y: up, z: across }
          : { x: across, y: up, z: uniform };
      // The heading names the long side of the thing, so a model authored
      // across its own x is turned a quarter turn to match. Without this a kit
      // house sits across its plot and a boat lies athwart its berth.
      const turned = size.lengthAxis === "x"
        ? {
            ...frame,
            ux: frame.nx,
            uz: frame.nz,
            nx: -frame.ux,
            nz: -frame.uz,
          }
        : frame;
      placeModel(models, model, turned, scale);
      stats.fromModels++;
    } else {
      const kind = placement.kind ?? "yacht";
      const lengthM = placement.lengthM ?? DEFAULT_LENGTH_M[kind];
      if (kind === "yacht" && lengthM <= BOAT_MAX_M) motorboat(dark, light, frame, lengthM);
      else if (kind === "sailboat") sailboat(dark, light, frame, lengthM);
      else if (kind === "yacht") yacht(dark, light, frame, lengthM);
      else if (kind === "crane") crane(dark, light, frame, lengthM);
      else grandstand(dark, light, frame, lengthM);
      stats.byKind[kind] = (stats.byKind[kind] ?? 0) + 1;
    }
    stats.placed++;
  }

  return { dark, light, models, stats };
}
