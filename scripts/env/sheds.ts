/** The plain halls round a circuit: workshops, garages, tents and washrooms, told apart by their roofs, doors and windows. */

import type { Builder, Frame } from "./landmarks";

type Point = [number, number, number];
type Facing = [number, number, number];
/** Walls by where they stand: the front, the back, and the ends where the front starts and stops. */
type Side = "front" | "back" | "start" | "end";

export interface Shed {
  /** To the eaves. */
  heightM: number;
  /** What the ridges, which run along the front, add to that. None for a flat roof behind a parapet. */
  ridgeM?: number;
  ridges?: number;
  /** The roof slopes at its ends too, over this much of its length. */
  hipM?: number;
  /** A sunken strip along the middle of the roof, in place of its ridge. */
  wellM?: number;
  /** Panes of clear sheet in each slope. */
  rooflights?: number;
  /** Metres between the joints of the roof's sheets. */
  seamsM?: number;
  color?: string;
  roof?: string;
  /** Bricks under the cladding, this high. */
  bricksM?: number;
  /** Roller doors on each wall. */
  doors?: Partial<Record<Side, number>>;
  doorM?: [width: number, height: number];
  doorColor?: string;
  /** Storeys of windows on each wall. */
  windows?: Partial<Record<Side, number>>;
  /** Of one window, and of the bay it stands in. */
  windowM?: [width: number, height: number];
  bayM?: number;
}

const UP: Facing = [0, 1, 0];
const minus = ([x, y, z]: Facing): Facing => [-x, -y, -z];

/** Below its floor, so that no slope of the ground shows a gap. */
const FOOT_M = -2;
const CLADDING = "#c9cdcf";
const BRICK = "#96694f";
const GLASS = "#3f5058";
const PANEL = "#8e959b";
const SEAM_SHADE = 0.86;
const EAVE = { overM: 0.35, deepM: 0.4, shade: 0.8 };
const PARAPET_M = 0.6;
const STOREY_M = 3.2;
const SILL_M = 1;
/** Doors, panes and joints stand this proud of what they are on: closer and the two flicker from afar. */
const PROUD_M = 0.12;
const ROOFLIGHT = { widthM: 1.2, from: 0.22, to: 0.78 };
const SEAM_M = 0.3;

const shaded = (hex: string, share: number) =>
  "#" + [1, 3, 5].map((i) => Math.min(255, Math.round(Number.parseInt(hex.slice(i, i + 2), 16) * share)).toString(16).padStart(2, "0")).join("");

export function shed(b: Builder, f: Frame, length: number, depth: number, look: Shed) {
  const { heightM, ridgeM = 0, ridges = 1, hipM = 0, wellM = 0, rooflights = 0, seamsM = 0, bricksM = 0 } = look;
  const { color = CLADDING, roof = color, doors = {}, doorM = [4, Math.min(4.2, heightM - 0.8)], doorColor = PANEL } = look;
  const { windows = {}, windowM = [1.8, 1.3], bayM = 3.4 } = look;
  const p = f.at;

  const walls: Record<Side, { lengthM: number; out: Facing; at(s: number, y: number, proud?: number): Point }> = {
    front: { lengthM: length, out: minus(f.back), at: (s, y, proud = 0) => p(s, -proud, y) },
    back: { lengthM: length, out: f.back, at: (s, y, proud = 0) => p(s, depth + proud, y) },
    start: { lengthM: depth, out: minus(f.along), at: (s, y, proud = 0) => p(-proud, s, y) },
    end: { lengthM: depth, out: f.along, at: (s, y, proud = 0) => p(length + proud, s, y) },
  };
  for (const [side, { lengthM, out, at }] of Object.entries(walls) as [Side, (typeof walls)[Side]][]) {
    const stretch = (s0: number, s1: number, y0: number, y1: number, hex: string, proud = 0) =>
      b.quad(at(s0, y0, proud), at(s1, y0, proud), at(s1, y1, proud), at(s0, y1, proud), out, hex);
    if (bricksM) stretch(0, lengthM, FOOT_M, bricksM, BRICK);
    stretch(0, lengthM, bricksM || FOOT_M, heightM, color);

    // Its upper edge goes back to the wall: a pane on its own hangs in the air.
    const opening = (middle: number, [widthM, tallM]: [number, number], y: number, hex: string) => {
      const [s0, s1] = [middle - widthM / 2, middle + widthM / 2];
      stretch(s0, s1, y, y + tallM, hex, PROUD_M);
      b.quad(at(s0, y + tallM, PROUD_M), at(s1, y + tallM, PROUD_M), at(s1, y + tallM), at(s0, y + tallM), UP, hex);
    };

    const gates = doors[side] ?? 0;
    const doorWidthM = Math.min(doorM[0], (lengthM / gates) * 0.86);
    for (let i = 0; i < gates; i++) {
      const middle = (lengthM * (i + 0.5)) / gates;
      opening(middle, [doorWidthM, doorM[1]], 0, doorColor);
    }
    const bays = Math.max(1, Math.floor(lengthM / bayM));
    for (let floor = gates ? 1 : 0; floor < (windows[side] ?? 0); floor++) {
      const sill = floor * STOREY_M + Math.min(SILL_M, Math.max(0.1, STOREY_M - 0.4 - windowM[1]));
      for (let i = 0; i < bays; i++) {
        const middle = (lengthM * (i + 0.5)) / bays;
        opening(middle, windowM, sill, GLASS);
      }
    }
  }

  if (!ridgeM) {
    const [low, rim] = [heightM - PARAPET_M, shaded(roof, 0.9)];
    b.quad(p(0, 0, low), p(length, 0, low), p(length, depth, low), p(0, depth, low), UP, roof);
    for (const { lengthM, out, at } of Object.values(walls)) b.quad(at(0, low), at(lengthM, low), at(lengthM, heightM), at(0, heightM), minus(out), rim);
    return;
  }

  const eave = shaded(roof, EAVE.shade);
  for (const v of [-EAVE.overM, depth + EAVE.overM]) {
    b.box(f, [0, length], v < 0 ? [v, 0] : [depth, v], [heightM - EAVE.deepM, heightM], eave);
  }
  const spanM = depth / ridges;
  for (let ridge = 0; ridge < ridges; ridge++) {
    const [v0, v1] = [ridge * spanM, (ridge + 1) * spanM];
    const crest = [(v0 + v1 - wellM) / 2, (v0 + v1 + wellM) / 2];
    const top = heightM + ridgeM;
    for (const [foot, head, out] of [[v0, crest[0], minus(f.back)], [v1, crest[1], f.back]] as const) {
      // Along the slope's foot, and the share of the way up it.
      const at = (u: number, t: number, proud = 0) => p(Math.min(length - hipM * t, Math.max(hipM * t, u)), foot + (head - foot) * t, heightM + ridgeM * t + proud);
      b.quad(at(0, 0), at(length, 0), at(length, 1), at(0, 1), UP, roof);
      const strip = (middle: number, widthM: number, from: number, to: number, hex: string) => {
        const [u0, u1] = [middle - widthM / 2, middle + widthM / 2];
        b.quad(at(u0, from, PROUD_M), at(u1, from, PROUD_M), at(u1, to, PROUD_M), at(u0, to, PROUD_M), UP, hex);
      };
      const joints = seamsM ? Math.round(length / seamsM) : 0;
      for (let i = 1; i < joints; i++) strip((length * i) / joints, SEAM_M, 0, 1, shaded(roof, SEAM_SHADE));
      const clear = length - 2 * hipM;
      for (let i = 0; i < rooflights; i++) strip(hipM + (clear * (i + 0.5)) / rooflights, ROOFLIGHT.widthM, ROOFLIGHT.from, ROOFLIGHT.to, shaded(roof, 0.72));
      if (wellM) b.quad(p(0, head, heightM), p(length, head, heightM), p(length, head, top), p(0, head, top), minus(out), eave);
      for (const [u, end] of [[0, minus(f.along)], [length, f.along]] as const) {
        const inner = u ? length - hipM : hipM;
        const corners: [Point, Point, Point] = [p(u, foot, heightM), p(u, head, heightM), p(inner, head, top)];
        b.quad(corners[0], corners[1], corners[2], corners[2], hipM ? [end[0], 1, end[2]] : end, hipM ? roof : color);
      }
    }
    if (wellM) b.quad(p(0, crest[0], heightM), p(length, crest[0], heightM), p(length, crest[1], heightM), p(0, crest[1], heightM), UP, eave);
  }
}
