/** What stands at Spa-Francorchamps and nowhere else. Where each size is from: docs/spa-sources.md. */

import type { Builder, Frame } from "./landmarks";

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
