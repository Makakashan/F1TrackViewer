/** What stands beside Silverstone's lap and nowhere else: the Wing, the bridge to its hotel, the lodges, the road bridges. */

import type { Builder, Frame } from "./landmarks";

type Point = [number, number, number];
type Facing = [number, number, number];

const UP: Facing = [0, 1, 0];
const DOWN: Facing = [0, -1, 0];
const minus = ([x, y, z]: Facing): Facing => [-x, -y, -z];

/** Below its floor, so that no slope of the ground shows a gap. */
const FOOT_M = -3;

const CLADDING = "#80838a";
const CLADDING_LIGHT = "#d5d7d8";
const GLAZING = "#56707a";
const GLAZING_DARK = "#33424a";
const SOFFIT = "#2b2d33";
const FASCIA = "#eef0f1";
const RED = "#c43a2e";
const ROOF = "#b4b4ae";
/** Solar panels all along the slope that faces the road, in fields this long. */
const PANELS = { color: "#3d424c", everyM: 11, gapM: 0.9, rows: 3 };
const ROOF_BACK = "#74767a";
/** Lighter than it is: it only ever sees light thrown up from the ground. */
const BEIGE = "#efeadd";
const CHEQUERS = ["#2c2f36", "#3a3e47"];

/**
 * The front edge of the Wing's roof from the pit entry on: metres along it, and over the garages' floor. The folds are
 * off the architects' exploded drawing and two photographs; docs/silverstone-sources.md names them.
 */
const FOLDS = [
  [12, 16.5], [51, 17], [65, 13.6], [117, 18.4], [152, 12.4], [195, 10.4], [202, 9.6], [212, 11.9], [268, 10.2], [277, 9.4], [287, 11.6], [343, 9.8],
] as const;
/** The ridge lies this far back, as a share of the depth, and this much over the front edge. */
const RIDGE = { back: 0.72, overM: 2.6 };
const EAVES = { frontM: 3, backM: 1.2, dropM: 1.2, thickM: 0.9 };
/** The raised end: the rim's three corners, along, back and over the floor. */
const NOSE: [Point, Point, Point] = [[0, -3, 29], [5, 18.5, 24.5], [11, 27, 13.5]];
const STOREYS = { doorsM: 4.6, glass1: [6.2, 8.9], terraceM: 10.4, setBackM: 2.6 };
const VALLEY_STEP_M = 2;
/** Garage doors nobody's livery is on. */
const DOORS = { count: 41, headM: 3.4, pierM: 0.5 };

const roofAt = (u: number): number => {
  const next = FOLDS.findIndex(([at]) => at >= u);
  if (next < 1) return FOLDS[next < 0 ? FOLDS.length - 1 : 0][1];
  const [[u0, y0], [u1, y1]] = [FOLDS[next - 1], FOLDS[next]];
  return y0 + ((y1 - y0) * (u - u0)) / (u1 - u0);
};

/** The pit building, 41 garages long, walked from the pit entry. */
export function wing(b: Builder, f: Frame, length: number, depth: number) {
  const p = f.at;
  const front = minus(f.back);
  const { doorsM, glass1, terraceM, setBackM } = STOREYS;
  const from = FOLDS[0][0];

  b.box(f, [0, length], [0, depth], [FOOT_M, 0], CLADDING);
  b.box(f, [from, length], [0.6, depth], [0, doorsM], CHEQUERS[0]);
  const doorM = (length - from) / DOORS.count;
  for (let i = 0; i <= DOORS.count; i++) {
    const u = from + i * doorM;
    b.box(f, [u - DOORS.pierM / 2, u + DOORS.pierM / 2], [0, 0.7], [0, DOORS.headM], CLADDING_LIGHT);
    if (i < DOORS.count) b.quad(p(u, depth + 0.05, 0), p(u + doorM - 0.6, depth + 0.05, 0), p(u + doorM - 0.6, depth + 0.05, 3.4), p(u, depth + 0.05, 3.4), f.back, i % 3 ? CLADDING_LIGHT : GLAZING_DARK);
  }
  b.box(f, [from, length], [0, 0.7], [DOORS.headM, doorsM], CLADDING);
  // A floor over the garages, its glass between two courses of cladding; the terrace is that floor's roof.
  b.box(f, [from, length], [-0.4, depth], [doorsM, glass1[0]], CLADDING);
  // In the roof's valleys the eaves come down past the terrace.
  for (let u = from; u < length; u += VALLEY_STEP_M) {
    const next = Math.min(length, u + VALLEY_STEP_M);
    const eavesM = Math.min(roofAt(u), roofAt(next)) - EAVES.thickM;
    const glassTopM = Math.min(glass1[1], eavesM);
    b.box(f, [u, next], [0.2, depth - 0.2], [glass1[0], glassTopM], GLAZING_DARK);
    if (eavesM > glass1[1]) b.box(f, [u, next], [-0.4, depth], [glass1[1], Math.min(terraceM, eavesM)], CLADDING);
  }

  // The top floor is a wall of glass up to the roof, and past the great fold an open terrace under it.
  const marks = [...new Set([...FOLDS.map(([u]) => u), length])].filter((u) => u <= length);
  for (let i = 0; i + 1 < marks.length; i++) {
    const [u0, u1] = [marks[i], marks[i + 1]];
    const [y0, y1] = [roofAt(u0), roofAt(u1)];
    const under = (y: number) => y - EAVES.thickM;
    const top = (u: number, y: number): [Point, Point, Point] => [
      p(u, -EAVES.frontM, y), p(u, depth * RIDGE.back, y + RIDGE.overM), p(u, depth + EAVES.backM, y - EAVES.dropM),
    ];
    const [a, c] = [top(u0, y0), top(u1, y1)];
    panels(b, a, c, Math.max(1, Math.round((u1 - u0) / PANELS.everyM)));
    b.quad(a[1], c[1], c[2], a[2], UP, ROOF_BACK);
    const lower = ([x, y, z]: Point): Point => [x, y - EAVES.thickM, z];
    b.quad(lower(a[0]), lower(c[0]), c[0], a[0], front, FASCIA);
    b.quad(lower(a[2]), lower(c[2]), c[2], a[2], f.back, FASCIA);
    // A red line under the white one.
    const red = (u: number, y: number, v: number, dropM: number) => p(u, v, under(y) - dropM);
    b.quad(red(u0, y0, -2.7, 0.35), red(u1, y1, -2.7, 0.35), red(u1, y1, -2.7, 0), red(u0, y0, -2.7, 0), front, RED);
    b.quad(lower(a[0]), lower(c[0]), lower(c[2]), lower(a[2]), DOWN, SOFFIT);
    const isOpen = u0 >= 152;
    if (isOpen && under(Math.max(y0, y1)) < terraceM + 0.4) continue;
    const face = isOpen ? setBackM * 3 : setBackM;
    const wall = (v: number, toward: Facing) => {
      const clip = (y: number) => Math.max(terraceM, under(y));
      b.quad(p(u0, v, terraceM), p(u1, v, terraceM), p(u1, v, clip(y1)), p(u0, v, clip(y0)), toward, GLAZING);
    };
    wall(face, front);
    wall(depth - 0.4, f.back);
    // Mullions, wide apart: closer ones shimmer from across the track.
    const count = Math.max(1, Math.round((u1 - u0) / 8));
    for (let k = 1; k < count; k++) {
      const u = u0 + ((u1 - u0) * k) / count;
      if (under(roofAt(u)) > terraceM + 0.5) b.box(f, [u - 0.12, u + 0.12], [face - 0.2, face], [terraceM, under(roofAt(u))], SOFFIT);
    }
  }
  // Clear of the ends of the floors it covers.
  const end = length + 0.3;
  b.quad(p(end, 0, 0), p(end, depth, 0), p(end, depth, terraceM), p(end, 0, terraceM), f.along, CLADDING);

  // The raised end: the roof folds up to a rim that leans out over the pit entry.
  const y = roofAt(from);
  const [rim0, rim1, rim2] = NOSE.map(([u, v, h]) => p(u, v, h));
  const root: Point[] = [p(from, -EAVES.frontM, y), p(from, depth * RIDGE.back, y + RIDGE.overM), p(from, depth + EAVES.backM, y - EAVES.dropM)];
  const ahead = minus(f.along);
  b.quad(rim0, rim1, root[1], root[0], f.along, ROOF);
  b.quad(rim1, rim2, root[2], root[1], f.along, ROOF_BACK);
  const inward = (point: number[], by: number, upBy: number): Point => p(point[0] + by * 0.35, point[1], point[2] + upBy);
  const edge = NOSE.map((corner) => inward(corner, 0, -1));
  const line = NOSE.map((corner) => inward(corner, 0.6, -1.7));
  const [throat0, throat1, throat2] = [p(from + 5, 1.5, terraceM), p(from + 5, depth * 0.7, terraceM), p(from + 5, depth - 1, terraceM)];
  const rims = [rim0, rim1, rim2];
  for (let k = 0; k < 2; k++) {
    b.quad(edge[k], edge[k + 1], rims[k + 1], rims[k], ahead, FASCIA);
    b.quad(line[k], line[k + 1], edge[k + 1], edge[k], ahead, RED);
  }
  const mid = (a: Point, c: Point, t: number): Point => [0, 1, 2].map((i) => a[i] + (c[i] - a[i]) * t) as Point;
  const throats = [throat0, throat1, throat2];
  const frames = line.map((point, k) => mid(point, throats[k], 0.12));
  for (let k = 0; k < 2; k++) {
    b.quad(frames[k], frames[k + 1], line[k + 1], line[k], ahead, SOFFIT);
    b.quad(throats[k], throats[k + 1], frames[k + 1], frames[k], ahead, BEIGE);
  }
  b.quad(rim0, root[0], throat0, edge[0], front, SOFFIT);
  b.quad(rim0, root[0], p(from, -EAVES.frontM, y - EAVES.thickM), edge[0], front, FASCIA);
  b.quad(rim2, root[2], throat2, edge[2], f.back, SOFFIT);

  raceControl(b, f);
}

/** The roof's long slope between two of its folds, cut into fields and the walks between them. */
function panels(b: Builder, a: Point[], c: Point[], count: number) {
  const at = (s: number, t: number) =>
    [0, 1, 2].map((i) => (a[0][i] * (1 - s) + c[0][i] * s) * (1 - t) + (a[1][i] * (1 - s) + c[1][i] * s) * t) as Point;
  const patch = (s0: number, s1: number, t0: number, t1: number, color: string) =>
    b.quad(at(s0, t0), at(s1, t0), at(s1, t1), at(s0, t1), UP, color);
  const walk = PANELS.gapM / PANELS.everyM;
  const [first, last] = [0.1, 0.94];
  patch(0, 1, 0, first, ROOF);
  patch(0, 1, last, 1, ROOF);
  for (let row = 0; row < PANELS.rows; row++) {
    const [t0, t1] = [row, row + 1].map((k) => first + ((last - first) * k) / PANELS.rows);
    const edge = t1 - 0.03;
    patch(0, 1, edge, t1, ROOF);
    for (let i = 0; i < count; i++) {
      patch(i / count, (i + walk) / count, t0, edge, ROOF);
      patch((i + walk) / count, (i + 1) / count, t0, edge, PANELS.color);
    }
  }
}

/** Before the raised end: white rooms, and a chequered blade that leans out over the way in. */
function raceControl(b: Builder, f: Frame) {
  const p = f.at;
  const front = minus(f.back);
  const ahead = minus(f.along);
  b.box(f, [-11, 0], [4, 15], [FOOT_M, 4.2], CLADDING);
  b.box(f, [-10.5, 12], [3, 14], [4.2, 10.4], CLADDING_LIGHT);
  for (const [y0, y1] of [[5.2, 7], [8, 9.6]]) {
    b.quad(p(-10.55, 6, y0), p(-10.55, 13, y0), p(-10.55, 13, y1), p(-10.55, 6, y1), ahead, GLAZING_DARK);
    b.quad(p(1, 2.95, y0), p(11, 2.95, y0), p(11, 2.95, y1), p(1, 2.95, y1), front, GLAZING_DARK);
  }
  // Wider at the top than at the foot, and higher towards the road.
  const [foot, top] = [[p(-6, -3.5, FOOT_M), p(-17, 5, FOOT_M)], [p(-3, -6.5, 21), p(-20.5, 6.5, 17)]];
  const lerp = (a: Point, c: Point, t: number): Point => [0, 1, 2].map((i) => a[i] + (c[i] - a[i]) * t) as Point;
  const at = (s: number, t: number): Point => lerp(lerp(foot[0], foot[1], s), lerp(top[0], top[1], s), t);
  const [across, up] = [6, 9];
  const thick: Facing = [0, 1, 2].map((i) => (f.along[i] * 0.55 + f.back[i] * 0.85) * 1.1) as Facing;
  const behind = (q: Point): Point => [q[0] + thick[0], q[1] + thick[1], q[2] + thick[2]];
  for (let i = 0; i < across; i++) {
    for (let j = 0; j < up; j++) {
      const corners = [at(i / across, j / up), at((i + 1) / across, j / up), at((i + 1) / across, (j + 1) / up), at(i / across, (j + 1) / up)] as const;
      b.quad(...corners, minus(thick), CHEQUERS[(i + j) % 2]);
    }
  }
  b.quad(behind(at(0, 0)), behind(at(1, 0)), behind(at(1, 1)), behind(at(0, 1)), thick, CHEQUERS[0]);
  for (const s of [0, 1]) b.quad(at(s, 0), behind(at(s, 0)), behind(at(s, 1)), at(s, 1), s ? ahead : f.along, CHEQUERS[0]);
  b.quad(at(0, 1), at(1, 1), behind(at(1, 1)), behind(at(0, 1)), UP, CHEQUERS[1]);
}

/** A walk through a glazed truss on splayed legs, `deckM` over the ground. `legs` are how far along it they stand. */
export function skybridge(b: Builder, f: Frame, length: number, depth: number, deckM: number, legs: number[]) {
  const p = f.at;
  const [low, high] = [deckM - 0.5, deckM + 3];
  b.box(f, [0, length], [0, depth], [low, deckM], FASCIA);
  b.box(f, [0, length], [0, depth], [high, high + 0.35], FASCIA);
  b.box(f, [0, length], [0.25, depth - 0.25], [deckM, high], GLAZING);
  const count = Math.round(length / 4.5);
  for (let i = 0; i < count; i++) {
    const [u0, u1] = [(i / count) * length, ((i + 1) / count) * length];
    for (const v of [0.05, depth - 0.05]) b.bar(p(u0, v, i % 2 ? high : deckM), p(u1, v, i % 2 ? deckM : high), 0.13, FASCIA);
  }
  for (const u of legs) {
    for (const [du, v] of [[-4, 0.3], [4, 0.3], [-4, depth - 0.3], [4, depth - 0.3]]) {
      b.bar(p(u + Math.sign(du) * 0.5, depth / 2, FOOT_M / 2), p(u + du, v, low), 0.28, FASCIA);
    }
  }
}

/** Two floors of glass in dark timber frames, the upper one turned out over the lower. */
export function lodge(b: Builder, f: Frame, length: number, depth: number) {
  const p = f.at;
  const front = minus(f.back);
  const [timber, deck] = ["#6a5d52", "#a08d78"];
  b.box(f, [0, length], [1.5, depth], [FOOT_M, 3.2], timber);
  b.quad(p(0.5, 1.45, 0.2), p(length - 0.5, 1.45, 0.2), p(length - 0.5, 1.45, 2.9), p(0.5, 1.45, 2.9), front, GLAZING);
  b.box(f, [-0.3, length + 0.3], [-1.6, 1.5], [FOOT_M, 0.15], deck);
  const wide = length * 0.62;
  b.box(f, [length - wide, length + 0.5], [-1, depth - 1.5], [3.2, 6.9], timber);
  b.quad(p(length - wide + 0.4, -1.05, 3.6), p(length + 0.1, -1.05, 3.6), p(length + 0.1, -1.05, 6.5), p(length - wide + 0.4, -1.05, 6.5), front, GLAZING);
}

const BANK_GRASS = "#6d8442";
const GIRDER = "#8b8e90";
const TARMAC = "#6a676a";
const LINE_WHITE = "#d9dad6";
const ROAD_BRIDGE = { clearM: 5.3, girderM: 1.5, parapetM: 1.1, dashM: 4, gapM: 5, lineM: 0.16, vergeM: 1.2, spill: 0.8 };

/**
 * A lane carried over the lap between two grass banks. `span` is where the girders start and end along it, `ends` the
 * ground at its two feet over the frame's own zero, `hoarding` the cloth on the girders' faces.
 */
export function roadBridge(b: Builder, f: Frame, length: number, depth: number, span: [number, number], ends: [number, number], hoarding?: string) {
  const p = f.at;
  const { clearM, girderM, parapetM, dashM, gapM, lineM, vergeM, spill } = ROAD_BRIDGE;
  const [from, to] = span;
  const under = Math.max(ends[0], ends[1]) * 0.5 + clearM;
  const deck = under + girderM;
  const front = minus(f.back);
  const ease = (t: number) => t * t * (3 - 2 * t);
  /** The lane's height: down to the ground at either foot, without a crest at the girders. */
  const laneAt = (u: number) =>
    u < from ? ends[0] + 0.15 + (deck - ends[0] - 0.15) * ease(u / from) : u > to ? ends[1] + 0.15 + (deck - ends[1] - 0.15) * ease((length - u) / (length - to)) : deck;

  const marks: number[] = [];
  for (let u = 0; u < length; u += dashM + gapM) marks.push(u, Math.min(length, u + dashM));
  const stops = [...new Set([...marks, from, to, length])].sort((a, c) => a - c);
  const mid = depth / 2;
  for (let i = 0; i + 1 < stops.length; i++) {
    const [u0, u1] = [stops[i], stops[i + 1]];
    if (u1 - u0 < 1e-3) continue;
    const [y0, y1] = [laneAt(u0), laneAt(u1)];
    const band = (v0: number, v1: number, color: string) => b.quad(p(u0, v0, y0), p(u1, v0, y1), p(u1, v1, y1), p(u0, v1, y0), UP, color);
    const isDash = ((u0 + 1e-3) % (dashM + gapM)) < dashM;
    band(0, mid - lineM / 2, TARMAC);
    band(mid - lineM / 2, mid + lineM / 2, isDash ? LINE_WHITE : TARMAC);
    band(mid + lineM / 2, depth, TARMAC);
    if (u0 >= from && u1 <= to) continue;
    // The banks run out of the verge at one in one and a half, and on into the ground.
    for (const [v, side, toward] of [[0, -1, front], [depth, 1, f.back]] as const) {
      const foot = (y: number) => v + side * (vergeM + (y + 1.5) * 1.5);
      const brow = v + side * vergeM;
      b.quad(p(u0, v, y0), p(u1, v, y1), p(u1, brow, y1), p(u0, brow, y0), UP, BANK_GRASS);
      b.quad(p(u0, brow, y0), p(u1, brow, y1), p(u1, foot(y1), -1.5), p(u0, foot(y0), -1.5), [toward[0], 0.8, toward[2]], BANK_GRASS);
    }
  }

  // Under the girders each bank falls to the foot of its columns.
  for (const [u, way, toward] of [[from, 1, f.along], [to, -1, minus(f.along)]] as const) {
    const out = vergeM + (deck + 1.5) * 1.5;
    const toe = u + way * (deck + 1.5) * spill;
    b.quad(p(u, -vergeM, deck - 0.05), p(u, depth + vergeM, deck - 0.05), p(toe, depth + vergeM, -1.5), p(toe, -vergeM, -1.5), [toward[0], 0.8, toward[2]], BANK_GRASS);
    for (const [v, side] of [[-vergeM, -1], [depth + vergeM, 1]] as const) {
      const wide = v + side * (out - vergeM);
      b.quad(p(u, v, deck - 0.05), p(u, wide, -1.5), p(u + (toe - u) * 0.7, v + side * (out - vergeM) * 0.7, -1.5), p(toe, v, -1.5), [toward[0] + side * f.back[0], 0.8, toward[2] + side * f.back[2]], BANK_GRASS);
    }
    const column = u + way * 4.9;
    b.box(f, [column - 0.7, column + 0.7], [-0.4, depth + 0.4], [-1.5, 1.4], CLADDING_LIGHT);
    for (const v of [0.8, depth - 0.8]) {
      b.bar(p(column, v, 1.3), p(column - way * 1.6, v, under), 0.2, SOFFIT);
      b.bar(p(column, v, 1.3), p(column + way * 1.6, v, under), 0.2, SOFFIT);
    }
  }
  b.quad(p(from, 0, under), p(to, 0, under), p(to, depth, under), p(from, depth, under), DOWN, SOFFIT);
  // Parapets go on down the banks a little way past the girders.
  const past = 14;
  const rails = [Math.max(0, from - past), from, to, Math.min(length, to + past)];
  for (const [v0, v1, toward] of [[-0.35, 0, front], [depth, depth + 0.35, f.back]] as const) {
    const outer = toward === front ? v0 : v1;
    const inner = toward === front ? v1 : v0;
    for (let i = 0; i < 3; i++) {
      const [u0, u1] = [rails[i], rails[i + 1]];
      const [y0, y1] = [laneAt(u0), laneAt(u1)];
      const low = i === 1 ? girderM : 0.3;
      // Cloth hangs from over the rail to under the girder.
      const top = i === 1 && hoarding ? parapetM + 0.9 : parapetM;
      b.quad(p(u0, outer, y0 - low), p(u1, outer, y1 - low), p(u1, outer, y1 + top), p(u0, outer, y0 + top), toward, i === 1 ? (hoarding ?? GIRDER) : SOFFIT);
      b.quad(p(u0, inner, y0), p(u1, inner, y1), p(u1, inner, y1 + top), p(u0, inner, y0 + top), minus(toward), SOFFIT);
      b.quad(p(u0, outer, y0 + top), p(u1, outer, y1 + top), p(u1, inner, y1 + top), p(u0, inner, y0 + top), UP, i === 1 ? CLADDING_LIGHT : SOFFIT);
      if (i === 1) b.quad(p(u0, outer, y0 - low), p(u1, outer, y1 - low), p(u1, inner, y1 - low), p(u0, inner, y0 - low), DOWN, SOFFIT);
    }
  }
}
