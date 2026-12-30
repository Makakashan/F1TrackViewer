/** What stands at the Red Bull Ring and nowhere else. Where each size is from: docs/spielberg-sources.md. */

import type { Builder, Frame } from "./landmarks";

type Point = [number, number, number];
type Facing = [number, number, number];
type Span = [number, number];

const UP: Facing = [0, 1, 0];
const DOWN: Facing = [0, -1, 0];
const minus = ([x, y, z]: Facing): Facing => [-x, -y, -z];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Below its floor, so that no slope of the ground shows a gap. */
const FOOT_M = -4;

const SILVER = "#c3c8cc";
const SILVER_SHADE = "#8f969b";
const PANEL = "#39424e";
const CONCRETE = "#b3b3ae";
const SOFFIT = "#33373c";
const GLASS = "#2f3b45";
const MULLION = "#77818a";
const SEATS = { blue: ["#35508f", "#2d457d"], white: ["#c6cbd1", "#b1b8c0"] };
const STAIR = "#a7abad";

export interface PleatedStand {
  /** The first row and the last. */
  seatsM: [number, number];
  /** The roof's level part, over the front. */
  eaveM: number;
  /** Where along it the silver box on its roof begins and ends. */
  wing?: [number, number];
}

const STAND = {
  bayM: 10.6,
  blockM: 13.2,
  /** Behind the last row. */
  roomsM: 4,
  /** The roof is level over this much of its depth, and climbs from there in pleats. */
  knee: 0.45,
  climbM: 1.9,
  pleatM: 0.9,
  lipV: -0.4,
};

const WING = {
  /** Its lower edge along the front and its upper one, which leans out over the road. */
  footV: 3.6,
  footM: 13.9,
  brow: { v: 0.2, y: 22.8 },
  ridge: { v: 21, y: 25.3 },
  tail: { v: 28.4, y: 20.6 },
  back: { v: 26.6, y: 3 },
  /** The end by the first corner comes to a point, this far out of its upper and its lower corner. */
  noseM: { over: 4, under: 14, y: 17.6 },
};

/** Seats under a roof of steel pleats on concrete blades, open to the road. */
export function pleatedStand(b: Builder, f: Frame, length: number, depth: number, { seatsM, eaveM: eave, wing }: PleatedStand) {
  const p = f.at;
  const front = minus(f.back);
  const { bayM, blockM, roomsM, knee, climbM, pleatM, lipV: lip } = STAND;
  const [seatsV, kneeV, tail, ridge]: [Span, number, number, number] = [[0.6, depth - roomsM], depth * knee, depth, eave + climbM];
  const rows = Math.round((seatsV[1] - seatsV[0]) / 1.05);

  b.quad(p(0, 0, FOOT_M), p(length, 0, FOOT_M), p(length, 0, seatsM[0] + 1), p(0, 0, seatsM[0] + 1), front, SILVER_SHADE);
  const blocks = Math.round(length / blockM);
  const step = (seatsM[1] - seatsM[0]) / rows;
  for (let block = 0; block < blocks; block++) {
    const [u0, u1] = [block / blocks, (block + 1) / blocks].map((t) => t * length);
    const seats = block % 4 === 3 ? SEATS.white : SEATS.blue;
    for (let row = 0; row < rows; row++) {
      const [v0, v1] = [row, row + 1].map((i) => mix(...seatsV, i / rows));
      const [y0, y1] = [row, row + 1].map((i) => mix(...seatsM, i / rows));
      b.quad(p(u0, v0, y0), p(u1, v0, y0), p(u1, v0, y1), p(u0, v0, y1), front, seats[row % 2]);
      b.quad(p(u0, v0, y1), p(u1, v0, y1), p(u1, v1, y1), p(u0, v1, y1), UP, seats[row % 2]);
    }
    if (block) b.quad(p(u0 - 0.6, seatsV[0], seatsM[0] + step + 0.06), p(u0 + 0.6, seatsV[0], seatsM[0] + step + 0.06), p(u0 + 0.6, seatsV[1], seatsM[1] + step + 0.06), p(u0 - 0.6, seatsV[1], seatsM[1] + step + 0.06), UP, STAIR);
  }
  // Rooms behind the last row, and the wall that looks at the wood.
  b.quad(p(0, seatsV[1], seatsM[1]), p(length, seatsV[1], seatsM[1]), p(length, seatsV[1], eave + 1), p(0, seatsV[1], eave + 1), front, SOFFIT);
  b.quad(p(0, tail, FOOT_M), p(length, tail, FOOT_M), p(length, tail, ridge), p(0, tail, ridge), f.back, SILVER);
  b.quad(p(1, tail + 0.12, eave - 3), p(length - 1, tail + 0.12, eave - 3), p(length - 1, tail + 0.12, eave - 0.6), p(1, tail + 0.12, eave - 0.6), f.back, GLASS);
  for (const [u, side] of [[0, minus(f.along)], [length, f.along]] as const) {
    b.quad(p(u, 0, FOOT_M), p(u, seatsV[1], FOOT_M), p(u, seatsV[1], seatsM[1]), p(u, 0, seatsM[0] + 1), side, CONCRETE);
    b.quad(p(u, seatsV[1], FOOT_M), p(u, tail, FOOT_M), p(u, tail, ridge), p(u, seatsV[1], eave + 1), side, CONCRETE);
    b.quad(p(u, lip, eave - 0.5), p(u, kneeV, eave - 0.5), p(u, kneeV, eave), p(u, lip, eave), side, SILVER);
  }

  b.quad(p(0, lip, eave - 0.6), p(length, lip, eave - 0.6), p(length, lip, eave + 0.1), p(0, lip, eave + 0.1), front, SILVER);
  b.quad(p(0, lip, eave - 0.6), p(length, lip, eave - 0.6), p(length, kneeV, eave - 0.6), p(0, kneeV, eave - 0.6), DOWN, SOFFIT);
  b.quad(p(0, kneeV, eave - 0.6), p(length, kneeV, eave - 0.6), p(length, tail, ridge - 0.6), p(0, tail, ridge - 0.6), DOWN, SOFFIT);
  const bays = Math.round(length / bayM);
  for (let bay = 0; bay < bays; bay++) {
    const [u0, u1] = [bay / bays, (bay + 1) / bays].map((t) => t * length);
    // Concrete blades that lean out from behind the last row.
    b.bar(p(u0 + 0.4, seatsV[1] - 0.6, seatsM[1] - 0.6), p(u0 + 0.4, seatsV[1] - 7, eave - 0.7), 0.4, CONCRETE);
    if (wing && u1 > wing[0] + 4 && u0 < wing[1] - 4) continue;
    b.quad(p(u0, lip, eave + 0.1), p(u1, lip, eave + 0.1), p(u1, kneeV, eave), p(u0, kneeV, eave), UP, SILVER_SHADE);
    const climb = (u: number, v: number) => mix(eave, u === u0 ? ridge : ridge + pleatM, (v - kneeV) / (tail - kneeV));
    b.quad(p(u0, kneeV, eave), p(u1, kneeV, eave), p(u1, tail, climb(u1, tail)), p(u0, tail, climb(u0, tail)), UP, SILVER_SHADE);
    b.quad(p(u1, kneeV, eave), p(u1, tail, ridge), p(u1, tail, ridge + pleatM), p(u1, kneeV, eave), f.along, SOFFIT);
    b.quad(p(u0, tail, ridge), p(u1, tail, ridge), p(u1, tail, ridge + pleatM), p(u0, tail, ridge), f.back, SILVER);
    // Solar panels, a field on the level and two on the climb.
    const [a0, a1] = [u0 + 0.8, u1 - 0.6];
    b.quad(p(a0, 1, eave + 0.25), p(a1, 1, eave + 0.25), p(a1, kneeV - 1.4, eave + 0.2), p(a0, kneeV - 1.4, eave + 0.2), UP, PANEL);
    for (const [v0, v1] of [[kneeV + 0.6, mix(kneeV, tail, 0.48)], [mix(kneeV, tail, 0.54), tail - 0.7]]) {
      const at = (u: number, v: number) => mix(climb(u0, v), climb(u1, v), (u - u0) / (u1 - u0)) + 0.18;
      b.quad(p(a0, v0, at(a0, v0)), p(a1, v0, at(a1, v0)), p(a1, v1, at(a1, v1)), p(a0, v1, at(a0, v1)), UP, PANEL);
    }
  }
  if (wing) wingBox(b, f, wing);
}

function wingBox(b: Builder, f: Frame, [from, to]: Span) {
  const p = f.at;
  const front = minus(f.back);
  const { footV, footM, brow, ridge, tail, back, noseM } = WING;
  /** How far back its front leans at a height. */
  const lean = (y: number) => mix(footV, brow.v, (y - footM) / (brow.y - footM));
  const on = (u: number, y: number, proud = 0): Point => p(u, lean(y) - proud, y);
  const [top, nose, foot] = [from + noseM.over, from, from + noseM.under];

  b.quad(on(foot, footM), on(to - 2, footM), on(to, brow.y), on(top, brow.y), front, SILVER);
  b.quad(on(foot, footM), on(foot, footM), on(top, brow.y), on(nose, noseM.y), front, SILVER);
  // The window runs out to a point under the letters, and round the far end.
  const pane: Span[] = [[to - 1.9, footM + 0.9], [to - 0.5, brow.y - 2.2], [mix(from, to, 0.52), brow.y - 2.6], [mix(from, to, 0.24), footM + 4.6], [mix(from, to, 0.4), footM + 0.9]];
  for (const [i, j, k] of [[0, 1, 2], [0, 2, 3], [0, 3, 4]]) b.quad(on(...pane[i], 0.12), on(...pane[j], 0.12), on(...pane[k], 0.12), on(...pane[k], 0.12), front, GLASS);
  for (let i = 0; i <= 9; i++) {
    const u = mix(pane[4][0], pane[0][0] - 0.6, i / 9);
    b.bar(on(u, footM + 0.9, 0.2), on(u + 1.6, brow.y - 2.5, 0.2), 0.08, MULLION);
  }

  b.quad(p(top, brow.v, brow.y), p(to, brow.v, brow.y), p(to, ridge.v, ridge.y), p(top, ridge.v, ridge.y), UP, SILVER_SHADE);
  b.quad(p(top, ridge.v, ridge.y), p(to, ridge.v, ridge.y), p(to, tail.v, tail.y), p(top, tail.v, tail.y), UP, SILVER_SHADE);
  for (const [v0, v1] of [[2.4, 7.4], [8.6, 13.6], [14.8, 19.8]]) {
    const at = (v: number) => mix(brow.y, ridge.y, (v - brow.v) / (ridge.v - brow.v)) + 0.18;
    b.quad(p(top + 3, v0, at(v0)), p(to - 3, v0, at(v0)), p(to - 3, v1, at(v1)), p(top + 3, v1, at(v1)), UP, PANEL);
  }
  b.quad(p(top, tail.v, tail.y), p(to, tail.v, tail.y), p(to - 4, back.v, back.y), p(foot, back.v, back.y), f.back, GLASS);
  for (let i = 0; i <= 14; i++) b.bar(p(mix(foot, to - 4, i / 14), back.v + 0.1, back.y), p(mix(top, to, i / 14), tail.v + 0.1, tail.y), 0.12, MULLION);
  // A silver band along the top of the glass, and the low rooms at its foot.
  b.quad(p(top, tail.v + 0.15, tail.y), p(to, tail.v + 0.15, tail.y), p(to - 0.6, tail.v - 0.1, tail.y - 3), p(top + 1.6, tail.v - 0.1, tail.y - 3), f.back, SILVER);
  b.box(f, [mix(from, to, 0.2), mix(from, to, 0.78)], [back.v - 3, 36], [FOOT_M, 3.6], SILVER, SILVER_SHADE);

  // The end by the first corner, folded along the nose; the far one is plain.
  const edge = (v: number, y: number) => p(top, v, y);
  b.quad(on(nose, noseM.y), on(top, brow.y), edge(ridge.v, ridge.y), p(nose, ridge.v, noseM.y), minus(f.along), SILVER);
  b.quad(p(nose, ridge.v, noseM.y), edge(ridge.v, ridge.y), edge(tail.v, tail.y), p(foot, back.v, footM), minus(f.along), SILVER);
  b.quad(on(nose, noseM.y), p(nose, ridge.v, noseM.y), p(foot, back.v, footM), on(foot, footM), DOWN, SILVER_SHADE);
  b.quad(on(to - 2, footM), on(to, brow.y), p(to, ridge.v, ridge.y), p(to - 2, ridge.v, footM), f.along, GLASS);
  b.quad(p(to - 2, ridge.v, footM), p(to, ridge.v, ridge.y), p(to, tail.v, tail.y), p(to - 4, back.v, back.y), f.along, SILVER);
  b.quad(p(foot, ridge.v - 4, footM), p(foot, back.v, footM), p(foot, back.v, back.y), p(foot, ridge.v - 4, back.y), minus(f.along), SILVER);
  b.quad(on(foot, footM), on(to - 2, footM), p(to - 2, back.v, footM), p(foot, back.v, footM), DOWN, SOFFIT);

  letters(b, (s, y) => on(mix(from, to, 0.235) - s, footM + 4.9 + y, 0.16), front);
}

/** Metres from the pit entry's end, and back from the edge of the roof. */
const PITS = {
  garagesV: 1.3,
  backV: 23.6,
  doorM: 4.1,
  /** Each floor's parapet leans out: its foot, its head, and how far back each of them is. */
  first: { y: [4.3, 5.9] as Span, v: [1.2, 0.1] as Span },
  second: { y: [8.9, 11.4] as Span, v: [1.1, -0.4] as Span },
  terraceM: 10.3,
  /** Race control at one end, the garages under the terrace, and those under the long tent. */
  porch: [0, 17] as Span,
  tower: { u: [17, 67] as Span, topM: [14.1, 11.8] as Span, browV: [-3, 4] as Span, footV: 4.5, backV: 15.4 },
  main: [67, 212] as Span,
  annex: { u: [212, 291] as Span, floorM: 5, hallV: 2.4, eaveM: 9.6, ridgeM: 1.3 },
  tents: [[133, 155], [169, 191]] as Span[],
  cores: [[70, 76], [98, 104], [127, 133], [155, 167], [191, 197]] as Span[],
  podium: [95, 108] as Span,
  bayM: 5.74,
};

/** Garages in grey concrete under balconies that lean out over the lane, a terrace on the roof, and race control's silver prow. */
export function ringPits(b: Builder, f: Frame, teams: Span[]) {
  const p = f.at;
  const front = minus(f.back);
  const { garagesV, backV, doorM, first, second, terraceM, porch, tower, main, annex, tents, cores, podium, bayM } = PITS;
  const wall = ([u0, u1]: Span, [v0, v1]: Span, [y0, y1]: Span, side: Facing, color: string) =>
    b.quad(p(u0, v0, y0), p(u1, v0, y0), p(u1, v1, y1), p(u0, v1, y1), side, color);
  const posts = ([u0, u1]: Span, everyM: number, [v0, v1]: Span, [y0, y1]: Span, half: number, color: string) => {
    for (let i = 0, n = Math.round((u1 - u0) / everyM); i <= n; i++) b.bar(p(mix(u0, u1, i / n), v0, y0), p(mix(u0, u1, i / n), v1, y1), half, color);
  };

  // The ground floor: shutters where no team is, and the room behind the garages.
  const whole: Span = [main[0], annex.u[1]];
  b.box(f, whole, [garagesV + 4, backV], [FOOT_M, first.y[0]], CONCRETE);
  const ends = [whole[0], ...teams.flat(), whole[1]];
  for (let i = 0; i < ends.length; i += 2) {
    const gap: Span = [ends[i], ends[i + 1]];
    if (gap[1] - gap[0] < 0.5) continue;
    wall(gap, [garagesV + 0.4, garagesV + 0.4], [FOOT_M, doorM], front, "#9a9fa3");
    posts(gap, bayM, [garagesV, garagesV], [FOOT_M, doorM], 0.45, CONCRETE);
  }
  b.box(f, whole, [garagesV, garagesV + 4], [doorM, first.y[0]], CONCRETE);

  // The first balcony all along, in the parcel service's yellow where a floor stands over it.
  const fascia = ([u0, u1]: Span, { y, v }: typeof first, color: string) => {
    wall([u0, u1], v, y, front, color);
    b.quad(p(u0, v[0], y[0]), p(u1, v[0], y[0]), p(u1, garagesV + 1, y[0]), p(u0, garagesV + 1, y[0]), DOWN, SOFFIT);
    for (const [u, side] of [[u0, minus(f.along)], [u1, f.along]] as const) b.quad(p(u, v[0], y[0]), p(u, garagesV + 1, y[0]), p(u, garagesV + 1, y[1]), p(u, v[1], y[1]), side, SOFFIT);
  };
  fascia(main, first, "#e9b51f");
  for (let u = main[0] + 9; u < main[1] - 8; u += 24) wall([u, u + 7], [first.v[0] - 0.42, first.v[1] - 0.02 + 0.2], [first.y[0] + 0.4, first.y[1] - 0.4], front, "#c81e2b");
  fascia(annex.u, first, GLASS);
  // Dark glass between the balconies, leaning as they do, and the terrace's parapet.
  wall(main, [1.9, 1.3], [first.y[1] - 0.6, second.y[0]], front, "#20262c");
  posts(main, 4.8, [1.2, 0.8], [first.y[1], second.y[0]], 0.1, MULLION);
  fascia(main, second, "#3d4650");
  wall([main[0], main[1]], [second.v[1] - 0.05, second.v[1] - 0.05], [second.y[1], second.y[1] + 0.12], front, SILVER);

  // The upper floors end by the exit in a wall cut aslant.
  const cut = (v: number) => mix(main[1], main[1] - 9, (v - second.v[1]) / (backV - second.v[1]));
  b.quad(p(main[0], garagesV + 0.5, terraceM), p(cut(0), garagesV + 0.5, terraceM), p(cut(backV), backV, terraceM), p(main[0], backV, terraceM), UP, "#b7b3aa");
  b.quad(p(cut(0), second.v[1], annex.floorM), p(cut(backV), backV, annex.floorM), p(cut(backV), backV, second.y[1]), p(cut(0), second.v[1], second.y[1]), f.along, SILVER);
  wall([main[0], cut(backV)], [backV, backV], [FOOT_M, terraceM + 1], f.back, "#a9adb0");
  for (const y of [5.4, 8.4]) wall([main[0] + 2, cut(backV) - 2], [backV + 0.12, backV + 0.12], [y, y + 1.6], f.back, GLASS);
  for (const [u0, u1] of cores) b.box(f, [u0, u1], [u1 - u0 > 8 ? 7 : 13, backV - 0.4], [terraceM, terraceM + 3.3], "#33383d", "#454b51");
  for (const span of tents) tent(b, f, span, [1.4, backV - 0.6], [terraceM, terraceM + 3], 1.3, 4);

  // The long white tent on the first floor's deck, dark glass under it.
  b.quad(p(annex.u[0] - 9, garagesV, annex.floorM), p(annex.u[1], garagesV, annex.floorM), p(annex.u[1], backV, annex.floorM), p(annex.u[0] - 9, backV, annex.floorM), UP, "#b7b3aa");
  tent(b, f, [annex.u[0] + 1, annex.u[1] - 0.5], [annex.hallV, backV], [annex.floorM, annex.eaveM], annex.ridgeM, 16, GLASS);
  wall([annex.u[1] - 27, annex.u[1]], [backV + 0.1, backV + 0.1], [FOOT_M, annex.eaveM + 0.4], f.back, SILVER_SHADE);

  // The podium stands out from the first balcony before the green of its wall.
  b.box(f, podium, [-1.6, 1.4], [first.y[0] - 0.3, first.y[0] + 0.9], "#23272d", "#3a3f45");
  wall([podium[0] + 1, podium[1] - 1], [1, 1], [first.y[0] + 0.9, second.y[0] - 0.2], front, "#1f2a4a");
  for (const [k, y] of [[0.36, 0.9], [0.5, 1.2], [0.64, 0.7]]) b.box(f, [mix(...podium, k) - 0.9, mix(...podium, k) + 0.9], [-0.9, 0.3], [first.y[0] + 0.9, first.y[0] + 0.9 + y], "#e4e6e8");

  // Race control: a low porch, and a prow of silver sheet that leans out over the lane as it rises.
  b.box(f, porch, [3, 22.6], [FOOT_M, 5.6], SILVER_SHADE, "#a9aeb2");
  wall([1, porch[1] - 1], [2.88, 2.88], [1, 4.4], front, GLASS);
  const [from, to] = tower.u;
  const top = (u: number) => mix(...tower.topM, (u - from) / (to - from));
  const brow = (u: number) => mix(...tower.browV, (u - from) / (to - from));
  const share = (u: number, y: number) => (y - 4.4) / (top(u) - 4.4);
  const lean = (u: number, y: number) => mix(tower.footV, brow(u), Math.max(0, share(u, y)));
  const face = (u0: number, u1: number, y0: (u: number) => number, y1: (u: number) => number, color: string, proud = 0) =>
    b.quad(p(u0, lean(u0, y0(u0)) - proud, y0(u0)), p(u1, lean(u1, y0(u1)) - proud, y0(u1)), p(u1, lean(u1, y1(u1)) - proud, y1(u1)), p(u0, lean(u0, y1(u0)) - proud, y1(u0)), front, color);
  face(from, to, () => FOOT_M, () => 4.4, CONCRETE);
  face(from, to, () => 4.4, top, SILVER);
  face(from + 1.5, to - 3, () => 5.2, (u) => top(u) - 3.4, GLASS, 0.14);
  for (let i = 1; i < 12; i++) {
    const u = mix(from + 1.5, to - 3, i / 12);
    b.bar(p(u, lean(u, 5.2) - 0.2, 5.2), p(u + 1.2, lean(u + 1.2, top(u) - 3.4) - 0.2, top(u) - 3.4), 0.07, MULLION);
  }
  b.quad(p(from, brow(from), top(from)), p(to, brow(to), top(to)), p(to, tower.backV, top(to)), p(from, tower.backV, top(from)), UP, SILVER_SHADE);
  b.quad(p(from, tower.backV, 10.6), p(to, tower.backV, 10.6), p(to, tower.backV, top(to)), p(from, tower.backV, top(from)), f.back, GLASS);
  b.quad(p(from, tower.backV, 10.6), p(to, tower.backV, 10.6), p(to, backV, 10.6), p(from, backV, 10.6), UP, "#b7b3aa");
  wall([from, to], [backV, backV], [FOOT_M, 11.4], f.back, SILVER_SHADE);
  for (const y of [2, 5.4, 8.4]) wall([from + 2, to - 2], [backV + 0.12, backV + 0.12], [y, y + 1.6], f.back, GLASS);
  for (const [u, side] of [[from, minus(f.along)], [to, f.along]] as const) {
    b.quad(p(u, tower.footV, FOOT_M), p(u, backV, FOOT_M), p(u, backV, 4.4), p(u, tower.footV, 4.4), side, SILVER);
    b.quad(p(u, tower.footV, 4.4), p(u, tower.backV, 4.4), p(u, tower.backV, top(u)), p(u, brow(u), top(u)), side, SILVER);
    b.quad(p(u, tower.backV, 4.4), p(u, backV, 4.4), p(u, backV, 11.4), p(u, tower.backV, 11.4), side, SILVER);
  }
}

/** A white roof of barrel bays over walls of one colour, on a deck. */
function tent(b: Builder, f: Frame, [u0, u1]: Span, [v0, v1]: Span, [y0, y1]: Span, riseM: number, bays: number, walls = "#dfe2e4") {
  const p = f.at;
  b.quad(p(u0, v0, y0), p(u1, v0, y0), p(u1, v0, y1), p(u0, v0, y1), minus(f.back), walls);
  b.quad(p(u0, v1, y0), p(u1, v1, y0), p(u1, v1, y1), p(u0, v1, y1), f.back, walls);
  for (const [u, side] of [[u0, minus(f.along)], [u1, f.along]] as const) b.quad(p(u, v0, y0), p(u, v1, y0), p(u, v1, y1), p(u, v0, y1), side, walls);
  const arch = [0, 0.7, 1, 0.7, 0].map((rise, i) => [i / 4, y1 + rise * riseM]);
  for (let bay = 0; bay < bays; bay++) {
    for (let i = 0; i < 4; i++) {
      const [[s0, h0], [s1, h1]] = [arch[i], arch[i + 1]];
      const [a, c] = [mix(u0, u1, (bay + s0) / bays), mix(u0, u1, (bay + s1) / bays)];
      b.quad(p(a, v0 - 0.6, h0), p(c, v0 - 0.6, h1), p(c, v1 + 0.6, h1), p(a, v1 + 0.6, h0), UP, i % 3 ? "#eef0f1" : "#d3d7da");
      for (const [v, side] of [[v0 - 0.6, minus(f.back)], [v1 + 0.6, f.back]] as const) b.quad(p(a, v, y1), p(c, v, y1), p(c, v, h1), p(a, v, h0), side, "#eef0f1");
    }
  }
}

/** Spine of the bull from rump to muzzle: forward of its middle, up, half as wide and half as high as it is there. */
const SPINE = [
  [-7.6, 8.6, 0.5, 0.6], [-6.8, 8.8, 1.5, 1.9], [-4.6, 9, 1.9, 2.3], [-1.6, 9, 1.8, 2.3], [1.2, 9.4, 2.1, 2.7],
  [3.4, 9.6, 1.9, 2.5], [5.2, 8.8, 1.3, 1.8], [6.8, 7.8, 0.9, 1.3], [8, 6.9, 0.5, 0.7],
];
const RUST = ["#5a3226", "#43241b"] as [string, string];
const ARCH = { feet: [[-0.9, 12.2], [1.3, -13.6]] as [Span, Span], leanM: -5, topM: 17.6, half: [1.15, 0.55] as Span };

/** A bull of rusted plates that leaps out through a steel arch: it faces along the frame, and stands on its hind legs. */
export function bull(b: Builder, f: Frame) {
  const p = f.at;
  const ring = (n: number, at: (cos: number, sin: number) => Point) => Array.from({ length: n + 1 }, (_, i) => at(Math.cos((i / n) * 2 * Math.PI), Math.sin((i / n) * 2 * Math.PI)));
  const tube = (line: Point[], radii: number[], colors: [string, string] = RUST) =>
    b.cloth(line.map(([u, v, y], i) => {
      const [from, to] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
      const long = Math.hypot(to[0] - from[0], to[2] - from[2]) || 1;
      const [du, dy] = [(to[0] - from[0]) / long, (to[2] - from[2]) / long];
      return ring(6, (cos, sin) => p(u - dy * sin * radii[i], v + cos * radii[i], y + du * sin * radii[i]));
    }), false, colors);

  b.cloth(SPINE.map(([u, y, wide, high]) => ring(10, (cos, sin) => p(u, cos * wide, y + sin * high))), false, RUST);
  for (const side of [-1, 1]) {
    tube([[-5.6, side * 1.1, 8], [-4.4, side * 1.3, 5], [-6.2, side * 1.3, 3], [-6, side * 1.3, 0.4], [-5.4, side * 1.3, -1]], [1.7, 1.1, 0.6, 0.5, 0.7]);
    tube([[2.8, side * 1.2, 7.8], [4.8, side * 1.3, 5.8], [3.2, side * 1.3, 4.4], [2.4, side * 1.3, 4.6]], [1.2, 0.7, 0.45, 0.4]);
    tube([[7, side * 0.8, 8.8], [7.4, side * 3, 9], [8.9, side * 3.6, 8.8], [9.8, side * 3.4, 9.3]], [0.36, 0.32, 0.2, 0.05], ["#d9b24a", "#b48b2c"]);
  }
  tube([[-7.6, 0, 9], [-8.6, 0, 7], [-8.4, 0.3, 4.4]], [0.25, 0.18, 0.3]);

  const { feet: [a, c], leanM, topM, half: [wide, thick] } = ARCH;
  const steps = 18;
  const middle = (t: number): Point => [mix(a[0], c[0], t) + leanM * 4 * t * (1 - t), mix(a[1], c[1], t), topM * (1 - Math.abs(2 * t - 1) ** 2.1) - 0.6];
  for (let i = 0; i < steps; i++) {
    const [[u0, v0, y0], [u1, v1, y1]] = [middle(i / steps), middle((i + 1) / steps)];
    const long = Math.hypot(v1 - v0, y1 - y0);
    // Square across: its broad faces look out and in, the narrow ones along the leap.
    const [nv, ny] = [(y1 - y0) / long, -(v1 - v0) / long];
    const corner = (u: number, v: number, y: number, s: number, l: number) => p(u + s * wide, v + nv * l * thick, y + ny * l * thick);
    for (const l of [-1, 1]) {
      const toward = [0, 1, 2].map((k) => f.back[k] * nv * l + UP[k] * ny * l) as Facing;
      b.quad(corner(u0, v0, y0, -1, l), corner(u0, v0, y0, 1, l), corner(u1, v1, y1, 1, l), corner(u1, v1, y1, -1, l), toward, "#8b8a86");
    }
    for (const s of [-1, 1]) {
      const toward = f.along.map((k) => k * s) as Facing;
      b.quad(corner(u0, v0, y0, s, -1), corner(u0, v0, y0, s, 1), corner(u1, v1, y1, s, 1), corner(u1, v1, y1, s, -1), toward, "#77766f");
    }
  }
}

/** Strokes of capitals in a box one wide and one high. */
const CAPITALS: Record<string, Span[][]> = {
  "#": [[[0.3, 0], [0.4, 1]], [[0.65, 0], [0.75, 1]], [[0, 0.32], [1, 0.32]], [[0, 0.68], [1, 0.68]]],
  A: [[[0, 0], [0.5, 1], [1, 0]], [[0.22, 0.36], [0.78, 0.36]]],
  U: [[[0, 1], [0, 0.15], [0.2, 0], [0.8, 0], [1, 0.15], [1, 1]]],
  S: [[[1, 1], [0.1, 1], [0, 0.6], [1, 0.42], [0.9, 0], [0, 0]]],
  T: [[[0, 1], [1, 1]], [[0.5, 1], [0.5, 0]]],
  R: [[[0, 0], [0, 1], [0.9, 1], [1, 0.55], [0, 0.48]], [[0.5, 0.48], [1, 0]]],
  I: [[[0.5, 0], [0.5, 1]]],
  N: [[[0, 0], [0, 1], [1, 0], [1, 1]]],
  G: [[[1, 0.95], [0.1, 1], [0, 0.1], [0.9, 0], [1, 0.45], [0.55, 0.45]]],
  P: [[[0, 0], [0, 1], [0.95, 1], [0.95, 0.45], [0, 0.45]]],
};

/** Letters that stand on the grass, read from the front from its end to its start. */
export function standingLetters(b: Builder, f: Frame, length: number, text: string, color: string) {
  const pitch = length / text.length;
  const [wide, high] = [pitch * 0.72, pitch * 1.25];
  for (const [i, letter] of [...text].entries()) {
    for (const line of CAPITALS[letter] ?? []) {
      for (let k = 1; k < line.length; k++) {
        const [from, to] = [line[k - 1], line[k]].map(([x, y]) => f.at(length - i * pitch - x * wide, 0, 0.3 + y * high));
        b.bar(from, to, high * 0.075, color);
      }
    }
  }
}

/** A wall of lamps on a scaffold, dark behind. */
export function bigScreen(b: Builder, f: Frame, { widthM, heightM, footM }: BigScreen) {
  const p = f.at;
  b.box(f, [0, widthM], [0, 1], [footM, footM + heightM], "#17191d");
  b.quad(p(0.3, -0.1, footM + 0.3), p(widthM - 0.3, -0.1, footM + 0.3), p(widthM - 0.3, -0.1, footM + heightM - 0.3), p(0.3, -0.1, footM + heightM - 0.3), minus(f.back), "#3a4c66");
  for (const u of [0.4, widthM / 2, widthM - 0.4]) {
    for (const v of [0.2, 0.9]) b.bar(p(u, v, FOOT_M), p(u, v, footM), 0.12, SILVER_SHADE);
    b.bar(p(u, 4, FOOT_M), p(u, 1, footM + heightM * 0.7), 0.12, SILVER_SHADE);
  }
}

export interface BigScreen {
  widthM: number;
  heightM: number;
  /** How high its lower edge hangs. */
  footM: number;
}

/** Strokes of "Ring", in metres to the right and up, as the sign on the wing has them. */
const RING: Span[][] = [
  [[0, 0], [0, 3], [2.2, 3], [2.4, 1.7], [0.3, 1.5], [2.4, 0]],
  [[3.4, 0], [3.4, 2]],
  [[4.4, 0], [4.4, 2], [6.2, 2], [6.2, 0]],
  [[9.2, 2], [7.2, 2], [7.2, 0], [9.2, 0]],
  [[9.2, 2], [9.2, -1.4], [6.4, -1.4]],
];

function letters(b: Builder, at: (s: number, y: number) => Point, toward: Facing) {
  const stroke = ([x0, y0]: Span, [x1, y1]: Span, half: number, color: string) => {
    const long = Math.hypot(x1 - x0, y1 - y0);
    const [dx, dy] = [((x1 - x0) / long) * half, ((y1 - y0) / long) * half];
    b.quad(at(x0 - dx - dy, y0 - dy + dx), at(x1 + dx - dy, y1 + dy + dx), at(x1 + dx + dy, y1 + dy - dx), at(x0 - dx + dy, y0 - dy - dx), toward, color);
  };
  for (const line of RING) for (let i = 1; i < line.length; i++) stroke(line[i - 1], line[i], 0.24, "#1d2b4f");
  // "Red Bull" over them is a word too small to read, and the two bulls before a sun.
  stroke([2.9, 3.4], [6.9, 3.4], 0.36, "#c8102e");
  stroke([7.7, 3.3], [8.9, 3.3], 0.45, "#f2b21b");
}
