/** What stands beside Zandvoort's lap and nowhere else, as in a race week. Where each size is from: docs/zandvoort-sources.md. */

import type { Builder, Frame } from "./landmarks";

type Facing = [number, number, number];
type Span = [number, number];

const UP: Facing = [0, 1, 0];
const DOWN: Facing = [0, -1, 0];
const minus = ([x, y, z]: Facing): Facing => [-x, -y, -z];

/** Below its floor, so that no slope of the ground shows a gap. */
const FOOT_M = -3;

const WHITE = "#eceded";
const CANVAS = "#f4f4f2";
const CONCRETE = "#c9bfae";
const CONCRETE_SHADE = "#8d8578";
const SHADE = "#25272b";
const STEEL = "#c3c8cc";
const GLASS = "#4b5761";
const DARK = "#45413f";
const DECKING = "#a7a59f";
const YELLOW = "#ffcf12";
const RED = "#cf2030";
const NAVY = "#17263f";

/** A frame standing at a point of another one. */
const from = (f: Frame, u0: number, v0: number, y0: number): Frame => ({ ...f, at: (u, v, y) => f.at(u0 + u, v0 + v, y0 + y) });

function rail(b: Builder, f: Frame, [u0, u1]: Span, v: number, y: number) {
  const posts = Math.max(1, Math.round((u1 - u0) / 3));
  for (let i = 0; i <= posts; i++) {
    const u = u0 + ((u1 - u0) * i) / posts;
    b.bar(f.at(u, v, y), f.at(u, v, y + 1.1), 0.04, STEEL);
  }
  for (const upM of [0.6, 1.1]) b.bar(f.at(u0, v, y + upM), f.at(u1, v, y + upM), 0.035, STEEL);
}

const FOLDED = {
  /** Its section, front to back: how far back, the height of the top and of the underside. */
  roof: [[0, 18.5, 18.1], [5, 17.9, 15.8], [10, 17.2, 13.5], [14.2, 16.6, 11.7], [23.8, 15, 12], [26.4, 10.7, 10.3]],
  top: "#2f7cc4",
  under: "#1c479f",
  edge: "#3c86cc",
  seatsV: [3, 13.4] as Span,
  seatsY: [3.6, 9.4] as Span,
  rows: 12,
  bays: 8,
  aisleM: 1.3,
  seat: "#e9ebec",
  pattern: "#343a48",
};

/** Zandvoort's one permanent grandstand: seats on a concrete frame under a blue roof folded down behind it. */
export function foldedStand(b: Builder, f: Frame, length: number) {
  const p = f.at;
  const front = minus(f.back);
  const { roof, seatsV, seatsY, rows, bays, aisleM } = FOLDED;
  const bay = length / bays;

  for (let i = 1; i < roof.length; i++) {
    const [[v0, top0, under0], [v1, top1, under1]] = [roof[i - 1], roof[i]];
    b.quad(p(0, v0, top0), p(length, v0, top0), p(length, v1, top1), p(0, v1, top1), i === roof.length - 1 ? f.back : UP, FOLDED.top);
    b.quad(p(0, v0, under0), p(length, v0, under0), p(length, v1, under1), p(0, v1, under1), DOWN, i < 4 ? FOLDED.under : CONCRETE_SHADE);
    for (const [u, side] of [[0, minus(f.along)], [length, f.along]] as const) {
      b.quad(p(u, v0, under0), p(u, v1, under1), p(u, v1, top1), p(u, v0, top0), side, FOLDED.edge);
    }
    if (i > 3) continue;
    for (let k = 0; k <= bays; k++) {
      const u = Math.min(length - 0.15, Math.max(0.15, k * bay));
      b.bar(p(u, v0 + 0.05, under0 - 0.12), p(u, v1, under1 - 0.12), 0.12, FOLDED.edge);
    }
  }
  const [last] = roof.slice(-1);
  b.quad(p(0, last[0], last[2]), p(length, last[0], last[2]), p(length, last[0], last[1]), p(0, last[0], last[1]), f.back, FOLDED.edge);
  // A white board and a red one along its top edges.
  b.box(f, [-0.1, length + 0.1], [-0.15, 0.2], [18.05, 18.65], WHITE, RED);
  for (const u of [0, length]) {
    for (let i = 1; i < 5; i++) {
      const [[v0, y0], [v1, y1]] = [roof[i - 1], roof[i]];
      b.bar(p(u, v0, y0 + 0.12), p(u, v1, y1 + 0.12), 0.14, WHITE);
      b.bar(p(u, v0, y0 + 0.36), p(u, v1, y1 + 0.36), 0.1, RED);
    }
  }

  const [v0, v1] = seatsV;
  const [y0, y1] = seatsY;
  const at = (row: number) => [v0 + ((v1 - v0) * row) / rows, y0 + ((y1 - y0) * row) / rows];
  for (let row = 0; row < rows; row++) {
    const [[va, ya], [vb, yb]] = [at(row), at(row + 1)];
    const step = (from: number, to: number, color: string) => {
      b.quad(p(from, va, ya), p(to, va, ya), p(to, va, yb), p(from, va, yb), front, color);
      b.quad(p(from, va, yb), p(to, va, yb), p(to, vb, yb), p(from, vb, yb), UP, color);
    };
    for (let k = 0; k < bays; k++) {
      const [start, end] = [k * bay + aisleM / 2, (k + 1) * bay - aisleM / 2];
      // An arrow in dark seats to a bay, its point to the pit exit.
      const tip = start + 1 + Math.abs(row + 0.5 - rows / 2) * 0.75;
      const tail = Math.min(end, tip + 2.6);
      step(start, tip, FOLDED.seat);
      step(tip, tail, FOLDED.pattern);
      if (tail < end) step(tail, end, FOLDED.seat);
      step(k * bay - (k ? aisleM / 2 : 0), start, CONCRETE);
    }
    step(length - aisleM / 2, length, CONCRETE);
    for (const [u, side] of [[0, minus(f.along)], [length, f.along]] as const) {
      b.quad(p(u, va, ya - 1), p(u, vb, yb - 1), p(u, vb, yb), p(u, va, yb), side, CONCRETE);
    }
  }
  b.quad(p(0, v0, y0 - 1), p(length, v0, y0 - 1), p(length, v1, y1 - 1), p(0, v1, y1 - 1), DOWN, CONCRETE_SHADE);
  b.box(f, [0, length], [v0 - 0.9, v0 + 0.1], [y0 - 1, y0], CONCRETE);
  rail(b, f, [0, length], v0 - 0.8, y0);
  // Rooms under the seats, behind black cladding, and a walk over them.
  b.box(f, [0.6, length - 0.6], [v0 + 1.6, v1 - 1.5], [FOOT_M, 2.6], SHADE);
  b.box(f, [0, length], [v0 + 1.4, v1 + 1], [2.5, 2.8], CONCRETE);
  b.box(f, [0, length], [v1, v1 + 0.3], [y1 - 1, y1 + 1], "#2c69ae");
  for (let k = 0; k <= bays; k++) {
    const u = k * bay * (1 - 0.9 / length);
    b.box(f, [u, u + 0.9], [v0 - 0.7, v0 + 0.3], [FOOT_M, y0 - 1], CONCRETE);
    b.box(f, [u, u + 0.9], [v1 + 0.3, v1 + 1.3], [FOOT_M, 11.9], CONCRETE);
  }
  const tubes = Math.round(length / 2.2);
  for (let i = 0; i <= tubes; i++) {
    const u = 0.4 + ((length - 0.8) * i) / tubes;
    b.bar(p(u, v1 + 1.6, 0.6), p(u, 23.4, 12), 0.14, STEEL);
  }
}

interface Hall {
  /** To its eaves, and what its ridge along the middle adds. */
  heightM: number;
  ridgeM?: number;
  /** Glazed on the side it is walked by, up to the eaves. */
  glazed?: boolean;
  color?: string;
}

/** A white hall of poles and canvas, put up for the week. */
export function marquee(b: Builder, f: Frame, length: number, depth: number, { heightM, ridgeM = 0, glazed, color = CANVAS }: Hall) {
  const p = f.at;
  const front = minus(f.back);
  const [middle, topM] = [depth / 2, heightM + ridgeM];
  for (const [v0, v1, y0, y1] of [[-0.4, middle, heightM, topM], [middle, depth + 0.4, topM, heightM]]) {
    b.quad(p(-0.3, v0, y0), p(length + 0.3, v0, y0), p(length + 0.3, v1, y1), p(-0.3, v1, y1), UP, CANVAS);
  }
  b.quad(p(0, 0, 0), p(length, 0, 0), p(length, 0, heightM), p(0, 0, heightM), front, glazed ? GLASS : color);
  b.quad(p(0, depth, 0), p(length, depth, 0), p(length, depth, heightM), p(0, depth, heightM), f.back, color);
  for (const [u, side] of [[0, minus(f.along)], [length, f.along]] as const) {
    b.quad(p(u, 0, 0), p(u, middle, 0), p(u, middle, topM), p(u, 0, heightM), side, color);
    b.quad(p(u, middle, 0), p(u, depth, 0), p(u, depth, heightM), p(u, middle, topM), side, color);
  }
  b.box(f, [-0.3, length + 0.3], [-0.45, -0.05], [heightM - 0.35, heightM], CANVAS);
  const bays = Math.max(1, Math.round(length / 5));
  for (let i = 0; i <= bays; i++) {
    const u = (i / bays) * length;
    b.bar(p(u, -0.08, 0), p(u, -0.08, heightM), 0.11, glazed ? CANVAS : STEEL);
    b.bar(p(u, depth + 0.08, 0), p(u, depth + 0.08, heightM), 0.11, STEEL);
  }
}

/** Metres along from the finish line, and back from the garages' doors. The doors are 4.5 m high here, as at every circuit, which puts the terrace a metre above the real one. */
const PITS = {
  old: [14, 180] as Span,
  /** Added at the exit's end in 2021. */
  added: [180, 222] as Span,
  reachM: 1.2,
  doorsM: 4.5,
  bandM: [4.5, 5.15] as Span,
  glassM: [5.15, 7] as Span,
  topM: 7.9,
  deckM: 7.4,
  depthM: 11.3,
  back: { u: [26, 185] as Span, v: 23.3, topM: 3 },
  hall: { u: [31, 168] as Span, v: [1.4, 22.6] as Span, eaveM: 3.2, ridgeM: 2.6 },
};
const TOWER = { u: [0, 12] as Span, v: [-4.7, 3.3] as Span, footM: 6.2, topM: 9.9, leanM: 1.1 };

/** Garages under a glazed floor between two yellow bands, with a hall on the terrace over them, and race control at the entry's end. `teams` are the stretches the pit lane draws the garages of. */
export function terracePits(b: Builder, f: Frame, teams: Span[]) {
  const p = f.at;
  const front = minus(f.back);
  const { old, added, reachM, doorsM, bandM, glassM, topM, deckM, depthM, back, hall } = PITS;

  b.box(f, [old[0], added[1]], [1.9, depthM], [FOOT_M, doorsM], DARK);
  const gaps = [old[0], ...teams.flat(), added[1]];
  for (let i = 0; i < gaps.length; i += 2) {
    const [u0, u1] = [gaps[i], gaps[i + 1]];
    if (u1 - u0 < 0.5) continue;
    b.box(f, [u0, u1], [0, 1.9], [FOOT_M, doorsM], DARK);
    const doors = Math.floor((u1 - u0) / 5.36);
    for (let k = 0; k < doors; k++) {
      const u = u0 + ((u1 - u0) * (k + 0.5)) / doors;
      b.quad(p(u - 2.2, -0.05, 0.05), p(u + 2.2, -0.05, 0.05), p(u + 2.2, -0.05, 3.2), p(u - 2.2, -0.05, 3.2), front, "#8d9298");
      b.quad(p(u - 1.9, -0.1, 1.5), p(u + 1.9, -0.1, 1.5), p(u + 1.9, -0.1, 2.1), p(u - 1.9, -0.1, 2.1), front, GLASS);
    }
  }

  const [u0, u1] = old;
  b.box(f, old, [-reachM + 0.15, depthM], [doorsM, deckM], GLASS, DECKING);
  b.quad(p(u0, -reachM, doorsM), p(u1, -reachM, doorsM), p(u1, 1.9, doorsM), p(u0, 1.9, doorsM), DOWN, SHADE);
  for (const [low, high] of [bandM, [glassM[1], topM]]) b.box(f, old, [-reachM - 0.1, -reachM + 0.2], [low, high], YELLOW);
  for (let u = u0 + 5; u < u1 - 5; u += 9) {
    for (const [y, h] of [[4.65, 0.36], [7.2, 0.5]]) {
      const v = -reachM - 0.16;
      b.quad(p(u, v, y), p(u + 3, v, y), p(u + 2.8, v, y + h), p(u - 0.2, v, y + h), front, RED);
    }
  }
  const panes = Math.round((u1 - u0) / 2.68);
  for (let i = 0; i <= panes; i++) b.bar(p(u0 + ((u1 - u0) * i) / panes, -reachM + 0.08, glassM[0]), p(u0 + ((u1 - u0) * i) / panes, -reachM + 0.08, glassM[1]), i % 2 ? 0.05 : 0.12, SHADE);

  // Behind, a lower terrace over the workshops, and the hall's floor on scaffolding over that.
  b.box(f, back.u, [depthM, back.v], [FOOT_M, back.topM], DARK, DECKING);
  for (let u = back.u[0] + 4; u < back.u[1] - 3; u += 5.36) b.quad(p(u - 1.7, back.v + 0.05, 0), p(u + 1.7, back.v + 0.05, 0), p(u + 1.7, back.v + 0.05, 2.5), p(u - 1.7, back.v + 0.05, 2.5), f.back, "#8d9298");
  b.box(f, hall.u, [depthM, hall.v[1]], [back.topM, deckM], SHADE);
  marquee(b, from(f, hall.u[0], hall.v[0], deckM), hall.u[1] - hall.u[0], hall.v[1] - hall.v[0], { heightM: hall.eaveM, ridgeM: hall.ridgeM, glazed: true });
  marquee(b, from(f, 19.5, 4.2, deckM), 11, 7, { heightM: 2.7, ridgeM: 0.7 });
  b.box(f, [14, 18.5], [7, 11], [deckM, 10.7], "#5c5955");

  // The floor over the added garages, with a terrace all over it.
  b.box(f, added, [-2.4, 15.4], [doorsM, deckM], DARK, DECKING);
  b.quad(p(added[0], -2.4, doorsM), p(added[1], -2.4, doorsM), p(added[1], 1.9, doorsM), p(added[0], 1.9, doorsM), DOWN, SHADE);
  b.box(f, [added[1] - 0.8, added[1]], [-2.4, 15.4], [FOOT_M, doorsM], DARK);
  for (let u = added[0] + 2.7; u < added[1] - 1; u += 5.36) b.quad(p(u - 1.6, -2.45, 5.2), p(u + 1.6, -2.45, 5.2), p(u + 1.6, -2.45, 6.8), p(u - 1.6, -2.45, 6.8), front, GLASS);
  rail(b, f, added, -2.2, deckM);
  rail(b, f, added, 15.2, deckM);
  b.box(f, [172, 184], [5, 11], [deckM, 10.7], DARK);
  for (let i = 0; i < 12; i++) {
    // Tables and sofas, in no order anybody would see.
    const [u, v] = [188 + ((i * 7) % 31), 0.5 + ((i * 5) % 13)];
    b.box(f, [u, u + 1.6], [v, v + 0.8], [deckM, deckM + 0.7], i % 3 ? WHITE : "#57705a");
  }

  raceControl(b, f);
}

/** Black below, with a screen; leaning glass above, under a navy board. */
function raceControl(b: Builder, f: Frame) {
  const { u: [u0, u1], v: [v0, v1], footM, topM, leanM } = TOWER;
  const p = f.at;
  const front = minus(f.back);
  b.box(f, [u0, u1], [v0, v1], [FOOT_M, footM], "#2c2e33");
  b.box(f, [u0, 14], [v1, 11.3], [FOOT_M, 8.9], DARK, DECKING);
  const out = (y: number) => (leanM * (y - footM)) / (topM - footM);
  for (const [low, high, color] of [[footM, 6.8, WHITE], [6.8, 8.3, "#3f7196"], [8.3, topM, NAVY]] as const) {
    const [a, c] = [out(low), out(high)];
    b.quad(p(u0 - a, v0 - a, low), p(u1 + a, v0 - a, low), p(u1 + c, v0 - c, high), p(u0 - c, v0 - c, high), front, color);
    b.quad(p(u0 - a, v0 - a, low), p(u0 - a, v1, low), p(u0 - c, v1, high), p(u0 - c, v0 - c, high), minus(f.along), color);
    b.quad(p(u1 + a, v0 - a, low), p(u1 + a, v1, low), p(u1 + c, v1, high), p(u1 + c, v0 - c, high), f.along, color);
  }
  const wide = leanM;
  b.quad(p(u0 - wide, v0 - wide, topM), p(u1 + wide, v0 - wide, topM), p(u1 + wide, v1, topM), p(u0 - wide, v1, topM), UP, DECKING);
  b.quad(p(u0 - wide, v1, footM), p(u1 + wide, v1, footM), p(u1 + wide, v1, topM), p(u0 - wide, v1, topM), f.back, DARK);
  for (let u = u0 + 2; u < u1; u += 2) b.bar(p(u, v0 - out(6.8) - 0.03, 6.8), p(u, v0 - out(8.3) - 0.03, 8.3), 0.06, NAVY);
  // The series' red mark on the board, and the screen beside the podium.
  const mark = (at: number, wideM: number, low: number, high: number, color: string) => {
    const [a, c] = [v0 - out(low) - 0.06, v0 - out(high) - 0.06];
    b.quad(p(at, a, low), p(at + wideM, a, low), p(at + wideM - 0.5, c, high), p(at - 0.5, c, high), front, color);
  };
  mark(7, 3, 8.75, 9.45, "#e8291c");
  mark(2, 3.2, 9.15, 9.4, WHITE);
  mark(2, 2.4, 8.75, 9, WHITE);
  b.box(f, [2.6, 10.2], [v0 - 0.5, v0], [1.4, 6], SHADE);
  b.quad(p(2.8, v0 - 0.55, 1.6), p(10, v0 - 0.55, 1.6), p(10, v0 - 0.55, 5.8), p(2.8, v0 - 0.55, 5.8), front, "#43306b");
  b.quad(p(2.8, v0 - 0.6, 1.6), p(5, v0 - 0.6, 1.6), p(3.6, v0 - 0.6, 5.8), p(2.8, v0 - 0.6, 5.8), front, "#d9683c");
}

/** A tower of steel tubes on four feet, with aerials at its top. */
export function radioMast(b: Builder, f: Frame, heightM: number, halfM: number, bands?: [string, string]) {
  const topHalfM = halfM * 0.28;
  const corner = (k: number, y: number) => {
    const half = halfM + (topHalfM - halfM) * (y / heightM);
    return f.at(half * [-1, 1, 1, -1][k % 4], half * [-1, -1, 1, 1][k % 4], y);
  };
  const storeys = Math.round(heightM / 4.4);
  for (let k = 0; k < 4; k++) {
    if (!bands) b.bar(corner(k, FOOT_M), corner(k, heightM), 0.13, STEEL);
    for (let i = 0; i < storeys; i++) {
      const [low, high] = [(i * heightM) / storeys, ((i + 1) * heightM) / storeys];
      const color = bands ? bands[Math.floor((i * 7) / storeys) % 2] : STEEL;
      if (bands) b.bar(corner(k, i ? low : FOOT_M), corner(k, high), 0.22, color);
      b.bar(corner(k, high), corner(k + 1, high), bands ? 0.12 : 0.06, color);
      b.bar(corner(i % 2 ? k : k + 1, low), corner(i % 2 ? k + 1 : k, high), bands ? 0.12 : 0.06, color);
    }
  }
  for (let k = 0; !bands && k < 6; k++) {
    const turn = (k * Math.PI) / 3;
    const [u, v] = [Math.cos(turn) * (topHalfM + 0.7), Math.sin(turn) * (topHalfM + 0.7)];
    const y = heightM - (k % 2 ? 2.4 : 5.6);
    b.box(f, [u - 0.2, u + 0.2], [v - 0.2, v + 0.2], [y, y + 2.2], WHITE);
  }
}
