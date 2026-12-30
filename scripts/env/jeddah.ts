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
const SOFFIT = "#3a3b40";
const GLASS = "#39434c";
const MULLION = "#8d9296";
const RAIL = "#a9b6bb";
const PAVING = "#d8ccb4";
const TIMBER = "#b9a184";
const TIMBER_DARK = "#a48c70";
const STEEL = "#4d5055";
const GREENS = ["#74834f", "#869463", "#5e6d42"];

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
