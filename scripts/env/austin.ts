/** What stands beside Austin's lap and nowhere else, as in a race week. Where each size is from: docs/austin-sources.md. */

import type { Builder, Frame } from "./landmarks";

type Point = [number, number, number];
type Facing = [number, number, number];
type Span = [number, number];

const UP: Facing = [0, 1, 0];
const DOWN: Facing = [0, -1, 0];
const minus = ([x, y, z]: Facing): Facing => [-x, -y, -z];

/** Below its floor, so that no slope of the ground shows a gap. */
const FOOT_M = -2;

const WHITE = "#eeefed";
const CREAM = "#e9e4d6";
const GLASS = "#2c353d";
const RAIL = "#a9b6bb";
const CONCRETE = "#bdb8ae";
const SOFFIT = "#b9b6ae";

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Seen from both sides: rails, cloth, sheets of glass. */
function sheet(b: Builder, corners: [Point, Point, Point, Point], toward: Facing, color: string) {
  for (const side of [toward, minus(toward)]) b.quad(...corners, side, color);
}

const PITS = {
  /** Heights of the two balconies' floors, the ceilings under them, and the roof. */
  first: { under: 4.7, floor: 5.3, ceiling: 9.2 },
  second: { under: 9.7, floor: 10.3, ceiling: 13.6 },
  roofM: 15.3,
  /** How far its roof and balconies reach out from the rooms behind them. */
  reachV: 0.9,
  /** Where the garages end, which the pit lane draws under the first of them. */
  wallV: 3.1,
  roomV: 5,
  sections: 6,
  gapM: 5.5,
  /** How far from the pit entry's end the seats stop, before the podium, and where the podium ends. */
  podium: [43, 28],
  depthM: 27.5,
};

/** The pit building: garages in stone piers, two floors of dark glass behind balconies of seats, a white roof edge over all. */
export function balconyPits(b: Builder, f: Frame, length: number, teams: Span[]) {
  const p = f.at;
  const front = minus(f.back);
  const { first, second, roofM, reachV, wallV, roomV, sections, gapM, depthM } = PITS;
  const [seatsTo, podiumTo] = PITS.podium.map((m) => length - m);
  const stone = "#cfc2a6";

  b.box(f, [0, length], [wallV, depthM], [FOOT_M, first.under], stone);
  b.box(f, [0, length], [-0.5, wallV], [FOOT_M, 0.04], CONCRETE);
  // Between the teams' garages: doors to the stairs, and garages nobody has.
  const ends = [0, ...teams.flat(), length];
  for (let i = 0; i < ends.length; i += 2) {
    const [from, to] = [ends[i], ends[i + 1]];
    b.box(f, [from, to], [1.2, wallV], [3.6, first.under], stone);
    const doors = Math.max(1, Math.round((to - from) / 7));
    for (let k = 0; k <= doors; k++) {
      const u = Math.min(to - 0.5, Math.max(from + 0.5, mix(from, to, k / doors)));
      b.box(f, [u - 0.5, u + 0.5], [1.2, wallV], [FOOT_M, 3.6], stone);
      if (k < doors) b.quad(p(u, 2.2, 0), p(mix(from, to, (k + 1) / doors), 2.2, 0), p(mix(from, to, (k + 1) / doors), 2.2, 3.6), p(u, 2.2, 3.6), front, "#8c9298");
    }
  }

  const glass = (from: number, to: number, y0: number, y1: number, v: number, side: Facing) => {
    b.quad(p(from, v, y0), p(to, v, y0), p(to, v, y1), p(from, v, y1), side, GLASS);
    const panes = Math.round((to - from) / 3);
    const proud = side === front ? -0.08 : 0.08;
    for (let i = 0; i <= panes; i++) b.bar(p(mix(from, to, i / panes), v + proud, y0), p(mix(from, to, i / panes), v + proud, y1), 0.05, "#59636b");
  };
  const balcony = (from: number, to: number, { under, floor }: typeof first) => {
    b.box(f, [from, to], [reachV, roomV], [under, floor], WHITE, CONCRETE);
    b.quad(p(from, reachV, under), p(to, reachV, under), p(to, roomV, under), p(from, roomV, under), DOWN, SOFFIT);
    sheet(b, [p(from, reachV + 0.05, floor), p(to, reachV + 0.05, floor), p(to, reachV + 0.05, floor + 1.1), p(from, reachV + 0.05, floor + 1.1)], front, RAIL);
    // Three rows of dark seats, a stair to every dozen metres.
    const blocks = Math.max(1, Math.round((to - from) / 12));
    for (let k = 0; k < blocks; k++) {
      const [u0, u1] = [mix(from, to, k / blocks) + 1, mix(from, to, (k + 1) / blocks) - 1];
      for (let row = 0; row < 3; row++) b.box(f, [u0, u1], [reachV + 0.9 + row, reachV + 1.5 + row], [floor, floor + 0.75 + row * 0.35], "#4d5157");
    }
  };

  b.box(f, [0, length], [roomV, depthM], [first.under, roofM - 0.7], CREAM);
  balcony(0, seatsTo, first);
  const pitch = seatsTo / sections;
  for (let i = 0; i < sections; i++) {
    const [from, to] = [i * pitch + gapM / 2, (i + 1) * pitch - gapM / 2];
    const middle = (from + to) / 2;
    balcony(from, to, second);
    for (const { floor, ceiling } of [first, second]) {
      glass(from + 1.5, middle - 1.2, floor + 0.7, ceiling, roomV - 0.1, front);
      glass(middle + 1.2, to - 1.5, floor + 0.7, ceiling, roomV - 0.1, front);
    }
    // The balcony ends in a white wing, and turquoise glass closes the gap to the next.
    for (const [u, wing] of [[from, from - 2.4], [to, to + 2.4]]) {
      sheet(b, [p(u, reachV, second.under), p(wing, roomV, second.under + 0.5), p(wing, roomV, second.floor + 0.8), p(u, reachV, second.floor)], front, WHITE);
    }
    b.quad(p(to + 1, roomV - 0.1, second.floor), p(to + gapM - 1, roomV - 0.1, second.floor), p(to + gapM - 1, roomV - 0.1, second.floor + 2.4), p(to + 1, roomV - 0.1, second.floor + 2.4), front, "#7fc4d4");
    for (const y of [first.floor, second.floor]) glass(from + 4, to - 4, y + 0.6, y + 2.8, depthM + 0.1, f.back);
    // Its machines stand on the roof in clumps.
    for (const [at, v, wide, deep, high] of [[8, 12, 5, 2.4, 1.9], [15, 15, 3, 5, 1.5], [21, 11, 6, 2.2, 2.2], [31, 17, 4, 2.4, 1.6], [39, 13, 2.4, 4, 1.4]]) {
      b.box(f, [from + at, from + at + wide], [v, v + deep], [roofM, roofM + high], "#9aa09f", "#b4b8b6");
    }
  }

  // Between the podium and race control the balconies are empty, behind white walls.
  for (const { under, floor, ceiling } of [first, second]) {
    b.box(f, [podiumTo, length - 11], [reachV, roomV], [under, floor + 1.1], WHITE, CONCRETE);
    b.quad(p(podiumTo, reachV, under), p(length - 11, reachV, under), p(length - 11, roomV, under), p(podiumTo, roomV, under), DOWN, SOFFIT);
    glass(podiumTo + 1.5, length - 11.5, floor + 1.1, ceiling, roomV - 0.1, front);
  }

  // The roof's edge slopes out over the balconies.
  const [edge, brow] = [reachV + 0.2, roomV + 1];
  b.quad(p(0, edge, second.ceiling), p(length, edge, second.ceiling), p(length, roomV, second.ceiling), p(0, roomV, second.ceiling), DOWN, SOFFIT);
  b.quad(p(0, edge, second.ceiling), p(length, edge, second.ceiling), p(length, edge, second.ceiling + 0.9), p(0, edge, second.ceiling + 0.9), front, WHITE);
  b.quad(p(0, edge, second.ceiling + 0.9), p(length, edge, second.ceiling + 0.9), p(length, brow, roofM + 0.7), p(0, brow, roofM + 0.7), UP, WHITE);
  b.quad(p(0, brow, roofM), p(length, brow, roofM), p(length, brow, roofM + 0.7), p(0, brow, roofM + 0.7), f.back, WHITE);
  b.quad(p(0, brow, roofM), p(length, brow, roofM), p(length, depthM, roofM), p(0, depthM, roofM), UP, "#c4c6c4");
  b.box(f, [0, length], [depthM - 0.5, depthM + 0.4], [roofM - 1.2, roofM + 0.4], WHITE);
  for (const [u, side] of [[0, minus(f.along)], [length, f.along]] as const) {
    b.quad(p(u, edge, second.ceiling), p(u, brow, second.ceiling), p(u, brow, roofM + 0.7), p(u, edge, second.ceiling + 0.9), side, WHITE);
    b.quad(p(u, brow, roofM - 0.8), p(u, depthM, roofM - 0.8), p(u, depthM, roofM + 0.1), p(u, brow, roofM + 0.7), side, WHITE);
  }
  // Race control: a glass corner by the pit entry, a floor over the rest.
  b.box(f, [length - 11, length + 0.2], [0.4, 12], [first.under, 16.4], "#39434b", "#c4c6c4");
  for (const y of [8.4, 12.2, 16]) b.box(f, [length - 11.2, length + 0.4], [0.2, 12.2], [y, y + 0.35], WHITE);
}
