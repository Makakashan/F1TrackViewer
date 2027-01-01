/** What stands at Spa-Francorchamps and nowhere else. Sources: docs/sources.md. */

import type { Builder, Frame } from "./landmarks";
import { podium as podiumSet } from "./podiums";

type Facing = [number, number, number];
type Span = [number, number];

const UP: Facing = [0, 1, 0];
const DOWN: Facing = [0, -1, 0];
const minus = ([x, y, z]: Facing): Facing => [-x, -y, -z];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Below its floor, so that no slope of the ground shows a gap. */
const FOOT_M = -6;

const CONCRETE = "#b4b2ac";
const CONCRETE_SHADE = "#8d8c88";
const SHEET = "#7b8287";
const SHEET_SHADE = "#5c6267";
const BEAM = "#dcdedd";
const STEEL = "#6e757a";
const SOFFIT = "#43484c";
const GLASS = "#2c3841";
const SEATS = ["#b9bdbf", "#a3a8ab"];
const STAIR = "#8f9294";
const TENT = "#eceeef";
const TENT_SHADE = "#c9cdcf";

export interface BeamStand {
  /** The first row and the last. */
  seatsM: Span;
  /** The roof over the front and at the back. */
  roofM: Span;
  /** White beams over the roof, which hangs under them. */
  beams: number;
  /** Open floors under the seats. */
  floors: number;
}

/** Grey seats on concrete floors, under a sheet roof hung from white beams that reach back to posts of their own. */
export function beamStand(b: Builder, f: Frame, length: number, depth: number, { seatsM, roofM, beams, floors }: BeamStand) {
  const p = f.at;
  const front = minus(f.back);
  const [seatsV, tail]: [Span, number] = [[2.6, depth * 0.86], depth + 4.6];
  const rows = Math.round((seatsV[1] - seatsV[0]) / 1.05);
  const roofAt = (v: number) => mix(...roofM, v / depth);
  const blocks = Math.round(length / 21);

  // The floors under the seats: slabs with a rail, and glass set back behind them.
  const floorM = seatsM[0] / floors;
  for (let i = 0; i < floors; i++) {
    const y = i * floorM;
    b.box(f, [0, length], [0, 5], [i ? y - 0.35 : FOOT_M, y], CONCRETE);
    b.quad(p(0, 4, y), p(length, 4, y), p(length, 4, y + floorM), p(0, 4, y + floorM), front, GLASS);
    b.bar(p(0, 0.1, y + 1.1), p(length, 0.1, y + 1.1), 0.05, STEEL);
  }
  for (let i = 0; i <= beams * 2; i++) {
    const u = mix(0.3, length - 0.3, i / (beams * 2));
    b.bar(p(u, 0.4, FOOT_M), p(u, 0.4, seatsM[0]), 0.22, CONCRETE);
  }

  for (let row = 0; row < rows; row++) {
    const [v0, v1] = [row, row + 1].map((i) => mix(...seatsV, i / rows));
    const [y0, y1] = [row, row + 1].map((i) => mix(...seatsM, i / rows));
    b.quad(p(0, v0, y0), p(length, v0, y0), p(length, v0, y1), p(0, v0, y1), front, SEATS[row % 2]);
    b.quad(p(0, v0, y1), p(length, v0, y1), p(length, v1, y1), p(0, v1, y1), UP, SEATS[row % 2]);
  }
  b.quad(p(0, 0, seatsM[0] - 0.35), p(length, 0, seatsM[0] - 0.35), p(length, 0, seatsM[0] + 1.05), p(0, 0, seatsM[0] + 1.05), front, CONCRETE);
  b.quad(p(0, 0, seatsM[0]), p(length, 0, seatsM[0]), p(length, seatsV[0], seatsM[0]), p(0, seatsV[0], seatsM[0]), UP, CONCRETE_SHADE);
  // Stairs between the blocks, over the edges of the rows, and the dark ways in half-way up.
  const slope = (v: number) => mix(...seatsM, (v - seatsV[0]) / (seatsV[1] - seatsV[0])) + (seatsM[1] - seatsM[0]) / rows + 0.06;
  for (let i = 0; i <= blocks; i++) {
    const u = mix(0.6, length - 0.6, i / blocks);
    b.quad(p(u - 0.6, seatsV[0], slope(seatsV[0])), p(u + 0.6, seatsV[0], slope(seatsV[0])), p(u + 0.6, seatsV[1], slope(seatsV[1])), p(u - 0.6, seatsV[1], slope(seatsV[1])), UP, STAIR);
    if (i === blocks) continue;
    const [w0, w1, v0, v1] = [u + length / blocks / 2 - 1.6, u + length / blocks / 2 + 1.6, mix(...seatsV, 0.4), mix(...seatsV, 0.56)];
    b.quad(p(w0, v0, slope(v0) + 0.05), p(w1, v0, slope(v0) + 0.05), p(w1, v1, slope(v1) + 0.05), p(w0, v1, slope(v1) + 0.05), UP, SOFFIT);
  }

  // The wall behind, a band of openings under the roof, and the ends: a raking beam, open under it to a wall further in.
  const [backV, topM, inM] = [seatsV[1] + 1.8, seatsM[1], 5];
  b.quad(p(0, seatsV[1], topM), p(length, seatsV[1], topM), p(length, backV, topM), p(0, backV, topM), UP, CONCRETE_SHADE);
  b.quad(p(inM, backV, FOOT_M), p(length - inM, backV, FOOT_M), p(length - inM, backV, topM + 1.1), p(inM, backV, topM + 1.1), f.back, CONCRETE);
  b.quad(p(0, backV - 0.1, topM), p(length, backV - 0.1, topM), p(length, backV - 0.1, topM + 1.1), p(0, backV - 0.1, topM + 1.1), front, CONCRETE_SHADE);
  for (const [u, inner, side] of [[0, inM, minus(f.along)], [length, length - inM, f.along]] as const) {
    b.quad(p(u, seatsV[0], seatsM[0] - 1.1), p(u, backV, topM - 1.1), p(u, backV, topM + 0.4), p(u, seatsV[0], seatsM[0] + 0.4), side, CONCRETE);
    b.quad(p(u, seatsV[0], seatsM[0] - 0.4), p(inner, seatsV[0], seatsM[0] - 0.4), p(inner, backV, topM - 0.4), p(u, backV, topM - 0.4), DOWN, SOFFIT);
    b.quad(p(inner, seatsV[0], FOOT_M), p(inner, backV, FOOT_M), p(inner, backV, topM), p(inner, seatsV[0], seatsM[0]), side, CONCRETE_SHADE);
    b.box(f, u ? [inner, length] : [0, inner], [0, backV], [FOOT_M, seatsM[0] - floorM], CONCRETE_SHADE, CONCRETE);
  }

  const thick = 0.35;
  b.quad(p(0, 0, roofAt(0)), p(length, 0, roofAt(0)), p(length, depth, roofAt(depth)), p(0, depth, roofAt(depth)), UP, SHEET);
  b.quad(p(0, 0, roofAt(0) - thick), p(length, 0, roofAt(0) - thick), p(length, depth, roofAt(depth) - thick), p(0, depth, roofAt(depth) - thick), DOWN, SOFFIT);
  b.quad(p(0, 0, roofAt(0) - thick), p(length, 0, roofAt(0) - thick), p(length, 0, roofAt(0)), p(0, 0, roofAt(0)), front, SHEET_SHADE);
  b.quad(p(0, depth, roofAt(depth) - thick), p(length, depth, roofAt(depth) - thick), p(length, depth, roofAt(depth)), p(0, depth, roofAt(depth)), f.back, SHEET_SHADE);
  for (let i = 0; i <= beams; i++) {
    const u = mix(0.25, length - 0.25, i / beams);
    b.box(f, [u - 0.25, u + 0.25], [seatsV[1] + 0.8, seatsV[1] + 1.4], [FOOT_M, roofAt(seatsV[1]) - thick], CONCRETE);
    // Deepest over its column, and lean at the tips.
    const line: [number, number][] = [[0, 0.35], [seatsV[1] + 1, 1.1], [tail, 0.5]];
    for (const side of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        const [[v0, h0], [v1, h1]] = [line[k], line[k + 1]];
        b.quad(p(u + side * 0.25, v0, roofAt(v0)), p(u + side * 0.25, v1, roofAt(v1)), p(u + side * 0.25, v1, roofAt(v1) + h1), p(u + side * 0.25, v0, roofAt(v0) + h0), side > 0 ? f.along : minus(f.along), BEAM);
      }
    }
    for (let k = 0; k < 2; k++) {
      const [[v0, h0], [v1, h1]] = [line[k], line[k + 1]];
      b.quad(p(u - 0.25, v0, roofAt(v0) + h0), p(u + 0.25, v0, roofAt(v0) + h0), p(u + 0.25, v1, roofAt(v1) + h1), p(u - 0.25, v1, roofAt(v1) + h1), UP, BEAM);
    }
    b.quad(p(u - 0.25, 0, roofAt(0)), p(u + 0.25, 0, roofAt(0)), p(u + 0.25, 0, roofAt(0) + 0.35), p(u - 0.25, 0, roofAt(0) + 0.35), front, BEAM);
    b.bar(p(u, tail - 0.3, FOOT_M), p(u, tail - 0.3, roofAt(tail)), 0.14, BEAM);
  }
}

/** Metres from the pit entry's end, and back from the face of the garages. */
const PITS = {
  doorM: 3.9,
  /** Over the doors: the sponsor's band, the sheet of the first floor, and its parapet with the terrace behind. */
  bandM: [4, 5.1] as Span,
  floorM: 8.7,
  parapetM: 9.7,
  eaveM: 12.2,
  ridgeM: 15.4,
  backV: 23,
  officesV: 13.5,
  /** This part stands out over the lane, and the one by the entry has offices on its terrace, no tent. */
  bow: { u: [80, 159] as Span, v: -3 },
  open: [11, 47] as Span,
  tents: [47, 285] as Span,
  cores: [86, 137, 179, 222, 264],
  podium: [101, 114] as Span,
};

/** Garages under a storey of grey sheet, a terrace on it for the guests, and white tents all along the terrace. */
export function tentedPits(b: Builder, f: Frame, length: number, teams: Span[]) {
  const p = f.at;
  const front = minus(f.back);
  const { doorM, bandM, floorM, parapetM, eaveM, ridgeM, backV, officesV, bow, open, tents, cores, podium } = PITS;
  const face = ([u0, u1]: Span, v: number, [y0, y1]: Span, color: string, side = front) => b.quad(p(u0, v, y0), p(u1, v, y0), p(u1, v, y1), p(u0, v, y1), side, color);
  const whole: Span = [open[0], length];

  // The ground floor: shutters where no team is, and the rooms behind the garages.
  b.box(f, whole, [4.5, backV], [FOOT_M, floorM - 0.05], SHEET_SHADE);
  const ends = [0, ...teams.flat(), length];
  for (let i = 0; i < ends.length; i += 2) {
    const gap: Span = [ends[i], ends[i + 1]];
    if (gap[1] - gap[0] < 0.5) continue;
    face(gap, 0.4, [FOOT_M, doorM], "#5b2a2c");
    for (let u = gap[0]; u <= gap[1]; u += 6.38) b.box(f, [u - 0.3, u + 0.3], [0, 0.6], [FOOT_M, doorM], CONCRETE_SHADE);
  }
  b.box(f, [0, length], [0, 4.6], [doorM, bandM[0]], SOFFIT);

  // The first floor by its three fronts: glass over the yellow band, sheet over the glass.
  const fronts: [Span, number][] = [[[open[0], bow.u[0]], 0], [bow.u, bow.v], [[bow.u[1], length], 0]];
  for (const [[u0, u1], v] of fronts) {
    b.box(f, [u0, u1], [v, 4.6], [bandM[0], floorM], SHEET, CONCRETE_SHADE);
    face([u0 + 0.4, u1 - 0.4], v - 0.05, bandM, "#f0a818");
    for (let u = u0 + 3; u + 5 < u1; u += 8) face([u, u + 5], v - 0.09, [bandM[0] + 0.3, bandM[1] - 0.3], "#c1201f");
    face([u0 + 2, u1 - 2], v - 0.06, [bandM[1] + 0.3, bandM[1] + 2], GLASS);
    b.quad(p(u0, v, bandM[0]), p(u1, v, bandM[0]), p(u1, 0.4, bandM[0]), p(u0, 0.4, bandM[0]), DOWN, SOFFIT);
    b.box(f, [u0, u1], [v, v + 0.15], [floorM, parapetM], SHEET);
    b.bar(p(u0, v + 0.1, parapetM + 0.25), p(u1, v + 0.1, parapetM + 0.25), 0.05, BEAM);
  }
  // The terrace goes on behind the fronts' own tops.
  b.quad(p(open[0], 4.6, floorM), p(length, 4.6, floorM), p(length, backV, floorM), p(open[0], backV, floorM), UP, CONCRETE_SHADE);
  podiumSet(b, { ...f, at: (u, v, y) => p(podium[0] + u, bow.v + v, y) }, podium[1] - podium[0], backV, "bay");

  // By the pit entry a deck of dark steel, then a storey of offices on the terrace and a sail behind it.
  b.box(f, [0, open[0]], [1, backV], [FOOT_M, 10.3], "#3c4247", "#4a5056");
  b.box(f, open, [0.6, officesV], [floorM, 14.2], SHEET, CONCRETE_SHADE);
  face([open[0] + 1, open[1] - 1], 0.5, [floorM + 1.2, floorM + 3.8], GLASS);
  const sailV: Span = [officesV + 0.2, backV - 0.5];
  for (let i = 0; i < 5; i++) {
    const [u0, u1, u2] = [0, 0.5, 1].map((t) => mix(open[0] + 6, open[1] - 4, (i + t) / 5));
    for (const [u, w] of [[u0, u1], [u1, u2]]) {
      const [y0, y1] = [u, w].map((at) => (at === u1 ? 12.6 : 11.2));
      b.quad(p(u, sailV[0], y0), p(w, sailV[0], y1), p(w, sailV[1], y1), p(u, sailV[1], y0), UP, "#d9bf9b");
    }
    b.bar(p(u0, sailV[1], floorM), p(u0, sailV[1], 11.2), 0.07, BEAM);
  }

  // The tents: their eaves lean out over the guests, their ridge is behind the middle.
  const cuts: Span[] = [[tents[0], bow.u[0]], bow.u, [bow.u[1], tents[1]]];
  for (const [i, [u0, u1]] of cuts.entries()) {
    const lip = i === 1 ? bow.v - 0.2 : -0.4;
    const ridgeV = mix(lip, backV, 0.55);
    b.quad(p(u0, lip, eaveM), p(u1, lip, eaveM), p(u1, ridgeV, ridgeM), p(u0, ridgeV, ridgeM), UP, TENT);
    b.quad(p(u0, ridgeV, ridgeM), p(u1, ridgeV, ridgeM), p(u1, backV + 0.5, eaveM + 0.4), p(u0, backV + 0.5, eaveM + 0.4), UP, TENT);
    b.quad(p(u0, lip, eaveM - 0.1), p(u1, lip, eaveM - 0.1), p(u1, backV, eaveM + 0.2), p(u0, backV, eaveM + 0.2), DOWN, TENT_SHADE);
    face([u0, u1], lip, [eaveM - 0.45, eaveM], TENT);
    face([u0, u1], lip + 5, [floorM, eaveM - 0.05], GLASS);
    face([u0, u1], backV, [floorM, eaveM + 0.4], TENT_SHADE, f.back);
    for (const [u, side] of [[u0, minus(f.along)], [u1, f.along]] as const) {
      b.quad(p(u, lip + 5, floorM), p(u, backV, floorM), p(u, backV, eaveM + 0.4), p(u, lip + 5, eaveM), side, TENT_SHADE);
      b.quad(p(u, lip, eaveM - 0.45), p(u, backV + 0.5, eaveM), p(u, ridgeV, ridgeM), p(u, lip, eaveM), side, TENT);
    }
    // Posts behind the parapet.
    for (let k = 0, n = Math.round((u1 - u0) / 6.4); k <= n; k++) b.bar(p(mix(u0 + 0.1, u1 - 0.1, k / n), lip + 0.75, floorM), p(mix(u0 + 0.1, u1 - 0.1, k / n), lip + 0.75, eaveM - 0.4), 0.09, BEAM);
  }
  // The stairwells come up through the tents behind.
  for (const u of cores) b.box(f, [u, u + 4], [8.4, backV + 3], [FOOT_M, ridgeM - 0.4], "#4a5056", "#33383d");
  // Doors and glass towards the paddock.
  face([open[0] + 1, length - 1], backV + 0.06, [5.4, 7.4], GLASS, f.back);
}

const RED = "#b4423c";
const RED_STEEL = "#8d3b38";

/** The old main stand: dark seats behind grey boards, and a red roof on raking red poles. */
export function redStand(b: Builder, f: Frame, length: number, depth: number, [firstM, lastM]: Span, eaveM: number) {
  const p = f.at;
  const front = minus(f.back);
  const seatsV: Span = [1.5, depth - 1.5];
  const rows = Math.round((seatsV[1] - seatsV[0]) / 0.95);
  b.quad(p(0, 0, FOOT_M), p(length, 0, FOOT_M), p(length, 0, firstM + 1), p(0, 0, firstM + 1), front, CONCRETE_SHADE);
  for (let row = 0; row < rows; row++) {
    const [v0, v1] = [row, row + 1].map((i) => mix(...seatsV, i / rows));
    const [y0, y1] = [row, row + 1].map((i) => mix(firstM, lastM, i / rows));
    const color = ["#5a5d60", "#4a4d50"][row % 2];
    b.quad(p(0, v0, y0), p(length, v0, y0), p(length, v0, y1), p(0, v0, y1), front, color);
    b.quad(p(0, v0, y1), p(length, v0, y1), p(length, v1, y1), p(0, v1, y1), UP, color);
  }
  b.quad(p(0, 0, firstM), p(length, 0, firstM), p(length, seatsV[0], firstM), p(0, seatsV[0], firstM), UP, CONCRETE_SHADE);
  b.quad(p(0, depth, FOOT_M), p(length, depth, FOOT_M), p(length, depth, eaveM), p(0, depth, eaveM), f.back, RED_STEEL);
  b.quad(p(0, seatsV[1], lastM), p(length, seatsV[1], lastM), p(length, seatsV[1], eaveM), p(0, seatsV[1], eaveM), front, SOFFIT);
  for (const [u, side] of [[0, minus(f.along)], [length, f.along]] as const) b.quad(p(u, 0, FOOT_M), p(u, depth, FOOT_M), p(u, depth, lastM), p(u, seatsV[0], firstM), side, CONCRETE_SHADE);

  // Highest over the walk, and down to a lip in front.
  const line: Span[] = [[-2.2, eaveM + 0.4], [depth * 0.3, eaveM + 2.6], [depth + 0.6, eaveM + 0.9]];
  for (let k = 0; k < 2; k++) {
    const [[v0, y0], [v1, y1]] = [line[k], line[k + 1]];
    b.quad(p(-0.6, v0, y0), p(length + 0.6, v0, y0), p(length + 0.6, v1, y1), p(-0.6, v1, y1), UP, RED);
    b.quad(p(-0.6, v0, y0 - 0.4), p(length + 0.6, v0, y0 - 0.4), p(length + 0.6, v1, y1 - 0.4), p(-0.6, v1, y1 - 0.4), DOWN, "#5e2f2d");
    for (const [u, side] of [[-0.6, minus(f.along)], [length + 0.6, f.along]] as const) b.quad(p(u, v0, y0 - 0.4), p(u, v1, y1 - 0.4), p(u, v1, y1), p(u, v0, y0), side, RED_STEEL);
  }
  b.quad(p(-0.6, line[0][0], line[0][1] - 0.4), p(length + 0.6, line[0][0], line[0][1] - 0.4), p(length + 0.6, ...line[0]), p(-0.6, ...line[0]), front, RED_STEEL);
  for (let i = 0, n = Math.round(length / 9); i <= n; i++) {
    const u = mix(0.4, length - 0.4, i / n);
    b.bar(p(u, 3.4, firstM), p(u, 1.2, eaveM + 1.4), 0.17, RED_STEEL);
    b.bar(p(u, 1.2, eaveM + 1.2), p(u, depth * 0.55, eaveM + 0.4), 0.1, RED_STEEL);
  }
}

/** A white pitched roof on posts over a scaffold stand, open before it. Its ridge runs along the front. */
export function openTent(b: Builder, f: Frame, length: number, depth: number, eaveM: number, ridgeM: number) {
  const p = f.at;
  const [lip, tail, middle, peak] = [-1, depth + 0.5, depth / 2, eaveM + ridgeM];
  for (const [v0, y0, v1, y1] of [[lip, eaveM, middle, peak], [middle, peak, tail, eaveM]]) {
    b.quad(p(-0.5, v0, y0), p(length + 0.5, v0, y0), p(length + 0.5, v1, y1), p(-0.5, v1, y1), UP, TENT);
    b.quad(p(-0.5, v0, y0 - 0.2), p(length + 0.5, v0, y0 - 0.2), p(length + 0.5, v1, y1 - 0.2), p(-0.5, v1, y1 - 0.2), DOWN, TENT_SHADE);
    for (const [u, side] of [[-0.5, minus(f.along)], [length + 0.5, f.along]] as const) b.quad(p(u, v0, y0 - 0.5), p(u, v1, y1 - 0.5), p(u, v1, y1), p(u, v0, y0), side, TENT);
  }
  for (const [v, side] of [[lip, minus(f.back)], [tail, f.back]] as const) b.quad(p(-0.5, v, eaveM - 0.5), p(length + 0.5, v, eaveM - 0.5), p(length + 0.5, v, eaveM), p(-0.5, v, eaveM), side, TENT);
  b.quad(p(0, depth + 0.3, 0), p(length, depth + 0.3, 0), p(length, depth + 0.3, eaveM - 0.4), p(0, depth + 0.3, eaveM - 0.4), f.back, TENT_SHADE);
  for (let i = 0, n = Math.round(length / 5); i <= n; i++) {
    for (const v of [-0.6, depth + 0.4]) b.bar(p((i / n) * length, v, FOOT_M), p((i / n) * length, v, eaveM - 0.2), 0.13, BEAM);
  }
}

/** Two towers of black cloth on scaffolding with a bow of sheet between their feet, by the top of the climb. */
export function stageTowers(b: Builder, f: Frame, length: number, depth: number) {
  const p = f.at;
  const [footM, neckM, topM, wide] = [6.4, 8.6, 17, 7];
  const cloth = "#1b1d20";
  for (const from of [0, length - wide]) {
    const [u0, u1, n0, n1] = [from, from + wide, from + 1, from + wide - 1];
    b.box(f, [u0, u1], [0, depth], [FOOT_M, footM], cloth);
    for (const [v, w, side] of [[0, 0.8, minus(f.back)], [depth, depth - 0.8, f.back]] as const) b.quad(p(u0, v, footM), p(u1, v, footM), p(n1, w, neckM), p(n0, w, neckM), side, cloth);
    for (const [u, n, side] of [[u0, n0, minus(f.along)], [u1, n1, f.along]] as const) b.quad(p(u, 0, footM), p(u, depth, footM), p(n, depth - 0.8, neckM), p(n, 0.8, neckM), side, cloth);
    b.box(f, [n0, n1], [0.8, depth - 0.8], [neckM, topM], "#24272b");
    for (const u of [n0, n1]) for (const v of [0.8, depth - 0.8]) b.bar(p(u, v, neckM), p(u, v, topM + 1), 0.08, STEEL);
    for (const [v, side] of [[-0.05, minus(f.back)], [depth + 0.05, f.back]] as const) {
      const ring = Array.from({ length: 13 }, (_, i) => p(from + wide / 2 + 1.5 * Math.cos((i / 6) * Math.PI), v, 4.2 + 2 * Math.sin((i / 6) * Math.PI)));
      for (let i = 1; i + 1 < ring.length - 1; i++) b.quad(ring[0], ring[i], ring[i + 1], ring[i + 1], side, "#e9eaeb");
      b.quad(p(from + 1, v, 0.9), p(from + wide - 1, v, 0.9), p(from + wide - 1, v, 1.4), p(from + 1, v, 1.4), side, "#e9eaeb");
    }
  }
  const [a, c] = [wide, length - wide];
  const bow = Array.from({ length: 9 }, (_, i) => [mix(a, c, i / 8), 1 + 4 * Math.sin((i / 8) * Math.PI)] as const);
  for (let i = 0; i < 8; i++) {
    const [[u0, y0], [u1, y1]] = [bow[i], bow[i + 1]];
    b.quad(p(u0, 0.5, y0), p(u1, 0.5, y1), p(u1, depth - 0.5, y1), p(u0, depth - 0.5, y0), UP, "#8f969a");
    b.quad(p(u0, 0.5, y0 - 0.1), p(u1, 0.5, y1 - 0.1), p(u1, depth - 0.5, y1 - 0.1), p(u0, depth - 0.5, y0 - 0.1), DOWN, SHEET_SHADE);
  }
}

const TILE = "#a4583d";
const PLASTER = "#e9e7e1";
const TIMBER = "#4a2f29";

export interface TimberedHouse {
  eaveM: number;
  /** Over the eaves. */
  ridgeM: number;
  terraceM: number;
}

/** A half-timbered house on a storey of stone under a tiled gable roof; its terraces run on past the far gable under two peaked cloths. */
export function timberedHouse(b: Builder, f: Frame, length: number, depth: number, { eaveM, ridgeM, terraceM }: TimberedHouse) {
  const p = f.at;
  const [stoneM, over, peak, middle] = [eaveM * 0.48, 0.5, eaveM + ridgeM, depth / 2];
  const drop = (over / middle) * ridgeM;
  b.box(f, [0, length], [0, depth], [FOOT_M, stoneM], "#77756f");
  b.box(f, [0, length], [0, depth], [stoneM, eaveM], PLASTER);
  for (const [v0, y0, v1, y1] of [[-over, eaveM - drop, middle, peak], [middle, peak, depth + over, eaveM - drop]]) {
    b.quad(p(-over, v0, y0), p(length + over, v0, y0), p(length + over, v1, y1), p(-over, v1, y1), UP, TILE);
    b.quad(p(-over, v0, y0 - 0.15), p(length + over, v0, y0 - 0.15), p(length + over, v1, y1 - 0.15), p(-over, v1, y1 - 0.15), DOWN, TIMBER);
    for (const [u, side] of [[-over, minus(f.along)], [length + over, f.along]] as const) b.quad(p(u, v0, y0 - 0.25), p(u, v1, y1 - 0.25), p(u, v1, y1), p(u, v0, y0), side, PLASTER);
  }

  // The long walls: a rail over the stone and one under the eaves, and tall windows between dark frames.
  const wall = (v: number, side: Facing, y: Span, u: Span, color: string) => b.quad(p(u[0], v, y[0]), p(u[1], v, y[0]), p(u[1], v, y[1]), p(u[0], v, y[1]), side, color);
  for (const [v, side, out] of [[0, minus(f.back), -1], [depth, f.back, 1]] as const) {
    for (const y of [stoneM + 0.1, eaveM - 0.9]) wall(v + out * 0.04, side, [y, y + 0.16], [0, length], TIMBER);
    for (let i = 0; i < 5; i++) {
      const u = ((i + 0.5) / 5) * length;
      wall(v + out * 0.05, side, [stoneM + 0.5, eaveM - 0.6], [u - 0.75, u + 0.75], TIMBER);
      wall(v + out * 0.08, side, [stoneM + 0.7, eaveM - 0.85], [u - 0.58, u + 0.58], GLASS);
      wall(v + out * 0.05, side, [0.9, stoneM - 0.5], [u - 0.7, u + 0.7], GLASS);
    }
  }
  // The gables: posts and rails over the plaster, two windows and one under the ridge.
  for (const [u, side, out] of [[0, minus(f.along), -1], [length, f.along, 1]] as const) {
    const gable = (v: Span, y: Span, color: string, off = 0.05) => b.quad(p(u + out * off, v[0], y[0]), p(u + out * off, v[1], y[0]), p(u + out * off, v[1], y[1]), p(u + out * off, v[0], y[1]), side, color);
    b.quad(p(u, 0, eaveM), p(u, depth, eaveM), p(u, middle, peak), p(u, middle, peak), side, PLASTER);
    for (const y of [stoneM + 0.1, eaveM - 0.1, eaveM + ridgeM * 0.48]) {
      const inset = Math.max(0, (y - eaveM) / ridgeM) * middle + 0.1;
      gable([inset, depth - inset], [y, y + 0.16], TIMBER);
    }
    for (const t of [0.02, 0.36, 0.64, 0.98]) {
      const v = t * depth;
      gable([v - 0.08, v + 0.08], [stoneM, eaveM + (1 - Math.abs(v - middle) / middle) * ridgeM - 0.2], TIMBER);
    }
    for (const t of [0.24, 0.76]) {
      gable([t * depth - 0.6, t * depth + 0.6], [stoneM + 0.5, eaveM - 0.7], TIMBER, 0.07);
      gable([t * depth - 0.45, t * depth + 0.45], [stoneM + 0.65, eaveM - 0.85], GLASS, 0.09);
    }
    gable([middle - 0.45, middle + 0.45], [eaveM + ridgeM * 0.5, eaveM + ridgeM * 0.78], GLASS, 0.07);
  }
  b.box(f, [length * 0.7, length * 0.7 + 1], [middle - 0.5, middle + 0.5], [peak - 0.5, peak + 0.9], "#6b5a52");

  // The cloths: one over the lower terrace in front, one over the upper one behind it.
  b.box(f, [length + 0.1, length + terraceM], [depth, depth * 2], [FOOT_M, stoneM + 0.6], "#77756f", "#55595b");
  for (const [u0, u1, v0, v1, floor] of [[length + 0.6, length + terraceM, 0.5, depth - 0.5, 0], [length + 0.6, length + terraceM, depth + 0.4, depth * 2 - 0.4, stoneM + 0.6]]) {
    const corners = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]] as const;
    const top = p((u0 + u1) / 2, (v0 + v1) / 2, floor + 4.1);
    corners.forEach(([u, v], i) => {
      const [w, x] = corners[(i + 1) % 4];
      b.flat([p(u, v, floor + 2.5), p(w, x, floor + 2.5), top], UP, i % 2 ? "#b9a58d" : "#cbb79d");
      b.flat([p(u, v, floor + 2.45), p(w, x, floor + 2.45), top], DOWN, "#8f7f6c");
      b.bar(p(u, v, floor), p(u, v, floor + 2.6), 0.06, TIMBER);
    });
  }
}

/** The tower at the end of the old pits: a dark neck, a cabin glazed all round that widens upwards, and a brown sheet roof with a deck sunk in it. */
export function raceTower(b: Builder, f: Frame, radius: number, heightM: number) {
  const sides = 16;
  const p = (k: number, r: number, y: number) => f.at(Math.cos((k / sides) * Math.PI * 2) * r, Math.sin((k / sides) * Math.PI * 2) * r, y);
  const [cabinM, roofM, deckM] = [heightM - 8, heightM - 2.6, heightM - 0.9];
  const rings: [r: number, y: number, color: string][] = [
    [radius * 0.55, FOOT_M, "#3d4246"],
    [radius * 0.55, cabinM, "#7a5b49"],
    [radius * 0.8, cabinM, "#7a5b49"],
    [radius * 0.84, cabinM + 1.5, GLASS],
    [radius * 0.95, roofM, "#8b6a58"],
    [radius * 1.02, roofM, "#8b6a58"],
    [radius * 0.72, heightM, "#5f4a3f"],
    [radius * 0.72, deckM, "#6b6e70"],
    [0, deckM, ""],
  ];
  for (let k = 0; k < sides; k++) {
    const [mid, centre] = [p(k + 0.5, 1, 0), p(k, 0, 0)];
    const out: Facing = [mid[0] - centre[0], 0, mid[2] - centre[2]];
    for (let i = 0; i + 1 < rings.length; i++) {
      const [[r0, y0, color], [r1, y1]] = [rings[i], rings[i + 1]];
      // Out of a wall, up off a roof or a deck, down off the cabin's floor.
      const [rise, run] = [y1 - y0, r1 - r0];
      const toward: Facing = [out[0] * rise, -run, out[2] * rise];
      b.quad(p(k, r0, y0), p(k + 1, r0, y0), p(k + 1, r1, y1), p(k, r1, y1), toward, color);
    }
    if (k % 2 === 0) b.bar(p(k, radius * 0.85, cabinM + 1.5), p(k, radius * 0.96, roofM), 0.09, "#c9c4bb");
  }
}
