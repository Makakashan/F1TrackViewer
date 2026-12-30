/** What stands beside Jeddah's lap and nowhere else. Where each size is from: docs/jeddah-sources.md. */

import type { Builder, Frame } from "./landmarks";

type Point = [number, number, number];
type Facing = [number, number, number];
type Span = [number, number];

const UP: Facing = [0, 1, 0];
const DOWN: Facing = [0, -1, 0];
const minus = ([x, y, z]: Facing): Facing => [-x, -y, -z];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Below its floor, so that no slope of the ground shows a gap. */
const FOOT_M = -2;

const WHITE = "#eceae5";
/** Pure white gives light after dark (`keepLights`). */
const LIGHT = "#ffffff";
/** White by day, dark over the lamps. */
const OVER_LAMPS = "#fffffa";
const SOFFIT = "#3a3b40";
const GLASS = "#39434c";
const MULLION = "#8d9296";
const RAIL = "#a9b6bb";
const PAVING = "#d8ccb4";
const TIMBER = "#b9a184";
const TIMBER_DARK = "#a48c70";
const STEEL = "#4d5055";
const GREENS = ["#74834f", "#869463", "#5e6d42"];
const CONCRETE = "#bdb8ae";

/** Seen from both sides: rails, cloth, sheets of glass. */
function sheet(b: Builder, corners: [Point, Point, Point, Point], toward: Facing, color: string) {
  for (const side of [toward, minus(toward)]) b.quad(...corners, side, color);
}

export interface RoofGarden {
  /** Tops of its floors over the ground, the roof's last. */
  floorsM: number[];
  /** How far its slabs reach over the front, and over the back. */
  reachM: Span;
  /** Rooms that stand up over the roof along its back, clad in stone: from and to along the front, and their depth. */
  cabins?: { at: Span[]; deepM: number; tallM: number; /** How far a yard of machines goes on before them. */ yardM?: number };
  /** Frames over the roof with a chequer of leaves on them. */
  pergolas?: { at: Span[]; v: Span };
  /** Screens that lean back at the roof's edge. */
  screens?: Span[];
  /** Cloth along the lowest slab's edge. */
  banner?: string;
  /** Stretches of the ground floor the pit lane draws the garages of. */
  teams?: Span[];
  /** Where the top floor is left out and the balconies have no rail: the podium's bay. */
  stage?: Span;
}

const GARDEN = { slabM: 0.7, wallV: 2.6, paneM: 3.4, doorM: 3.6, pergolaM: 3, squareM: 2.5 };

/** Glass floors behind deep white slabs, and a terrace for a roof with cabins and leafy frames on it. */
export function roofGarden(b: Builder, f: Frame, length: number, depth: number, spec: RoofGarden) {
  const p = f.at;
  const front = minus(f.back);
  const { floorsM, reachM: [reach, reachBack], cabins, pergolas, screens, banner, teams = [], stage } = spec;
  const { slabM, wallV, paneM, doorM, pergolaM, squareM } = GARDEN;
  const roofM = floorsM[floorsM.length - 1];

  const glazed = (from: number, to: number, v: number, y0: number, y1: number, side: Facing) => {
    b.quad(p(from, v, y0), p(to, v, y0), p(to, v, y1), p(from, v, y1), side, GLASS);
    const panes = Math.max(1, Math.round((to - from) / paneM));
    const proud = v + (side === front ? -0.08 : 0.08);
    for (let i = 0; i <= panes; i++) b.bar(p(mix(from, to, i / panes), proud, y0), p(mix(from, to, i / panes), proud, y1), 0.06, MULLION);
  };

  const halves: Span[] = stage ? [[0, stage[0]], [stage[1], length]] : [[0, length]];
  const storey = (floor: number, [u0, u1]: Span) => {
    const top = floorsM[floor];
    const under = top - slabM;
    const from = floor ? floorsM[floor - 1] : FOOT_M;
    if (floor) glazed(u0, u1, wallV, from, under, front);
    else {
      b.quad(p(0, wallV, from), p(length, wallV, from), p(length, wallV, under), p(0, wallV, under), front, teams.length ? SOFFIT : GLASS);
      // Where no team is, dark doors between posts.
      const ends = [0, ...teams.flat(), length];
      for (let i = 0; teams.length && i < ends.length; i += 2) {
        const doors = Math.max(1, Math.round((ends[i + 1] - ends[i]) / 5));
        for (let k = 0; k <= doors; k++) {
          const u = Math.min(ends[i + 1] - 0.4, Math.max(ends[i] + 0.4, mix(ends[i], ends[i + 1], k / doors)));
          b.box(f, [u - 0.4, u + 0.4], [0.4, wallV], [FOOT_M, under], WHITE);
        }
        b.box(f, [ends[i], ends[i + 1]], [0.4, wallV], [doorM, under], WHITE);
        b.quad(p(ends[i], 1.6, 0), p(ends[i + 1], 1.6, 0), p(ends[i + 1], 1.6, doorM), p(ends[i], 1.6, doorM), front, GLASS);
      }
    }
    glazed(u0, u1, depth - 1, Math.max(0, from), under, f.back);
    for (const [u, side] of [[u0, minus(f.along)], [u1, f.along]] as const) {
      b.quad(p(u, wallV, from), p(u, depth - 1, from), p(u, depth - 1, under), p(u, wallV, under), side, floor ? GLASS : WHITE);
    }
    // The slab's edge stands up as a parapet, with glass above it.
    const [v0, v1] = [-reach, depth + reachBack];
    b.quad(p(u0, v0, top), p(u1, v0, top), p(u1, v1, top), p(u0, v1, top), UP, PAVING);
    b.quad(p(u0, v0, under), p(u1, v0, under), p(u1, v1, under), p(u0, v1, under), DOWN, SOFFIT);
    b.quad(p(u0, v0, under), p(u1, v0, under), p(u1, v0, top + 0.25), p(u0, v0, top + 0.25), front, WHITE);
    b.quad(p(u0, v1, under), p(u1, v1, under), p(u1, v1, top + 0.25), p(u0, v1, top + 0.25), f.back, WHITE);
    for (const [u, side] of [[u0, minus(f.along)], [u1, f.along]] as const) b.quad(p(u, v0, under), p(u, v1, under), p(u, v1, top + 0.25), p(u, v0, top + 0.25), side, WHITE);
    // A line of light along the foot of each edge.
    for (const [v, side] of [[v0 - 0.03, front], [v1 + 0.03, f.back]] as const) b.quad(p(u0, v, under), p(u1, v, under), p(u1, v, under + 0.14), p(u0, v, under + 0.14), side, LIGHT);
    for (const [r0, r1] of u1 - u0 < length ? [[u0, u1]] : halves) sheet(b, [p(r0, v0 + 0.1, top + 0.25), p(r1, v0 + 0.1, top + 0.25), p(r1, v0 + 0.1, top + 1.15), p(r0, v0 + 0.1, top + 1.15)], front, RAIL);
  };
  floorsM.forEach((_, floor) => {
    for (const span of floor === floorsM.length - 1 ? halves : [[0, length] as Span]) storey(floor, span);
  });
  if (banner) {
    const [y0, y1] = [floorsM[0] - 0.55, floorsM[0] + 1];
    for (const [u0, u1] of halves) b.quad(p(u0 + 1, -reach - 0.08, y0), p(u1 - 1, -reach - 0.08, y0), p(u1 - 1, -reach - 0.08, y1), p(u0 + 1, -reach - 0.08, y1), front, banner);
  }

  if (cabins) {
    const { at, deepM, tallM, yardM = 0 } = cabins;
    for (const [from, to] of at) {
      const v0 = depth - deepM;
      const back = depth + reachBack + 0.4;
      b.box(f, [from, to], [v0, back], [roofM, roofM + tallM], TIMBER, PAVING);
      // Its boards run on down the back of the building.
      b.box(f, [from, to], [depth - 0.9, back], [floorsM[0], roofM], TIMBER);
      for (let y = floorsM[0] + 0.8; y < roofM + tallM; y += 1.6) b.quad(p(from, back + 0.04, y), p(to, back + 0.04, y), p(to, back + 0.04, y + 0.5), p(from, back + 0.04, y + 0.5), f.back, TIMBER_DARK);
      if (!yardM) continue;
      const [y0, y1] = [v0 - yardM, roofM + tallM * 0.55];
      for (const [a, c] of [[from, from + 0.2], [to - 0.2, to]]) b.box(f, [a, c], [y0, v0], [roofM, y1], TIMBER_DARK);
      b.box(f, [from, to], [y0, y0 + 0.2], [roofM, y1], TIMBER_DARK);
      for (let k = 0; k < 3; k++) {
        const u = mix(from, to, (k + 0.25) / 3);
        b.box(f, [u, u + (to - from) * 0.2], [y0 + 0.9, v0 - 0.8], [roofM, roofM + 1.5 + (k % 2) * 0.4], "#8b9092", "#aeb3b3");
      }
    }
  }

  for (const [from, to] of pergolas?.at ?? []) {
    const [v0, v1] = pergolas!.v;
    const y = roofM + pergolaM;
    const [columns, rows] = [Math.max(1, Math.round((to - from) / squareM)), Math.max(1, Math.round((v1 - v0) / squareM))];
    for (let i = 0; i < columns; i++) {
      for (let k = 0; k < rows; k++) {
        const corners = [[i, k], [i + 1, k], [i + 1, k + 1], [i, k + 1]].map(([s, t]) => p(mix(from, to, s / columns), mix(v0, v1, t / rows), y)) as [Point, Point, Point, Point];
        // Half the squares are thick with leaves, the rest thin.
        sheet(b, corners, UP, GREENS[(i + k) % 2 ? 0 : 1 + ((i * 5 + k * 3) % 2)]);
      }
    }
    for (const v of [v0, v1]) b.bar(p(from, v, y), p(to, v, y), 0.12, STEEL);
    const posts = Math.max(1, Math.round((to - from) / 6));
    for (let i = 0; i <= posts; i++) {
      const u = mix(from, to, i / posts);
      b.bar(p(u, v0, y), p(u, v1, y), 0.12, STEEL);
      for (const v of [v0, v1]) b.bar(p(u, v, roofM), p(u, v, y), 0.12, STEEL);
    }
  }

  for (const [from, to] of screens ?? []) {
    const [low, high] = [[-reach + 0.8, roofM + 1.2], [-reach + 2.2, roofM + 6.4]];
    sheet(b, [p(from, low[0], low[1]), p(to, low[0], low[1]), p(to, high[0], high[1]), p(from, high[0], high[1])], front, "#2a2c33");
    for (const u of [from + 1, to - 1]) b.bar(p(u, low[0] + 2.6, roofM), p(u, high[0], high[1] - 0.6), 0.14, STEEL);
  }
}

const GROVE = { trunkM: 0.9, ribs: 8, crownFrom: 0.52, meshM: 3, barM: 0.13, beamM: 1.1 };

/** A flat roof of woven timber with leaves in it, on trunks that open into it like funnels. `rows` are how deep the pairs stand. */
export function latticeGrove(b: Builder, f: Frame, length: number, depth: number, height: number, rows: number[]) {
  const p = f.at;
  const { trunkM, ribs, crownFrom, meshM, barM, beamM } = GROVE;
  const trees = rows.flatMap((v) => [0.24, 0.76].map((t) => [length * t, v]));
  const reach = Math.min(length * 0.23, 6);
  const isMouth = (u: number, v: number) => trees.some(([a, c]) => Math.hypot(u - a, v - c) < reach * 0.45);

  // Three sets of bars at 60 degrees, as in the pictures.
  const [columns, lines] = [Math.round(length / meshM), Math.round(depth / meshM)];
  const at = (i: number, k: number) => p((i / columns) * length, (k / lines) * depth, height);
  for (let k = 0; k <= lines; k++) b.bar(at(0, k), at(columns, k), barM, TIMBER);
  for (let i = 0; i < columns; i++) {
    for (let k = 0; k < lines; k++) {
      const [u, v] = [((i + 0.5) / columns) * length, ((k + 0.5) / lines) * depth];
      const middle = p(u, v, height);
      b.bar(at(i, k), middle, barM, TIMBER);
      b.bar(middle, at(i + 1, k + 1), barM, TIMBER);
      b.bar(at(i + 1, k), middle, barM, TIMBER_DARK);
      b.bar(middle, at(i, k + 1), barM, TIMBER_DARK);
      if (isMouth(u, v) || (i * 7 + k * 11) % 5 > 1) continue;
      const leaf = [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)].map(([x, y, z]) => [x, y + 0.2, z]) as [Point, Point, Point, Point];
      sheet(b, leaf, UP, GREENS[(i + k * 2) % 3]);
    }
  }
  for (const v of [0, depth]) b.box(f, [0, length], [v - 0.15, v + 0.15], [height - beamM / 2, height + beamM / 2], TIMBER);
  for (const u of [0, length]) b.box(f, [u - 0.15, u + 0.15], [0, depth], [height - beamM / 2, height + beamM / 2], TIMBER);

  for (const [u, v] of trees) {
    for (let rib = 0; rib < ribs; rib++) {
      const [c, s] = [Math.cos((rib / ribs) * 2 * Math.PI), Math.sin((rib / ribs) * 2 * Math.PI)];
      const line = ([[trunkM, FOOT_M], [trunkM * 0.8, height * crownFrom], [trunkM * 2, height * 0.8], [reach, height]] as Span[]).map(([r, y]) => p(u + c * r, v + s * r, y));
      for (let i = 1; i < line.length; i++) b.bar(line[i - 1], line[i], 0.17, "#ddd3c2");
    }
    b.box(f, [u - 0.5, u + 0.5], [v - 0.5, v + 0.5], [FOOT_M, height * 0.4], GREENS[2]);
  }
}

/** Strokes of the letters on the roof, in a box one wide and one high, its foot at zero. */
const LETTERS: Record<string, [number, number, number, number][]> = {
  S: [[1, 1, 0, 1], [0, 1, 0, 0.5], [0, 0.5, 1, 0.5], [1, 0.5, 1, 0], [1, 0, 0, 0]],
  A: [[0, 0, 0.35, 1], [0.35, 1, 1, 1], [1, 1, 1, 0], [0.2, 0.42, 1, 0.42]],
  U: [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 1, 1]],
  D: [[0, 0, 0, 1], [0, 1, 0.75, 1], [0.75, 1, 1, 0.7], [1, 0.7, 1, 0.3], [1, 0.3, 0.75, 0], [0.75, 0, 0, 0]],
  I: [[0.5, 0, 0.5, 1]],
  R: [[0, 0, 0, 1], [0, 1, 1, 1], [1, 1, 1, 0.5], [1, 0.5, 0, 0.5], [0.45, 0.5, 1, 0]],
  B: [[0, 0, 0, 1], [0, 1, 0.9, 1], [0.9, 1, 0.9, 0.5], [0, 0.5, 1, 0.5], [1, 0.5, 1, 0], [1, 0, 0, 0]],
};

export interface LetteredStand {
  /** How far back the roof starts, and where along the front it starts further forward. */
  roofV: number;
  forward?: { at: Span; roofV: number };
  /** Letters on the roof, read from the front with their feet to it: each with its middle along the front. */
  letters: [string, number][];
}

const LIT = {
  wallM: 2.6, backM: 11.2, rows: 17, seats: ["#7d8087", "#6b6e75"],
  /** Heights of the roof's front edge and of its back. */
  roof: [15.4, 13.4] as Span,
  truss: 1.5, frameM: 10, blockM: 12, boardM: 1.7,
  lampM: 1.6, letter: { v: [2.4, 10.6] as Span, wide: 5.4, thick: 0.78 },
};

/** One long rake of seats under a white roof with a name on it, dark boards along its edge and lamps on that. */
export function letteredStand(b: Builder, f: Frame, length: number, depth: number, { roofV, forward, letters }: LetteredStand) {
  const p = f.at;
  const front = minus(f.back);
  const { wallM, backM, rows, seats, roof, truss, frameM, blockM, boardM, lampM, letter } = LIT;
  const seatsTo = depth - 2.5;

  b.quad(p(0, 0, FOOT_M), p(length, 0, FOOT_M), p(length, 0, wallM + 0.9), p(0, 0, wallM + 0.9), front, CONCRETE);
  b.box(f, [0, length], [0, 0.3], [wallM, wallM + 0.9], CONCRETE);
  for (let row = 0; row < rows; row++) {
    const [v0, v1] = [row, row + 1].map((i) => mix(1.6, seatsTo, i / rows));
    const [y0, y1] = [row, row + 1].map((i) => mix(wallM, backM, i / rows));
    const color = seats[row % 2];
    b.quad(p(0, v0, y0), p(length, v0, y0), p(length, v0, y1), p(0, v0, y1), front, color);
    b.quad(p(0, v0, y1), p(length, v0, y1), p(length, v1, y1), p(0, v1, y1), UP, color);
    for (const [u, side] of [[0, minus(f.along)], [length, f.along]] as const) b.quad(p(u, v0, FOOT_M), p(u, v1, FOOT_M), p(u, v1, y1), p(u, v0, y1), side, CONCRETE);
  }
  const blocks = Math.round(length / blockM);
  for (let i = 0; i <= blocks; i++) {
    const u = Math.min(length - 0.7, Math.max(0.7, (i / blocks) * length));
    const step = (backM - wallM) / rows + 0.06;
    b.quad(p(u - 0.6, 1.6, wallM + step), p(u + 0.6, 1.6, wallM + step), p(u + 0.6, seatsTo, backM + step), p(u - 0.6, seatsTo, backM + step), UP, CONCRETE);
  }
  b.box(f, [0, length], [seatsTo, depth - 0.1], [FOOT_M, backM + 0.4], "#8f9297", CONCRETE);
  b.quad(p(0, depth - 0.2, backM), p(length, depth - 0.2, backM), p(length, depth - 0.2, roof[1]), p(0, depth - 0.2, roof[1]), front, "#2f3036");
  b.quad(p(0, depth, FOOT_M), p(length, depth, FOOT_M), p(length, depth, roof[1]), p(0, depth, roof[1]), f.back, "#a3a5a8");

  const roofAt = (v: number) => mix(roof[0], roof[1], (v - roofV) / (depth - roofV));
  const cover = (from: number, to: number, v0: number) => {
    const [y0, y1] = [roofAt(v0), roofAt(depth + 0.6)];
    const corners = (drop: number) => [p(from, v0, y0 - drop), p(to, v0, y0 - drop), p(to, depth + 0.6, y1 - drop), p(from, depth + 0.6, y1 - drop)] as [Point, Point, Point, Point];
    b.quad(...corners(0), UP, OVER_LAMPS);
    b.quad(...corners(0.4), DOWN, "#4a4c55");
    b.quad(p(from, depth + 0.6, y1 - 0.4), p(to, depth + 0.6, y1 - 0.4), p(to, depth + 0.6, y1), p(from, depth + 0.6, y1), f.back, WHITE);
    for (const [u, side] of [[from, minus(f.along)], [to, f.along]] as const) b.quad(p(u, v0, y0 - 0.4), p(u, depth + 0.6, y1 - 0.4), p(u, depth + 0.6, y1), p(u, v0, y0), side, WHITE);
    b.box(f, [from, to], [v0 - 0.15, v0], [y0 - boardM, y0 + 0.1], "#26272d");
    const frames = Math.max(1, Math.round((to - from) / frameM));
    for (let i = 0; i <= frames; i++) {
      const u = Math.min(to - 0.3, Math.max(from + 0.3, mix(from, to, i / frames)));
      b.bar(p(u, depth, FOOT_M), p(u, depth, y1 - 0.4), 0.2, WHITE);
      b.bar(p(u, v0 + 0.4, y0 - 0.5), p(u, depth, y1 - truss - 0.6), 0.13, STEEL);
      b.bar(p(u, depth, backM), p(u, mix(v0, depth, 0.45), roofAt(mix(v0, depth, 0.45)) - 0.5), 0.13, STEEL);
      // The lamps over the straight stand on the roof's edge, two to a frame.
      for (const at of [u, u + frameM / 2]) {
        if (at > to) continue;
        b.bar(p(at, v0 + 0.4, y0 - 0.3), p(at, v0 - 0.2, y0 + lampM), 0.07, STEEL);
        b.quad(p(at - 0.6, v0 - 0.4, y0 + lampM - 0.2), p(at + 0.6, v0 - 0.4, y0 + lampM - 0.2), p(at + 0.6, v0 - 0.1, y0 + lampM + 0.35), p(at - 0.6, v0 - 0.1, y0 + lampM + 0.35), front, LIGHT);
        b.quad(p(at - 0.6, v0 - 0.4, y0 + lampM - 0.2), p(at + 0.6, v0 - 0.4, y0 + lampM - 0.2), p(at + 0.6, v0 - 0.1, y0 + lampM + 0.35), p(at - 0.6, v0 - 0.1, y0 + lampM + 0.35), f.back, STEEL);
      }
    }
  };
  const [f0, f1] = forward?.at ?? [length, length];
  cover(0, f0, roofV);
  if (forward) {
    cover(f0, f1, forward.roofV);
    cover(f1, length, roofV);
  }

  // Whoever reads it looks from the road, whose right hand is the stand's near end.
  const { v: [foot, head], wide, thick } = letter;
  for (const [sign, middle] of letters) {
    const on = (x: number, y: number) => ({ u: middle - (x - 0.5) * wide, v: roofV + mix(foot, head, y) });
    for (const [x0, y0, x1, y1] of LETTERS[sign]) {
      const [a, c] = [on(x0, y0), on(x1, y1)];
      const run = Math.hypot(c.u - a.u, c.v - a.v);
      const [du, dv] = [((c.u - a.u) / run) * thick, ((c.v - a.v) / run) * thick];
      const corner = (q: { u: number; v: number }, along: number, across: number) => {
        const v = q.v + dv * along + du * across;
        return p(q.u + du * along - dv * across, v, roofAt(v) + 0.12);
      };
      b.quad(corner(a, -1, -1), corner(c, 1, -1), corner(c, 1, 1), corner(a, -1, 1), UP, LIGHT);
    }
  }
}

export interface DeckBridge {
  /** Along its middle, in the scene. */
  line: { x: number; z: number }[];
  widthM: number;
  /** Height of the walk over the sea, at each point of the line. */
  topsM: number[];
  /** Over the walk: a closed white tube, an open steel truss, or a road between parapets. */
  style: "tube" | "truss" | "road";
  color?: string;
  /** How high a truss stands over the walk at each point, where it is a big one. */
  crownsM?: number[];
  /** Points of the line it stands on legs under, and the ground there. */
  legs: { at: number; groundM: number }[];
}

/** A walk or a road carried over the lap on legs, whichever way it bends. */
export function deckBridge(b: Builder, { line, widthM, topsM, style, legs, color, crownsM }: DeckBridge) {
  const half = widthM / 2;
  const across = line.map((_, i) => {
    const [a, c] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
    const run = Math.hypot(c.x - a.x, c.z - a.z);
    return { x: -(c.z - a.z) / run, z: (c.x - a.x) / run };
  });
  const at = (i: number, side: number, y: number): Point => [line[i].x + across[i].x * side * half, topsM[i] + y, line[i].z + across[i].z * side * half];
  const thick = style === "road" ? 1.3 : 0.6;
  const skin = color ?? { tube: "#f1f1ee", truss: "#a9adb0", road: CONCRETE }[style];
  const deck = style === "road" ? "#8a8f94" : CONCRETE;
  const tallM = { tube: 3.4, truss: 3.2, road: 1.1 }[style];
  const crown = (i: number) => crownsM?.[i] ?? tallM;
  const [chord, web] = crownsM ? [0.7, 0.4] : [0.16, 0.12];
  for (let i = 0; i + 1 < line.length; i++) {
    b.quad(at(i, -1, 0), at(i + 1, -1, 0), at(i + 1, 1, 0), at(i, 1, 0), UP, deck);
    b.quad(at(i, -1, -thick), at(i + 1, -1, -thick), at(i + 1, 1, -thick), at(i, 1, -thick), DOWN, "#6f7276");
    for (const side of [-1, 1]) {
      const out: Facing = [across[i].x * side, 0, across[i].z * side];
      b.quad(at(i, side, -thick), at(i + 1, side, -thick), at(i + 1, side, 0), at(i, side, 0), out, skin);
      if (style === "road") sheet(b, [at(i, side, 0), at(i + 1, side, 0), at(i + 1, side, tallM), at(i, side, tallM)], out, skin);
      if (style === "tube") {
        b.quad(at(i, side, 0), at(i + 1, side, 0), at(i + 1, side, 0.9), at(i, side, 0.9), out, skin);
        b.quad(at(i, side, 0.9), at(i + 1, side, 0.9), at(i + 1, side, tallM - 0.4), at(i, side, tallM - 0.4), out, GLASS);
        b.quad(at(i, side, tallM - 0.4), at(i + 1, side, tallM - 0.4), at(i + 1, side, tallM), at(i, side, tallM), out, skin);
      }
      if (style === "truss") {
        const [near, far] = [crown(i), crown(i + 1)];
        b.bar(at(i, side, 0.1), at(i + 1, side, 0.1), chord, skin);
        b.bar(at(i, side, near), at(i + 1, side, far), chord, skin);
        b.bar(at(i, side, 0), at(i, side, near), web, skin);
        b.bar(at(i, side, i % 2 ? near : 0), at(i + 1, side, i % 2 ? 0 : far), web, skin);
      }
    }
    if (style === "tube") b.quad(at(i, -1, tallM), at(i + 1, -1, tallM), at(i + 1, 1, tallM), at(i, 1, tallM), UP, skin);
    if (style === "truss") {
      b.bar(at(i, -1, crown(i)), at(i, 1, crown(i)), web, skin);
      b.bar(at(i, i % 2 ? -1 : 1, crown(i)), at(i + 1, i % 2 ? 1 : -1, crown(i + 1)), web, skin);
    }
  }
  for (const { at: i, groundM } of legs) {
    const foot = groundM - topsM[i] + FOOT_M;
    for (const side of style === "road" ? [0] : [-0.8, 0.8]) b.bar(at(i, side, foot), at(i, side, -thick), crownsM ? 1.6 : style === "road" ? 0.9 : 0.32, crownsM ? CONCRETE : skin);
  }
}

/** Screens round a mast, three or four of them, over the crowd. */
export function screenTower(b: Builder, f: Frame, sides: number, radiusM: number, heightM: number) {
  const p = f.at;
  const ring = (r: number, y: number) => Array.from({ length: sides }, (_, i) => {
    const turn = ((i + 0.5) / sides) * 2 * Math.PI;
    return p(Math.sin(turn) * r, Math.cos(turn) * r, y);
  });
  const tall = radiusM * 0.95;
  const [low, high] = [ring(radiusM, heightM - tall), ring(radiusM, heightM)];
  const middle = p(0, 0, 0);
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    const out: Facing = [(low[i][0] + low[j][0]) / 2 - middle[0], 0, (low[i][2] + low[j][2]) / 2 - middle[2]];
    b.quad(low[i], low[j], high[j], high[i], out, "#20222a");
    b.quad(low[i], low[j], high[j], high[i], minus(out), STEEL);
    for (const edge of [low, high]) b.bar(edge[i], edge[j], 0.3, WHITE);
    b.bar(low[i], high[i], 0.3, WHITE);
    b.bar(p(0, 0, FOOT_M), low[i], 0.22, STEEL);
  }
}

/** A pole with a lamp to each side of its arm, both turned down to the road. It faces against `f.back`. */
export function twinLamp(b: Builder, f: Frame, height: number) {
  const front = minus(f.back);
  b.bar(f.at(0, 0, FOOT_M), f.at(0, 0, height), 0.09, "#9ca1a5");
  b.bar(f.at(-1.5, 0, height - 0.1), f.at(1.5, 0, height - 0.1), 0.05, "#9ca1a5");
  for (const u of [-1.5, 1.5]) {
    const face = [f.at(u - 0.45, -0.35, height - 0.45), f.at(u + 0.45, -0.35, height - 0.45), f.at(u + 0.45, 0, height + 0.05), f.at(u - 0.45, 0, height + 0.05)] as const;
    b.quad(...face, front, LIGHT);
    b.quad(...face, f.back, "#7b8085");
  }
}

/** A flagpole: thirds of it, each thinner than the one below. */
export function pole(b: Builder, f: Frame, height: number, radiusM: number, color = "#e6e7e5") {
  for (let i = 0; i < 3; i++) b.bar(f.at(0, 0, i ? (height * i) / 3 : FOOT_M), f.at(0, 0, (height * (i + 1)) / 3), radiusM * (1 - i * 0.28), color);
}
