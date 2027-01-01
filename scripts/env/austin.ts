/** What stands beside Austin's lap and nowhere else, as in a race week. Sources: docs/sources.md. */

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
const STEEL = "#c3c8cc";
const BENCH = ["#b3b7bc", "#a3a8ae"];
const SHADE = "#34373d";
const GLASS = "#2c353d";
const RAIL = "#a9b6bb";
const RED = "#c8202f";
const CONCRETE = "#bdb8ae";
const SOFFIT = "#b9b6ae";
/** From above and from under: daylight comes through it, and the tan ground would turn a warmer grey yellow. */
const CLOTH: [string, string] = [WHITE, "#dbe3ee"];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 at the ends of each of `count` spans, 1 in the middle. */
const span = (t: number, count: number) => Math.abs(Math.sin(Math.PI * t * count));

/** Seen from both sides: rails, cloth, sheets of glass. */
function sheet(b: Builder, corners: [Point, Point, Point, Point], toward: Facing, color: string) {
  for (const side of [toward, minus(toward)]) b.quad(...corners, side, color);
}

const TOWER = {
  /** Where the shaft stands behind the pipes. */
  shaft: { u: [1.7, 9.7] as Span, v: [2, 10] as Span },
  deckM: 70,
  flightM: 1.5,
  parapetM: 1.25,
  /** The deck's edge, round at the end that looks over the last corners. */
  deck: [[-0.4, -0.6], [11.8, -0.6], [11.8, 10], [10.6, 13.4], [8.2, 15.4], [5.7, 16], [3.2, 15.4], [0.8, 13.4], [-0.4, 10]],
  pipes: 18,
  /** The pipes from the tip over the deck, down the shaft's back and out level over the stage: how far back, and how high. */
  bend: [[19.5, 74.6], [13, 75.9], [6.5, 76.4], [2, 75.6], [-0.7, 73.4], [-1.7, 70], [-3.2, 47], [-4.6, 26], [-5.8, 21.9], [-8, 19.8], [-11, 19]] as Span[],
  /** Where the outer two end past the stage, and how far out the middle ones reach beyond them. */
  fan: { from: [-7.5, -59], to: [36.6, -55], bowM: 6 },
  /** Pairs of white legs under the pipes, each spread from one foot. */
  legs: [[1, -10], [10.4, -10], [-3.5, -26], [16, -26], [-8, -41], [25, -40]],
  /** The clear roof over the stage. */
  roof: { up: 20.4, outline: [[-9.2, -60.2], [2.6, -61.7], [14.6, -62.6], [26, -58.7], [28.8, -57.1], [24.1, -47.6], [22.2, -41.5], [6.5, -38.4], [-9.6, -42]] },
};

/** The observation tower: a white stair in a lattice, and red pipes that pour off its head and spread over the stage. */
export function observationTower(b: Builder, f: Frame) {
  const p = f.at;
  const { shaft, deckM, flightM, parapetM, deck, pipes, bend, fan, legs, roof } = TOWER;
  const [[u0, u1], [v0, v1]] = [shaft.u, shaft.v];
  const corners = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  const faces = [minus(f.back), f.along, f.back, minus(f.along)];
  const top = deckM - 1.6;

  // The lift goes up the middle.
  b.box(f, [mix(u0, u1, 0.32), mix(u0, u1, 0.68)], [mix(v0, v1, 0.32), mix(v0, v1, 0.68)], [FOOT_M, top], STEEL);
  corners.forEach(([u, v], side) => {
    const [nextU, nextV] = corners[(side + 1) % 4];
    const at = (t: number, y: number) => p(mix(u, nextU, t), mix(v, nextV, t), y);
    b.bar(at(0, FOOT_M), at(0, top), 0.2, WHITE);
    b.bar(at(0.5, FOOT_M), at(0.5, top), 0.13, WHITE);
    // Two stairs wind round each other, so a flight passes every face at each floor.
    for (let y = side * flightM; y + flightM + parapetM < top; y += flightM * 2) {
      sheet(b, [at(0, y), at(1, y + flightM), at(1, y + flightM + parapetM), at(0, y + parapetM)], faces[side], WHITE);
    }
    const bays = Math.round(top / 6);
    for (let bay = 0; bay < bays; bay++) {
      const [y0, y1] = [bay, bay + 1].map((i) => (top * i) / bays);
      b.bar(at(bay % 2, y0), at(1 - (bay % 2), y1), 0.09, WHITE);
    }
  });

  const [cu, cv] = [(u0 + u1) / 2, (v0 + v1) / 2];
  const low = deck.map(([u, v]) => [mix(u, cu, 0.35), mix(v, cv, 0.35)]);
  deck.forEach(([u, v], i) => {
    const j = (i + 1) % deck.length;
    const [un, vn] = deck[j];
    const out = [0, 1, 2].map((k) => f.along[k] * (vn - v) - f.back[k] * (un - u)) as Facing;
    b.quad(p(low[i][0], low[i][1], top), p(low[j][0], low[j][1], top), p(un, vn, deckM - 0.3), p(u, v, deckM - 0.3), [out[0], -Math.hypot(out[0], out[2]), out[2]], SOFFIT);
    b.quad(p(u, v, deckM - 0.3), p(un, vn, deckM - 0.3), p(un, vn, deckM), p(u, v, deckM), out, WHITE);
    sheet(b, [p(u, v, deckM), p(un, vn, deckM), p(un, vn, deckM + 1.2), p(u, v, deckM + 1.2)], out, RAIL);
    b.flat([p(cu, cv, deckM), p(u, v, deckM), p(un, vn, deckM)], UP, CONCRETE);
  });

  for (let i = 0; i < pipes; i++) {
    const t = i / (pipes - 1);
    const u = mix(0, 11.4, t);
    // They draw together a little towards the tip.
    const line = bend.map(([v, y], k) => p(k ? u : mix(1.7, 8.9, t), v, y));
    line.push(p(mix(fan.from[0], fan.to[0], t), mix(fan.from[1], fan.to[1], t) - fan.bowM * Math.sin(Math.PI * t), 19));
    for (let k = 1; k < line.length; k++) b.bar(line[k - 1], line[k], 0.13, RED);
  }
  for (const y of [27, 37, 47, 57, 67]) {
    const v = -1.7 - ((70 - y) / 44) * 2.9;
    b.bar(p(0, v + 0.3, y), p(11.4, v + 0.3, y), 0.14, WHITE);
    for (const u of [u0, u1]) b.bar(p(u, v + 0.3, y), p(u, v0, y), 0.12, WHITE);
  }
  for (const u of [1.5, 5.7, 9.9]) for (const v of [3, 9]) b.bar(p(u, v, deckM), p(u, v, 75.8), 0.12, WHITE);
  for (const [u, v] of legs) {
    for (const [du, dv] of [[-3, -1.6], [3, 1.6]]) b.bar(p(u, v, FOOT_M), p(u + du, v + dv, 18.8), 0.3, WHITE);
  }
  for (const v of [-16, -30]) b.bar(p(mix(0, fan.from[0], (-v - 11) / 48), v, 19.2), p(mix(11.4, fan.to[0], (-v - 11) / 44), v, 19.2), 0.22, WHITE);

  // Black walls and flies round the back of the stage.
  const ring = roof.outline.map(([u, v]) => p(u, v, roof.up));
  for (let i = 1; i + 1 < ring.length; i++) {
    b.flat([ring[0], ring[i], ring[i + 1]], UP, "#d6dde6");
    b.flat([ring[0], ring[i], ring[i + 1]].map(([x, y, z]) => [x, y - 0.15, z] as Point), DOWN, "#aeb6c0");
  }
  for (let i = 4; i < roof.outline.length; i++) {
    const [[ua, va], [ub, vb]] = [roof.outline[i], roof.outline[(i + 1) % roof.outline.length]];
    sheet(b, [p(ua, va, FOOT_M), p(ub, vb, FOOT_M), p(ub, vb, 13), p(ua, va, 13)], f.back, SHADE);
    b.bar(p(ua, va, 0), p(ua, va, roof.up), 0.35, SHADE);
  }
}

const SAILS = {
  bays: 10,
  /** Benches before the road: how far back, how high, how many. The upper ones hang over a walk. */
  low: { v: [-9.4, -2] as Span, y: [1.8, 4.2] as Span, rows: 9 },
  high: { v: [1.2, 17] as Span, y: [6.6, 14.2] as Span, rows: 20 },
  suites: { floorM: 15.4, ceilingM: 18.6, frontV: 13.6, wallV: 16.4 },
  backV: 27,
  /** The cloth: its edge at the masts, how far back it is cut between them, and its height front to back. */
  roof: { lipV: -2.2, cutM: 5.4, tailV: 27.5, y: [[0, 23.4], [0.65, 21.1], [1, 22.7]] as Span[], sagM: 0.9 },
};

/** The main grandstand: benches to the wall, seats over a walk, suites, and a roof of ten sails. */
export function sailStand(b: Builder, f: Frame, length: number) {
  const p = f.at;
  const front = minus(f.back);
  const { bays, low, high, suites, backV, roof } = SAILS;
  const bay = length / bays;

  const rows = ({ v, y, rows: count }: typeof low, isHung: boolean) => {
    for (let row = 0; row < count; row++) {
      const [va, vb] = [row, row + 1].map((i) => mix(...v, i / count));
      const [ya, yb] = [row, row + 1].map((i) => mix(...y, i / count));
      const color = BENCH[row % 2];
      b.quad(p(0, va, ya), p(length, va, ya), p(length, va, yb), p(0, va, yb), front, color);
      b.quad(p(0, va, yb), p(length, va, yb), p(length, vb, yb), p(0, vb, yb), UP, color);
      for (const [u, side] of [[0, minus(f.along)], [length, f.along]] as const) {
        const foot = isHung ? ya - 0.8 : FOOT_M;
        b.quad(p(u, va, foot), p(u, vb, foot), p(u, vb, yb), p(u, va, yb), side, STEEL);
      }
    }
    for (let i = 0; i <= bays * 2; i++) {
      const u = Math.min(length - 0.7, Math.max(0.7, (i * bay) / 2));
      const step = (y[1] - y[0]) / count + 0.06;
      b.quad(p(u - 0.7, v[0], y[0] + step), p(u + 0.7, v[0], y[0] + step), p(u + 0.7, v[1], y[1] + step), p(u - 0.7, v[1], y[1] + step), UP, CONCRETE);
    }
  };
  b.quad(p(0, low.v[0], FOOT_M), p(length, low.v[0], FOOT_M), p(length, low.v[0], low.y[0]), p(0, low.v[0], low.y[0]), front, CONCRETE);
  rows(low, false);
  b.box(f, [0, length], [low.v[1], 8], [low.y[1] - 0.4, low.y[1]], CONCRETE);
  b.quad(p(0, 7.9, low.y[1]), p(length, 7.9, low.y[1]), p(length, 7.9, 9), p(0, 7.9, 9), front, SHADE);

  rows(high, true);
  const [hv, hy] = [high.v, high.y];
  b.quad(p(0, hv[0], hy[0] - 0.8), p(length, hv[0], hy[0] - 0.8), p(length, hv[1], hy[1] - 0.8), p(0, hv[1], hy[1] - 0.8), DOWN, SHADE);
  b.quad(p(0, hv[0], hy[0] - 0.9), p(length, hv[0], hy[0] - 0.9), p(length, hv[0], hy[0] + 0.1), p(0, hv[0], hy[0] + 0.1), front, STEEL);
  sheet(b, [p(0, hv[0], hy[0]), p(length, hv[0], hy[0]), p(length, hv[0], hy[0] + 1.1), p(0, hv[0], hy[0] + 1.1)], front, RAIL);
  for (let i = 0; i <= bays * 2; i++) {
    const u = Math.min(length - 0.4, (i * bay) / 2);
    b.box(f, [u, u + 0.4], [2.4, 2.8], [low.y[1], hy[0]], STEEL);
  }
  // A touch off the rooms behind, or the two walls flicker.
  const redV = hv[1] - 0.05;
  b.quad(p(0, redV, hy[1]), p(length, redV, hy[1]), p(length, redV, suites.floorM), p(0, redV, suites.floorM), front, RED);

  const { floorM, ceilingM, frontV, wallV } = suites;
  b.box(f, [3, length - 3], [frontV, hv[1]], [floorM - 0.5, floorM], WHITE, CONCRETE);
  b.quad(p(3, frontV, floorM - 0.5), p(length - 3, frontV, floorM - 0.5), p(length - 3, hv[1], floorM - 0.5), p(3, hv[1], floorM - 0.5), DOWN, SOFFIT);
  sheet(b, [p(3, frontV, floorM), p(length - 3, frontV, floorM), p(length - 3, frontV, floorM + 1.1), p(3, frontV, floorM + 1.1)], front, RAIL);
  b.quad(p(0, wallV, floorM), p(length, wallV, floorM), p(length, wallV, ceilingM), p(0, wallV, ceilingM), front, GLASS);
  for (let u = 3; u < length; u += 4.6) b.bar(p(u, wallV - 0.1, floorM), p(u, wallV - 0.1, ceilingM), 0.12, CREAM);
  // Over the windows the wall leans out to the sails.
  sheet(b, [p(0, wallV, ceilingM), p(length, wallV, ceilingM), p(length, 12.2, 21), p(0, 12.2, 21)], front, CREAM);

  const heightAt = (t: number) => {
    const next = Math.max(1, roof.y.findIndex(([at]) => at >= t));
    const [[t0, y0], [t1, y1]] = [roof.y[next - 1], roof.y[next]];
    return mix(y0, y1, (t - t0) / (t1 - t0));
  };
  const roofAt = (u: number, t: number): Point => {
    const sag = span(u / length, bays);
    const lip = roof.lipV + roof.cutM * sag ** 0.8;
    return p(u, mix(lip, roof.tailV, t), heightAt(t) - roof.sagM * sag * (1 - t));
  };
  const [n, m] = [bays * 8, 8];
  b.cloth(Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => roofAt((i / n) * length, j / m))), false, CLOTH);
  for (let i = 0; i <= bays; i++) {
    const u = Math.min(length - 0.15, Math.max(0.15, i * bay));
    const [tip, root] = [p(u, roof.lipV, roof.y[0][1] - 0.35), p(u, 15.5, 20.6)];
    b.bar(tip, root, 0.18, WHITE);
    b.bar(p(u, 6.6, 22), p(u, 15.8, 18.4), 0.16, WHITE);
    b.bar(p(u, 6.6, 22), p(u, 6.6, 20.6), 0.1, WHITE);
    b.bar(p(u, 6.6, 20.6), p(u, 15.8, 18.4), 0.1, WHITE);
  }

  // The stairs and rooms behind, closed at both ends by a tall clad wall.
  b.box(f, [0, length], [hv[1], backV], [FOOT_M, 20.4], CREAM, STEEL);
  for (const y of [5, 9.4, 13.8, 17.6]) b.quad(p(4, backV + 0.12, y), p(length - 4, backV + 0.12, y), p(length - 4, backV + 0.12, y + 2.1), p(4, backV + 0.12, y + 2.1), f.back, GLASS);
  for (const [u, side] of [[-0.6, minus(f.along)], [length + 0.6, f.along]] as const) {
    b.box(f, [u - 0.6, u + 0.6], [15.2, backV + 0.8], [FOOT_M, 23], WHITE);
    b.quad(p(u, 4, 8), p(u, 15.2, 13.4), p(u, 15.2, 21.4), p(u, 9, 21.6), side, STEEL);
    b.quad(p(u, 4, 8), p(u, 15.2, 13.4), p(u, 15.2, 21.4), p(u, 9, 21.6), minus(side), STEEL);
  }
  // Red stairs down to the plaza between two white halls.
  for (const [from, to] of [[0, 0.42], [0.87, 1]]) b.box(f, [from * length, to * length], [backV, 38], [FOOT_M, 4], WHITE);
  for (let step = 0; step < 8; step++) b.box(f, [length * 0.44, length * 0.85], [backV + step * 1.3, backV + (step + 1) * 1.3], [FOOT_M, 4 - step * 0.5], "#a8433c");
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

export interface SeatTier {
  /** From the front row to the last, off the stage's middle. */
  radiiM: Span;
  /** The ground under those two, over the sea. */
  groundM: Span;
  /** Compass bearings each block of seats lies between. */
  blocks: Span[];
}

const ROW_M = 0.95;

/** Rows of seats on the slope round a stage. `x` and `z` are its middle. */
export function seatBowl(b: Builder, x: number, z: number, tiers: SeatTier[], color: string, shade: string) {
  for (const { radiiM: [near, far], groundM: [low, high], blocks } of tiers) {
    const rows = Math.round((far - near) / ROW_M);
    for (const [from, to] of blocks) {
      const slices = Math.max(2, Math.round((to - from) / 6));
      const at = (slice: number, r: number, y: number): Point => {
        const turn = (mix(from, to, slice / slices) * Math.PI) / 180;
        return [x + Math.sin(turn) * r, y, z - Math.cos(turn) * r];
      };
      for (let row = 0; row < rows; row++) {
        const r = near + row * ROW_M;
        const y = mix(low, high, row / rows);
        for (let i = 0; i < slices; i++) {
          const turn = (mix(from, to, (i + 0.5) / slices) * Math.PI) / 180;
          const inward: Facing = [-Math.sin(turn), 0, Math.cos(turn)];
          b.quad(at(i, r, y), at(i + 1, r, y), at(i + 1, r, y + 0.55), at(i, r, y + 0.55), inward, shade);
          b.quad(at(i, r, y + 0.55), at(i + 1, r, y + 0.55), at(i + 1, r + 0.5, y + 0.6), at(i, r + 0.5, y + 0.6), UP, color);
          b.quad(at(i, r + 0.5, y - 0.3), at(i + 1, r + 0.5, y - 0.3), at(i + 1, r + 0.5, y + 1), at(i, r + 0.5, y + 1), inward, color);
          b.quad(at(i, r + 0.5, y - 0.3), at(i + 1, r + 0.5, y - 0.3), at(i + 1, r + 0.5, y + 1), at(i, r + 0.5, y + 1), minus(inward), shade);
        }
      }
    }
  }
}
