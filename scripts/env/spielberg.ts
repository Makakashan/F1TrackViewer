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
