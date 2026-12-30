/** What stands on Montreal's two islands and nowhere else. Where each size is from: docs/montreal-sources.md. */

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

/** Pure white gives light after dark (`keepLights`). */
const LIGHT = "#ffffff";
/** White by day, dark over the lamps. */
const SKIN = "#fffffa";
const WHITE = "#e6e6e2";
const DOOR = "#d3d5d4";
const JOINT = "#b9bcbb";
const DARK = "#2c3035";
const GLASS = "#5f8288";
const GLASS_PALE = "#8fb0b2";
const MULLION = "#a9b4b5";
const RAIL = "#9fbcc0";
const PAVING = "#b7b5ae";
const TIMBER = "#c08a4c";
const TIMBER_DEEP = "#a06c38";
const STEEL = "#dcdedd";

export interface TimberPits {
  /** Where the roof ends short of the building's start: a lower block of glass stands there, further back. */
  annexM: number;
  /** Stretches of the ground floor the pit lane draws the garages of. */
  teams: Span[];
  /** White blocks with the stairs in them, on the paddock's side. */
  stairs: Span[];
}

const PITS = {
  floorsM: [4.7, 8.7],
  slabM: 0.45,
  /** The roof's underside and its top, and how far it reaches over the front and the back. */
  roofM: [12.7, 14] as Span,
  eavesM: 0.9,
  doorM: 3.6,
  /** From one garage to the next, and from one post along the front to the next. */
  garageM: 6.7,
  postM: 10.1,
  /** The glass corner at the far end, and how far the roof goes on past it. */
  corner: { longM: 12.5, deepM: 9, clearM: 9 },
  annex: { v: 7.5, topM: 8.8, railM: 9.8 },
};

/** Half of a maple leaf, from its tip down to the stalk: across and up, in units of its height. */
const LEAF: Span[] = [
  [0, 1], [0.09, 0.82], [0.18, 0.87], [0.14, 0.6], [0.28, 0.73], [0.32, 0.65], [0.48, 0.68], [0.43, 0.54], [0.5, 0.49],
  [0.27, 0.31], [0.3, 0.23], [0.03, 0.27], [0.03, 0.02], [0, 0.02],
];

/** Garages under two open floors and a timber roof that stands on leaning posts. */
export function timberPits(b: Builder, f: Frame, length: number, depth: number, { annexM, teams, stairs }: TimberPits) {
  const p = f.at;
  const front = minus(f.back);
  const { floorsM: [first, second], slabM, roofM: [soffit, top], eavesM, doorM, garageM, postM, corner, annex } = PITS;
  const cornerTo = length - corner.clearM;
  const cornerFrom = cornerTo - corner.longM;

  const wall = ([u0, u1]: Span, v: number, [y0, y1]: Span, side: Facing, color: string) =>
    b.quad(p(u0, v, y0), p(u1, v, y0), p(u1, v, y1), p(u0, v, y1), side, color);
  const end = (u: number, [v0, v1]: Span, [y0, y1]: Span, side: Facing, color: string) =>
    b.quad(p(u, v0, y0), p(u, v1, y0), p(u, v1, y1), p(u, v0, y1), side, color);
  const panes = (span: Span, v: number, up: Span, side: Facing, stepM: number, color = GLASS) => {
    wall(span, v, up, side, color);
    const count = Math.max(1, Math.round((span[1] - span[0]) / stepM));
    for (let i = 0; i <= count; i++) {
      const u = mix(...span, i / count);
      const proud = v + (side === front ? -0.06 : 0.06);
      b.quad(p(u - 0.06, proud, up[0]), p(u + 0.06, proud, up[0]), p(u + 0.06, proud, up[1]), p(u - 0.06, proud, up[1]), side, MULLION);
    }
  };
  /** Glass to the waist, seen from both sides. */
  const rail = (span: Span, v: number, floor: number) => {
    for (const side of [front, f.back]) wall(span, v, [floor, floor + 1.05], side, RAIL);
  };
  const deck = ([u0, u1]: Span, [v0, v1]: Span, y: number, under = WHITE) => {
    b.box(f, [u0, u1], [v0, v1], [y - slabM, y], WHITE, PAVING);
    b.quad(p(u0, v0, y - slabM), p(u1, v0, y - slabM), p(u1, v1, y - slabM), p(u0, v1, y - slabM), DOWN, under);
  };

  // The ground floor: white, its doors shut where no team is.
  const body: Span = [annexM, cornerFrom];
  wall(body, 2.6, [FOOT_M, doorM + 0.4], front, DARK);
  b.box(f, body, [0, 2.6], [doorM + 0.3, first - slabM], WHITE);
  const ends = [annexM, ...teams.flat(), cornerFrom];
  for (let i = 0; i < ends.length; i += 2) {
    const span: Span = [ends[i], ends[i + 1]];
    wall(span, 0, [FOOT_M, doorM + 0.3], front, WHITE);
    for (const [u, side] of [[span[0], minus(f.along)], [span[1], f.along]] as const) end(u, [0, 2.6], [FOOT_M, doorM + 0.3], side, WHITE);
    const count = Math.floor((span[1] - span[0]) / garageM);
    for (let k = 0; k < count; k++) {
      const u = mix(...span, (k + 0.5) / count);
      wall([u - 1.9, u + 1.9], -0.05, [0, doorM], front, DOOR);
      for (const y of [1.2, 2.4]) wall([u - 1.9, u + 1.9], -0.08, [y, y + 0.06], front, JOINT);
    }
  }
  wall(body, depth - 1, [FOOT_M, first - slabM], f.back, WHITE);
  for (let u = annexM + 4; u < cornerFrom - 3; u += garageM) wall([u - 1.7, u + 1.7], depth - 0.95, [0, doorM], f.back, DOOR);

  // Two floors, open but for a strip of rooms down the middle of the first.
  deck(body, [0, depth - 0.5], first);
  deck([annexM, length - 3], [0.4, depth - 0.5], second, TIMBER_DEEP);
  for (const [from, to] of [[annexM + 26, cornerFrom - 60]] as Span[]) {
    panes([from, to], 5, [first, second - slabM], front, 4, "#74816f");
    panes([from, to], depth - 5, [first, second - slabM], f.back, 4, "#74816f");
  }
  panes([cornerFrom - 60, cornerFrom], 0.25, [first, second - slabM], front, 2.5);
  panes([cornerFrom - 60, cornerFrom], depth - 0.75, [first, second - slabM], f.back, 2.5);
  for (const [floor, to] of [[first, cornerFrom - 60], [second, cornerFrom]]) {
    rail([annexM, to], 0.45, floor);
    rail([annexM, to], depth - 0.6, floor);
  }
  // Rows of seats along the front of the upper one.
  for (let u = annexM + 2; u + 7 < cornerFrom; u += postM) b.box(f, [u, u + 7], [1.5, 2.6], [second, second + 0.8], "#7d8f93");

  // Posts, in pairs that open upwards and single ones between them.
  const post = (from: Point, to: Point) => b.bar(from, to, 0.24, STEEL);
  const count = Math.round((cornerFrom - annexM - 4) / postM);
  for (let i = 0; i <= count; i++) {
    const u = mix(annexM + 2, cornerFrom - 2, i / count);
    for (const v of [1.1, depth - 1.4]) {
      if (i % 2) post(p(u, v, first), p(u, v, soffit));
      else for (const lean of [-2.4, 2.4]) post(p(u, v, first), p(u + lean, v, soffit));
    }
    if (i % 2) post(p(u, depth / 2, second), p(u, depth / 2, soffit));
  }

  // The roof: a white edge round a timber underside, its beams crossing in triangles.
  const roof: Span = [annexM - 1, length];
  const [v0, v1] = [-eavesM, depth];
  b.box(f, roof, [v0, v1], [soffit, top], SKIN, SKIN);
  b.quad(p(roof[0], v0, soffit), p(roof[1], v0, soffit), p(roof[1], v1, soffit), p(roof[0], v1, soffit), DOWN, TIMBER);
  const bays = Math.round((roof[1] - roof[0]) / postM);
  const rows = 3;
  const node = (i: number, k: number) => p(mix(...roof, i / bays), mix(v0 + 0.4, v1 - 0.4, k / rows), soffit - 0.22);
  for (let i = 0; i < bays; i++) {
    for (let k = 0; k < rows; k++) {
      const [a, c] = (i + k) % 2 ? [node(i, k), node(i + 1, k + 1)] : [node(i + 1, k), node(i, k + 1)];
      b.bar(a, c, 0.2, TIMBER_DEEP);
      b.bar(node(i, k), node(i, k + 1), 0.2, TIMBER_DEEP);
      // A strip of light in every bay.
      const [u0, u1, v] = [mix(...roof, (i + 0.4) / bays), mix(...roof, (i + 0.6) / bays), mix(v0, v1, (k + 0.5) / rows)];
      b.quad(p(u0, v, soffit - 0.06), p(u1, v, soffit - 0.06), p(u1, v + 0.2, soffit - 0.06), p(u0, v + 0.2, soffit - 0.06), DOWN, LIGHT);
    }
  }
  // Glass between the beams over the way in.
  for (const [a, c] of [[length - 20, length - 11.5], [length - 10, length - 1.5]]) {
    b.quad(p(a, 9, top + 0.05), p(c, 9, top + 0.05), p(c, v1 - 1.2, top + 0.05), p(a, v1 - 1.2, top + 0.05), UP, "#3d4a4c");
    for (let v = 10.5; v < v1 - 1.5; v += 2) b.quad(p(a, v, top + 0.09), p(c, v, top + 0.09), p(c, v + 0.25, top + 0.09), p(a, v + 0.25, top + 0.09), UP, "#a7b4ae");
  }
  for (const u of [annexM + 40, annexM + 125, annexM + 210]) mastOfLamps(b, f, u, 1.5, top);

  // The glass corner, a white maple leaf over its panes.
  panes([cornerFrom, cornerTo], -0.1, [FOOT_M, soffit], front, 1.8, GLASS_PALE);
  end(cornerTo, [-0.1, corner.deepM], [FOOT_M, soffit], f.along, GLASS_PALE);
  end(cornerFrom, [-0.1, corner.deepM], [first, soffit], minus(f.along), GLASS_PALE);
  wall([cornerFrom, cornerTo], corner.deepM, [FOOT_M, soffit], f.back, GLASS);
  for (let k = 0; k <= 4; k++) b.bar(p(cornerTo + 0.05, mix(0, corner.deepM, k / 4), 0), p(cornerTo + 0.05, mix(0, corner.deepM, k / 4), soffit), 0.07, MULLION);
  const middle = (cornerFrom + cornerTo) / 2;
  const leaf = [...LEAF, ...LEAF.slice(1, -1).reverse().map(([x, y]): Span => [-x, y])].map(([x, y]) => p(middle + x * 8.4, -0.2, 2.6 + y * 8.4));
  const heart = p(middle, -0.2, 2.6 + 0.42 * 8.4);
  leaf.forEach((point, i) => b.quad(heart, point, point, leaf[(i + 1) % leaf.length], front, "#dfe9e6"));

  // Balconies behind it, over the broad stair from the ground to the first floor.
  for (const y of [first, second]) {
    deck([cornerTo - 6, length - 3.5], [corner.deepM + 0.4, corner.deepM + 6.5], y);
    for (const side of [f.along, minus(f.along)]) end(length - 3.6, [corner.deepM + 0.4, corner.deepM + 6.5], [y, y + 1.05], side, RAIL);
  }
  const steps = 10;
  for (let i = 0; i < steps; i++) b.box(f, [cornerFrom, mix(cornerFrom + 3, length - 1, (i + 1) / steps)], [corner.deepM + 7, depth - 1], [FOOT_M, first * (1 - (i + 1) / (steps + 1))], WHITE);
  for (const v of [0.4, depth - 1]) post(p(length - 1, v + (v < 1 ? corner.deepM + 8 : 0), 0), p(length - 1, v + (v < 1 ? corner.deepM + 8 : 0), soffit));

  for (const [u0, u1] of stairs) {
    b.box(f, [u0, u1], [depth - 4, depth + 5], [FOOT_M, top - 1.6], WHITE, "#8c8f90");
    wall([u0 + 1, u1 - 1], depth + 5.05, [first, second], f.back, GLASS);
  }

  // Two floors of glass past the roof's end, with a terrace on top, and a lower wing before them.
  b.box(f, [0, annexM], [annex.v, depth], [FOOT_M, annex.topM], WHITE, "#5b6350");
  b.box(f, [0, annexM + 12], [0, annex.v + 0.1], [FOOT_M, first], WHITE, PAVING);
  rail([0, annexM], 0.3, first);
  panes([annexM - 9, annexM + 1], -0.05, [0.5, first - 0.6], front, 1.6);
  const [low, high]: Span[] = [[0.6, first - 0.4], [first + 0.2, annex.topM - 0.6]];
  panes([0, annexM - 11], -0.05, low, front, 2.2);
  panes([0, annexM], annex.v - 0.05, high, front, 2.2);
  for (const up of [low, high]) {
    end(-0.05, [annex.v + 0.4, depth - 0.4], up, minus(f.along), GLASS);
    for (let v = annex.v + 0.4; v < depth; v += 2.4) b.bar(p(-0.1, v, up[0]), p(-0.1, v, up[1]), 0.06, MULLION);
    panes([0.4, annexM], depth + 0.05, up, f.back, 2.2);
  }
  rail([0, annexM], annex.v + 0.2, annex.topM);
  for (const side of [f.along, minus(f.along)]) end(0.2, [annex.v, depth], [annex.topM, annex.railM], side, RAIL);
}

/** Three floodlights on a frame over the roof's edge. */
function mastOfLamps(b: Builder, f: Frame, u: number, v: number, roofM: number) {
  const p = f.at;
  for (const at of [u - 1.6, u, u + 1.6]) {
    b.bar(p(at, v, roofM), p(at, v, roofM + 3), 0.07, STEEL);
    b.box(f, [at - 0.6, at + 0.6], [v - 1.6, v + 0.2], [roofM + 3, roofM + 3.15], STEEL);
  }
}

/** One net for the dome's two, a strut as wide as both, or from the lap it is lost against the trees. */
const GEODESIC = { splits: 8, strutM: 0.62, color: "#f2f5f5", /** The dome is cut this far down, as a share of its radius. */ cut: -0.62 };

/** Fuller's dome for Expo 67: bare steel triangles, with the museum's floors on legs inside. */
export function biosphere(b: Builder, [x, y, z]: Point, radiusM: number, topM: number) {
  const { splits, strutM, color, cut } = GEODESIC;
  const middle = y + topM - radiusM;
  const golden = (1 + Math.sqrt(5)) / 2;
  const corners: Point[] = [[-1, golden, 0], [1, golden, 0], [-1, -golden, 0], [1, -golden, 0], [0, -1, golden], [0, 1, golden], [0, -1, -golden], [0, 1, -golden], [golden, 0, -1], [golden, 0, 1], [-golden, 0, -1], [-golden, 0, 1]];
  const faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const node = ([a, c, d]: number[], i: number, k: number): Point => {
    const at = [0, 1, 2].map((n) => (corners[a][n] * (splits - i - k) + corners[c][n] * i + corners[d][n] * k) / splits);
    const length = Math.hypot(...at);
    return at.map((value) => value / length) as Point;
  };
  const drawn = new Set<string>();
  const strut = (p: Point, q: Point) => {
    const key = [p, q].map((n) => n.map((value) => Math.round(value * 1e3)).join()).sort().join("|");
    if (drawn.has(key) || p[1] < cut || q[1] < cut) return;
    drawn.add(key);
    // Flat, and square to the way out: a tube this thin shows no sides.
    const [d, out] = [[0, 1, 2].map((n) => q[n] - p[n]), [0, 1, 2].map((n) => p[n] + q[n])];
    const across = [d[1] * out[2] - d[2] * out[1], d[2] * out[0] - d[0] * out[2], d[0] * out[1] - d[1] * out[0]];
    const half = strutM / 2 / Math.hypot(...across);
    const at = (n: Point, side: number): Point => [x + n[0] * radiusM + across[0] * half * side, middle + n[1] * radiusM + across[1] * half * side, z + n[2] * radiusM + across[2] * half * side];
    for (const side of [1, -1]) b.quad(at(p, -1), at(q, -1), at(q, 1), at(p, 1), out.map((value) => value * side) as Facing, color);
  };
  for (const face of faces) {
    for (let i = 0; i < splits; i++) {
      for (let k = 0; i + k < splits; k++) {
        const [p, q, r] = [node(face, i, k), node(face, i + 1, k), node(face, i, k + 1)];
        strut(p, q);
        strut(q, r);
        strut(r, p);
      }
    }
  }
  const f: Frame = { at: (u, v, up) => [x + u, y + up, z + v], along: [1, 0, 0], back: [0, 0, 1] };
  for (const [u, v, low, high, half] of [[-6, 4, 8, 12, 16], [4, -4, 14, 18, 14], [-2, 2, 20, 25, 11]]) b.box(f, [u - half, u + half], [v - half * 0.8, v + half * 0.8], [low, high], GLASS, PAVING);
  for (const [u, v] of [[-14, 10], [-14, -8], [8, 10], [12, -8], [0, 0]]) b.bar(f.at(u, v, FOOT_M), f.at(u, v, 21), 0.8, WHITE);
}

/** France's pavilion of Expo 67, now the casino: round floors behind upright fins that spread at the foot and at the crown. */
export function finnedDrum(b: Builder, [x, y, z]: Point, radiusM: number, heightM: number) {
  const fins = 84;
  const at = (turn: number, r: number, up: number): Point => [x + Math.sin(turn * 2 * Math.PI) * r, y + up, z - Math.cos(turn * 2 * Math.PI) * r];
  const facing = (turn: number, side = 1): Facing => [Math.sin(turn * 2 * Math.PI) * side, 0, -Math.cos(turn * 2 * Math.PI) * side];
  const sides = 36;
  const core = radiusM * 0.72;
  for (let i = 0; i < sides; i++) {
    const [t0, t1] = [i / sides, (i + 1) / sides];
    for (const [r, low, high, color] of [[core, FOOT_M, heightM * 0.86, "#76888e"], [core * 0.8, heightM * 0.86, heightM, WHITE]] as const) {
      b.quad(at(t0, r, low), at(t1, r, low), at(t1, r, high), at(t0, r, high), facing((t0 + t1) / 2), color);
      b.flat([at(t0, r, high), at(t1, r, high), at(0, 0, high)], UP, PAVING);
    }
    // White floors that show between the fins.
    for (const up of [0.16, 0.3, 0.44]) {
      const r = radiusM * 0.84;
      b.quad(at(t0, r, heightM * up), at(t1, r, heightM * up), at(t1, r, heightM * up + 0.9), at(t0, r, heightM * up + 0.9), facing((t0 + t1) / 2), WHITE);
      b.quad(at(t0, r, heightM * up + 0.9), at(t1, r, heightM * up + 0.9), at(t1, core, heightM * up + 0.9), at(t0, core, heightM * up + 0.9), UP, WHITE);
    }
  }
  for (let i = 0; i < fins; i++) {
    const turn = i / fins;
    const edge = [[1, 0.06], [0.87, 0.36], [0.86, 0.62], [0.96, 0.92]].map(([r, up]) => [r * radiusM, up * heightM]);
    for (let k = 1; k < edge.length; k++) {
      const [[r0, y0], [r1, y1]] = [edge[k - 1], edge[k]];
      const deep = [k - 1, k].map((at) => [3.2, 1.8, 1.6, 2.6][at]);
      for (const side of [1, -1]) b.quad(at(turn, r0 - deep[0], y0), at(turn, r0, y0), at(turn, r1, y1), at(turn, r1 - deep[1], y1), facing(turn + 0.25, side), "#dfe2e2");
    }
  }
}

/** Québec's pavilion beside it: gold glass in white frames, leaning in, over an open foot. */
export function glassHall(b: Builder, f: Frame, length: number, depth: number, { heightM, footM, leanM, glass, frame, panesM }: GlassHall) {
  const p = f.at;
  const corner = (u: 0 | 1, v: 0 | 1, up: number): Point => {
    const inM = (leanM * Math.max(0, up)) / heightM;
    return p(u ? length - inM : inM, v ? depth - inM : inM, up);
  };
  for (const [a, c, side, wide] of [[[0, 0], [1, 0], minus(f.back), length], [[1, 0], [1, 1], f.along, depth], [[1, 1], [0, 1], f.back, length], [[0, 1], [0, 0], minus(f.along), depth]] as [[0 | 1, 0 | 1], [0 | 1, 0 | 1], Facing, number][]) {
    b.quad(corner(...a, FOOT_M), corner(...c, FOOT_M), corner(...c, footM), corner(...a, footM), side, DARK);
    b.quad(corner(...a, footM), corner(...c, footM), corner(...c, heightM), corner(...a, heightM), side, glass);
    const at = (s: number, up: number): Point => {
      const [q, r] = [corner(...a, up), corner(...c, up)];
      return [mix(q[0], r[0], s) + side[0] * 0.1, q[1], mix(q[2], r[2], s) + side[2] * 0.1];
    };
    const count = Math.round(wide / panesM);
    for (let i = 0; i <= count; i++) {
      // The corners are broad white bands.
      const [half, foot] = i % count ? [0.12, footM] : [1.3, 0];
      const [s0, s1] = [Math.max(0, i / count - half / wide), Math.min(1, i / count + half / wide)];
      b.quad(at(s0, foot), at(s1, foot), at(s1, heightM), at(s0, heightM), side, frame);
    }
  }
  b.quad(corner(0, 0, heightM), corner(1, 0, heightM), corner(1, 1, heightM), corner(0, 1, heightM), UP, "#8f918f");
  b.box(f, [length * 0.2, length * 0.8], [depth * 0.2, depth * 0.8], [heightM, heightM + 3.2], WHITE, "#8f918f");
}

export interface GlassHall {
  heightM: number;
  /** Where the glass starts. */
  footM: number;
  /** How far in the top of each wall is. */
  leanM: number;
  glass: string;
  frame: string;
  panesM: number;
}

export interface Suites {
  /** Its decks over the ground, the lowest first. */
  decksM: number[];
  /** To the eaves, and what the ridge adds. */
  heightM: number;
  ridgeM: number;
}

/** Decks on scaffolding, open to the road, under one white tent. */
export function suites(b: Builder, f: Frame, length: number, depth: number, { decksM, heightM, ridgeM }: Suites) {
  const p = f.at;
  const front = minus(f.back);
  const top = heightM + ridgeM;
  const bays = Math.max(1, Math.round(length / 5));
  const deckTo = depth - 0.3;
  for (const y of decksM) {
    b.box(f, [0.1, length - 0.1], [0, deckTo], [y - 0.4, y], DARK, "#8d8f8e");
    b.quad(p(0, 0, y - 0.4), p(length, 0, y - 0.4), p(length, deckTo, y - 0.4), p(0, deckTo, y - 0.4), DOWN, DARK);
    for (const side of [front, f.back]) b.quad(p(0, 0.1, y), p(length, 0.1, y), p(length, 0.1, y + 1.05), p(0, 0.1, y + 1.05), side, "#54585c");
    b.quad(p(0, depth * 0.62, y), p(length, depth * 0.62, y), p(length, depth * 0.62, y + 2.6), p(0, depth * 0.62, y + 2.6), front, "#4a4d50");
  }
  b.quad(p(0, 0.6, FOOT_M), p(length, 0.6, FOOT_M), p(length, 0.6, decksM[0]), p(0, 0.6, decksM[0]), front, "#3a3d40");
  b.quad(p(0, depth, FOOT_M), p(length, depth, FOOT_M), p(length, depth, heightM), p(0, depth, heightM), f.back, WHITE);
  for (let i = 0; i <= bays; i++) {
    const u = (i / bays) * length;
    b.bar(p(u, 0.05, 0), p(u, 0.05, heightM), 0.09, STEEL);
  }
  for (const [v0, v1, y0, y1] of [[-0.6, depth / 2, heightM, top], [depth / 2, depth + 0.4, top, heightM]]) {
    b.quad(p(-0.3, v0, y0), p(length + 0.3, v0, y0), p(length + 0.3, v1, y1), p(-0.3, v1, y1), UP, SKIN);
    b.quad(p(-0.3, v0, y0 - 0.1), p(length + 0.3, v0, y0 - 0.1), p(length + 0.3, v1, y1 - 0.1), p(-0.3, v1, y1 - 0.1), DOWN, "#c9c9c4");
  }
  for (const [u, side] of [[0, minus(f.along)], [length, f.along]] as const) {
    b.quad(p(u, 0, heightM), p(u, depth, heightM), p(u, depth / 2, top), p(u, depth / 2, top), side, WHITE);
    b.quad(p(u, depth * 0.4, FOOT_M), p(u, depth, FOOT_M), p(u, depth, heightM), p(u, depth * 0.4, heightM), side, WHITE);
  }
}

export interface PyramidRoof {
  /** Bays along the front and into the depth. */
  bays: [number, number];
  heightM: number;
  /** On the roof: a pyramid, and a white screen on its edge toward the front, `at` metres along and in. */
  screen?: { at: Span; halfM: number; topM: number };
}

/** A flat white roof on columns that open into upside-down pyramids, glass between the columns. */
export function pyramidRoof(b: Builder, f: Frame, length: number, depth: number, { bays: [along, deep], heightM, screen }: PyramidRoof) {
  const p = f.at;
  const [du, dv] = [length / along, depth / deep];
  const soffit = heightM - 1.05;
  const capital = soffit - 2.1;
  b.box(f, [0, length], [0, depth], [soffit, heightM], "#eceded", "#f1f2f0");

  for (let i = 0; i < along; i++) {
    for (let k = 0; k < deep; k++) {
      // Only the outer row stands clear of the glass.
      if (i > 0 && i < along - 1 && k > 0 && k < deep - 1) continue;
      const [u, v] = [(i + 0.5) * du, (k + 0.5) * dv];
      const rim: Span[] = [[i * du, k * dv], [(i + 1) * du, k * dv], [(i + 1) * du, (k + 1) * dv], [i * du, (k + 1) * dv]];
      const facing = [minus(f.back), f.along, f.back, minus(f.along)];
      rim.forEach(([u0, v0], side) => {
        const [u1, v1] = rim[(side + 1) % 4];
        b.quad(p(u0, v0, soffit), p(u1, v1, soffit), p(u, v, capital), p(u, v, capital), facing[side], "#f3edda");
      });
    }
  }

  const glaze = (from: Span, to: Span, count: number, side: Facing) => {
    const at = (t: number, y: number, proud = 0): Point => {
      const [x, h, z] = p(mix(from[0], to[0], t), mix(from[1], to[1], t), y);
      return [x + side[0] * proud, h, z + side[2] * proud];
    };
    const halfM = 0.07 / Math.hypot(to[0] - from[0], to[1] - from[1]);
    const strip = (t: number, top: number, wide: number) =>
      b.quad(at(t - halfM * wide, FOOT_M, 0.05), at(t + halfM * wide, FOOT_M, 0.05), at(t + halfM * wide, top, 0.05), at(t - halfM * wide, top, 0.05), side, "#55534f");
    for (let i = 0; i < count; i++) {
      const [t0, t1] = [i / count, (i + 1) / count];
      b.quad(at(t0, FOOT_M), at(t1, FOOT_M), at(t1, capital), at(t0, capital), side, "#5d6f76");
      b.quad(at(t0, capital), at(t1, capital), at((t0 + t1) / 2, soffit), at((t0 + t1) / 2, soffit), side, "#5d6f76");
      for (const k of [1, 2]) strip(mix(t0, t1, k / 3), mix(capital, soffit, 2 / 3), 1);
    }
    for (let i = 0; i <= count; i++) strip(i / count, capital, 2.2);
    b.quad(at(0, 2.3, 0.04), at(1, 2.3, 0.04), at(1, 2.45, 0.04), at(0, 2.45, 0.04), side, "#55534f");
  };
  const [u0, u1, v0, v1] = [du / 2, length - du / 2, dv / 2, depth - dv / 2];
  glaze([u0, v0], [u1, v0], along - 1, minus(f.back));
  glaze([u0, v1], [u1, v1], along - 1, f.back);
  glaze([u0, v0], [u0, v1], deep - 1, minus(f.along));
  glaze([u1, v0], [u1, v1], deep - 1, f.along);

  if (!screen) return;
  const { at: [u, v], halfM, topM } = screen;
  const eaves = heightM + 2.6;
  b.box(f, [u - halfM - 3, u + halfM + 3], [v - halfM - 2, v + halfM + 3], [heightM, eaves], "#e4e5e3", "#eeefed");
  const [a, z, front, back] = [u - halfM, u + halfM, v - halfM, v + halfM];
  const tip = p(u, v, mix(eaves, topM, 0.5));
  b.quad(p(a, front, eaves), p(z, front, eaves), p(z, front, topM), p(a, front, topM), minus(f.back), "#dcdedf");
  b.quad(p(a, front, topM), p(z, front, topM), tip, tip, UP, "#f1f2f0");
  b.quad(p(a, front, eaves), p(a, front, topM), tip, tip, minus(f.along), "#e4e5e3");
  b.quad(p(z, front, eaves), p(z, front, topM), tip, tip, f.along, "#e4e5e3");
  b.quad(p(a, front, eaves), p(a, back, eaves), tip, tip, minus(f.along), "#e4e5e3");
  b.quad(p(z, front, eaves), p(z, back, eaves), tip, tip, f.along, "#e4e5e3");
  b.quad(p(a, back, eaves), p(z, back, eaves), tip, tip, f.back, "#e4e5e3");
}
