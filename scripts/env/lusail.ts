/** What stands beside Lusail's lap and nowhere else. Where each size is from: docs/lusail-sources.md. */

import type { Builder, Frame } from "./landmarks";

type Point = [number, number, number];
type Facing = [number, number, number];

const UP: Facing = [0, 1, 0];
const DOWN: Facing = [0, -1, 0];
const minus = ([x, y, z]: Facing): Facing => [-x, -y, -z];

/** Below its floor, so that no slope of the ground shows a gap. */
const FOOT_M = -3;

const STONE = "#dccfb4";
const STONE_DARK = "#c3b496";
const WHITE = "#f3f2ee";
const SOFFIT = "#d2d0ca";
const GLASS = "#3b4850";
const RAIL = "#90a2a8";
const PANELS = "#474c55";
const LAWN = "#5f6a3c";
const MAROON = "#7c1739";
const SCREEN = "#2a2333";
const CONCRETE = "#aba497";
const STEEL = "#c9ccce";
const YELLOW = "#f3c410";
const RED = "#c8102e";

/** Floors of the pit building, and how far its slabs reach out over the garages. */
const PIT = { doorsM: 4.55, slab1: [4.55, 5.4], slab2: [9.3, 10], roof: [13.9, 14.7], reachM: 2.9, wallM: 2.2, columnEveryM: 7.5 };
/** Its rooms on the top floor stand forward in pavilions: from and to, metres from the pit entry's end. */
const PAVILIONS = [[0, 80], [104, 134], [158, 188], [221, 252], [275, 306.5], [330, 343]];
/** Between them the roof ends this far back. */
const RECESS_M = 5.3;
/** The rest is a roof on splayed columns, open all round, with a stair winding up through a hole in it. */
const OPEN = { fromM: 343, stairM: 363, stairV: 10.6, hole: [360, 384], holeV: [2, 16] };
const SCREENS = [66, 174, 238, 346];
const DOORS = { fromM: 46, count: 50, toM: 406.3, pierM: 1.2 };

/** Garages under two floors of terraces. `teams` are the stretches the pit lane draws the garages of. */
export function pitBuilding(b: Builder, f: Frame, length: number, depth: number, teams: [number, number][]) {
  const p = f.at;
  const front = minus(f.back);
  const isTeam = (u: number) => teams.some(([from, to]) => u > from && u < to);
  const { doorsM, slab1, slab2, roof, reachM, wallM, columnEveryM } = PIT;

  b.box(f, [0, length], [wallM, depth], [FOOT_M, slab1[0]], STONE);
  b.box(f, [0, length], [-0.35, wallM], [FOOT_M, 0.04], CONCRETE);
  // The control rooms at the entry's end are deeper than the rest, and glass at the foot.
  b.box(f, [0, 37], [depth, depth + 5], [FOOT_M, roof[1]], STONE, LAWN);
  b.quad(p(1, wallM - 0.05, 0.2), p(DOORS.fromM - 1, wallM - 0.05, 0.2), p(DOORS.fromM - 1, wallM - 0.05, 4), p(1, wallM - 0.05, 4), front, GLASS);
  const doorM = (DOORS.toM - DOORS.fromM) / DOORS.count;
  for (let i = 0; i < DOORS.count; i++) {
    const [u0, u1] = [DOORS.fromM + i * doorM, DOORS.fromM + (i + 1) * doorM];
    b.quad(p(u0 + 1, depth + 0.05, 0), p(u1 - 1, depth + 0.05, 0), p(u1 - 1, depth + 0.05, 3.4), p(u0 + 1, depth + 0.05, 3.4), f.back, i % 4 ? WHITE : GLASS);
    if (isTeam((u0 + u1) / 2)) continue;
    b.box(f, [u0, u1], [0, wallM], [3.4, doorsM], SCREEN);
    b.box(f, [u0, u0 + DOORS.pierM / 2], [0, wallM], [FOOT_M, 3.4], STONE_DARK);
    b.box(f, [u1 - DOORS.pierM / 2, u1], [0, wallM], [FOOT_M, 3.4], STONE_DARK);
    // A white roller door with a row of windows across it.
    for (const [y0, y1, color] of [[0, 1.5, WHITE], [1.5, 2, GLASS], [2, 3.4, WHITE]] as const) {
      const [a, c] = [u0 + DOORS.pierM / 2, u1 - DOORS.pierM / 2];
      b.quad(p(a, 0.6, y0), p(c, 0.6, y0), p(c, 0.6, y1), p(a, 0.6, y1), front, color);
    }
  }

  const slab = (from: number, to: number, v0: number, v1: number, [y0, y1]: number[], top = WHITE) => {
    b.quad(p(from, v0, y1), p(to, v0, y1), p(to, v1, y1), p(from, v1, y1), UP, top);
    b.quad(p(from, v0, y0), p(to, v0, y0), p(to, v1, y0), p(from, v1, y0), DOWN, SOFFIT);
    b.quad(p(from, v0, y0), p(to, v0, y0), p(to, v0, y1), p(from, v0, y1), front, WHITE);
    b.quad(p(from, v1, y0), p(to, v1, y0), p(to, v1, y1), p(from, v1, y1), f.back, WHITE);
    b.quad(p(from, v0, y0), p(from, v1, y0), p(from, v1, y1), p(from, v0, y1), minus(f.along), WHITE);
    b.quad(p(to, v0, y0), p(to, v1, y0), p(to, v1, y1), p(to, v0, y1), f.along, WHITE);
  };
  slab(0, length, -reachM, depth, slab1);
  slab(0, length, -reachM, depth, slab2);
  const rail = (from: number, to: number, v: number, y: number, color: string) => {
    for (const side of [front, f.back]) b.quad(p(from, v, y), p(to, v, y), p(to, v, y + 1.05), p(from, v, y + 1.05), side, color);
  };
  rail(0, length, -reachM, slab1[1], YELLOW);
  for (let u = 4; u < length - 4; u += 7) b.quad(p(u, -reachM - 0.12, 5.65), p(u + 2.9, -reachM - 0.12, 5.65), p(u + 3.1, -reachM - 0.12, 6.2), p(u + 0.2, -reachM - 0.12, 6.2), front, RED);
  rail(0, length, -reachM, slab2[1], RAIL);

  const { fromM } = OPEN;
  const rooms = (from: number, to: number, v: number, y0: number, y1: number) => {
    b.quad(p(from, v, y0), p(to, v, y0), p(to, v, y1), p(from, v, y1), front, GLASS);
    b.quad(p(from, v, y0), p(from, depth, y0), p(from, depth, y1), p(from, v, y1), minus(f.along), GLASS);
    b.quad(p(to, v, y0), p(to, depth, y0), p(to, depth, y1), p(to, v, y1), f.along, STONE);
  };
  rooms(0, fromM, 1.6, slab1[1], slab2[0]);
  // The side to the paddock: stone, with long windows and a terrace.
  for (const [y0, y1] of [[slab1[1], slab2[0]], [slab2[1], roof[0]]]) {
    b.quad(p(0, depth - 0.6, y0), p(fromM, depth - 0.6, y0), p(fromM, depth - 0.6, y1), p(0, depth - 0.6, y1), f.back, STONE);
    for (let u = 44; u < fromM - 16; u += 22) b.quad(p(u, depth - 0.45, y0 + 0.9), p(u + 13, depth - 0.45, y0 + 0.9), p(u + 13, depth - 0.45, y1 - 0.6), p(u, depth - 0.45, y1 - 0.6), f.back, GLASS);
  }

  const lid = roof[1] + 0.15;
  const strip = (from: number, to: number, v0: number, v1: number, color: string) => b.quad(p(from, v0, lid), p(to, v0, lid), p(to, v1, lid), p(from, v1, lid), UP, color);
  PAVILIONS.forEach(([from, to], i) => {
    rooms(from, to, 2.4, slab2[1], roof[0]);
    slab(from, to, -reachM, depth, roof);
    strip(from + 0.8, to - 0.8, -reachM + 0.8, 1.6, PANELS);
    strip(from + 0.8, to - 0.8, 2.4, 14, LAWN);
    strip(from + 0.8, to - 0.8, 14.8, depth - 1.8, PANELS);
    const next = PAVILIONS[i + 1]?.[0];
    if (!next) return;
    rooms(to, next, RECESS_M + 2, slab2[1], roof[0]);
    slab(to, next, RECESS_M, depth, roof);
    strip(to, next, RECESS_M + 0.8, 14, LAWN);
    strip(to, next, 14.8, depth - 1.8, PANELS);
    slab(to + 5, next - 0.5, -0.8, 2.6, [12.2, 12.6]);
  });
  for (let u = columnEveryM / 2; u < fromM; u += columnEveryM) {
    b.bar(p(u, -1.4, slab1[1]), p(u, -1.4, slab2[0]), 0.36, WHITE);
    if (PAVILIONS.some(([from, to]) => u > from + 1 && u < to - 1)) b.bar(p(u, -1.4, slab2[1]), p(u, -1.4, roof[0]), 0.36, WHITE);
  }
  for (const u of SCREENS) {
    b.box(f, [u, u + 10.5], [-0.6, 0.4], [roof[1], roof[1] + 6.2], "#22252a");
    b.quad(p(u + 0.4, -0.8, roof[1] + 0.7), p(u + 10.1, -0.8, roof[1] + 0.7), p(u + 10.1, -0.8, roof[1] + 5.9), p(u + 0.4, -0.8, roof[1] + 5.9), front, MAROON);
  }

  // The open end.
  const [h0, h1] = OPEN.hole;
  const [hv0, hv1] = OPEN.holeV;
  const reach = (u: number) => (u > 367 && u < 391 ? reachM + 3.5 : reachM);
  for (const [from, to, v0, v1] of [[fromM, h0, -reachM, depth], [h0, h1, -reach(370), hv0], [h0, h1, hv1, depth], [h1, 391, -reach(385), depth], [397, 403, 0, depth]]) slab(from, to, v0, v1, roof);
  slab(391, 397, depth - 2, depth, roof);
  for (const [y0, y1] of [[slab1[1], slab2[0]], [slab2[1], roof[0]]]) {
    for (const v of [-1.4, 9.5, depth - 2]) {
      for (let u = fromM + 7; u < 392; u += 13) {
        if (v === 9.5 && Math.abs(u - OPEN.stairM) < 7) continue;
        for (const lean of [-2.4, 2.4]) b.bar(p(u, v, y0), p(u + lean, v, y1), 0.34, WHITE);
      }
    }
    b.box(f, [398, 403], [3, depth - 3], [y0, y1], STONE);
  }
  helix(b, f, { u: OPEN.stairM, v: OPEN.stairV, inner: 1.7, outer: 3.9, from: slab1[1], to: roof[1], turns: 1.6, start: 0, wallM: 1.2, color: WHITE });
}

interface Helix {
  u: number; v: number; inner: number; outer: number; from: number; to: number; turns: number;
  /** Where it starts, in turns round from straight along. */
  start: number;
  /** Its parapets' height. */
  wallM: number; color: string;
}

/** A ramp wound round a well, with a wall on either side of it. */
function helix(b: Builder, f: Frame, { u, v, inner, outer, from, to, turns, start, wallM, color }: Helix) {
  const steps = Math.ceil(Math.abs(turns) * 18);
  const at = (i: number, r: number, up: number): Point => {
    const angle = 2 * Math.PI * (start + (turns * i) / steps);
    return f.at(u + Math.cos(angle) * r, v + Math.sin(angle) * r, from + ((to - from) * i) / steps + up);
  };
  for (let i = 0; i < steps; i++) {
    const out = at(i, outer, 0).map((value, axis) => value - at(i, 0, 0)[axis]) as Facing;
    b.quad(at(i, inner, 0), at(i + 1, inner, 0), at(i + 1, outer, 0), at(i, outer, 0), UP, SOFFIT);
    b.quad(at(i, inner, -0.4), at(i + 1, inner, -0.4), at(i + 1, outer, -0.4), at(i, outer, -0.4), DOWN, SOFFIT);
    b.quad(at(i, outer, -0.4), at(i + 1, outer, -0.4), at(i + 1, outer, wallM), at(i, outer, wallM), out, color);
    b.quad(at(i, outer - 0.25, 0), at(i + 1, outer - 0.25, 0), at(i + 1, outer - 0.25, wallM), at(i, outer - 0.25, wallM), minus(out), color);
    b.quad(at(i, inner, -0.4), at(i + 1, inner, -0.4), at(i + 1, inner, wallM), at(i, inner, wallM), minus(out), color);
    b.quad(at(i, outer - 0.25, wallM), at(i + 1, outer - 0.25, wallM), at(i + 1, outer, wallM), at(i, outer, wallM), UP, color);
  }
}

const STAND = { footM: 2.2, topM: 11.2, roofFrontM: 5.4, roof: [15.6, 13.9], rows: 16, frameEveryM: 13.9, seats: ["#ece9ea", "#e4e0e2", "#d9b26a", "#ebe8ea", "#8d5470"] };
/** Its ramps stand this far behind the front row. */
const RAMP = { behindM: 36.5, outerM: 11, innerM: 4.6, turns: 2.75, deckM: 9 };

/** The main grandstand under one cream roof, and the ramps wound up behind it at `ramps`, each turned the way of its sign. */
export function longStand(b: Builder, f: Frame, length: number, depth: number, ramps: number[]) {
  const p = f.at;
  const front = minus(f.back);
  const { footM, topM, rows, seats, roof, roofFrontM, frameEveryM } = STAND;
  const back = depth - 3;
  b.quad(p(0, 0, FOOT_M), p(length, 0, FOOT_M), p(length, 0, footM + 0.9), p(0, 0, footM + 0.9), front, WHITE);
  b.quad(p(0, 0, footM + 0.9), p(length, 0, footM + 0.9), p(length, 0.3, footM + 0.9), p(0, 0.3, footM + 0.9), UP, WHITE);
  for (let row = 0; row < rows; row++) {
    const [v0, v1] = [row, row + 1].map((i) => 1.4 + ((back - 1.4) * i) / rows);
    const [y0, y1] = [row, row + 1].map((i) => footM + ((topM - footM) * i) / rows);
    // Seats of several colours strewn about: a block of the row takes one of them.
    const blocks = Math.round(length / 26);
    for (let k = 0; k < blocks; k++) {
      const [u0, u1] = [(k / blocks) * length, ((k + 0.965) / blocks) * length];
      const color = seats[(row * 3 + k * 7 + ((row * k) % 4)) % seats.length];
      b.quad(p(u0, v0, y0), p(u1, v0, y0), p(u1, v0, y1), p(u0, v0, y1), front, color);
      b.quad(p(u0, v0, y1), p(u1, v0, y1), p(u1, v1, y1), p(u0, v1, y1), UP, color);
      b.quad(p(u1, v0, y0), p(((k + 1) / blocks) * length, v0, y0), p(((k + 1) / blocks) * length, v1, y1), p(u1, v1, y1), [front[0], 1, front[2]], SOFFIT);
    }
    for (const [u, side] of [[0, minus(f.along)], [length, f.along]] as const) b.quad(p(u, v0, FOOT_M), p(u, v1, FOOT_M), p(u, v1, y1), p(u, v0, y1), side, STONE);
  }
  b.box(f, [0, length], [back, depth - 0.8], [FOOT_M, topM - 1.6], STONE);
  b.box(f, [2, length - 2], [back, depth - 0.8], [topM - 1.6, roof[1] - 0.6], GLASS);
  const roofAt = (v: number) => roof[0] + ((roof[1] - roof[0]) * (v - roofFrontM)) / (depth - roofFrontM);
  const [r0, r1] = [roofAt(roofFrontM), roofAt(depth)];
  // Its sheets run lengthwise, one a shade off the next.
  const sheets = 8;
  for (let i = 0; i < sheets; i++) {
    const [v0, v1] = [i, i + 1].map((k) => roofFrontM + ((depth - roofFrontM) * k) / sheets);
    b.quad(p(0, v0, roofAt(v0)), p(length, v0, roofAt(v0)), p(length, v1, roofAt(v1)), p(0, v1, roofAt(v1)), UP, i % 2 ? "#e9e3cb" : "#e0d9be");
  }
  b.quad(p(0, roofFrontM, r0 - 0.7), p(length, roofFrontM, r0 - 0.7), p(length, depth, r1 - 0.7), p(0, depth, r1 - 0.7), DOWN, SOFFIT);
  b.quad(p(0, roofFrontM, r0 - 0.7), p(length, roofFrontM, r0 - 0.7), p(length, roofFrontM, r0), p(0, roofFrontM, r0), front, WHITE);
  b.quad(p(0, depth, r1 - 0.7), p(length, depth, r1 - 0.7), p(length, depth, r1), p(0, depth, r1), f.back, WHITE);
  for (const [u, side] of [[0, minus(f.along)], [length, f.along]] as const) b.quad(p(u, roofFrontM, r0 - 0.7), p(u, depth, r1 - 0.7), p(u, depth, r1), p(u, roofFrontM, r0), side, WHITE);
  const frames = Math.round(length / frameEveryM);
  for (let i = 0; i <= frames; i++) {
    const u = Math.min(length - 0.4, Math.max(0.4, (i / frames) * length));
    b.bar(p(u, depth, FOOT_M), p(u, depth, r1 - 0.7), 0.28, WHITE);
    b.bar(p(u, back, topM - 1.6), p(u, roofFrontM + 3, r0 - 1), 0.18, WHITE);
  }

  for (const ramp of ramps) {
    const [u, way] = [Math.abs(ramp), Math.sign(ramp)];
    const { behindM, outerM, innerM, turns, deckM } = RAMP;
    // It arrives beside the well, where the bridge to the stand leaves it.
    helix(b, f, { u, v: behindM, inner: innerM, outer: outerM, from: 0, to: deckM, turns: way * turns, start: (way > 0 ? 0.5 : 0) - way * turns, wallM: 1.15, color: WHITE });
    const lane = u - way * ((innerM + outerM) / 2);
    b.box(f, [lane - 2.9, lane + 2.9], [depth - 0.5, behindM], [deckM - 0.4, deckM], WHITE, SOFFIT);
    for (const side of [-2.9, 2.65]) b.box(f, [lane + side, lane + side + 0.25], [depth - 0.5, behindM], [deckM, deckM + 1.15], WHITE);
    b.bar(p(u, behindM, 0), p(u, behindM, deckM + 9), 0.3, WHITE);
    for (let k = 0; k < 4; k++) {
      const [c, s] = [Math.cos((k * Math.PI) / 2), Math.sin((k * Math.PI) / 2)];
      b.bar(p(u, behindM, deckM + 8.4), p(u + c * outerM, behindM + s * outerM, deckM + 1.2), 0.12, WHITE);
      b.bar(p(u + c * (outerM + 0.4), behindM + s * (outerM + 0.4), 0), p(u + c * (outerM + 0.4), behindM + s * (outerM + 0.4), deckM + 1.2), 0.2, WHITE);
    }
  }
}

/** A tree of the ramps' roof stands this far in from its edge; its bars end here, in bays along and in shares of the width. */
const TREE_IN_M = 1.4;
const ROOF_FAN: [number, number][] = [[-0.5, 0], [-0.25, 0], [0.25, 0], [0.5, 0], [-0.5, 0.5], [-0.25, 0.75], [0, 0.6], [0.25, 0.75], [0.5, 0.5]];

/** Not a word of it is random: the same bars on every bake. */
const chance = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** A flat round roof of white bars, woven as a thornbush, on a trunk that forks. */
export function latticeTree(b: Builder, f: Frame, radius: number, height: number) {
  const sides = Math.max(16, Math.round(radius));
  const p = (angle: number, r: number, y: number): Point => f.at(Math.cos(angle) * r, Math.sin(angle) * r, y);
  const deep = radius > 20 ? 1.4 : 0.6;
  for (let k = 0; k < sides; k++) {
    const [a0, a1] = [(k / sides) * 2 * Math.PI, ((k + 1) / sides) * 2 * Math.PI];
    const [o, c] = [p((a0 + a1) / 2, 1, 0), p(0, 0, 0)];
    const out: Facing = [o[0] - c[0], 0, o[2] - c[2]];
    const inner = radius - deep * 0.8;
    b.quad(p(a0, radius, height - deep), p(a1, radius, height - deep), p(a1, radius, height), p(a0, radius, height), out, WHITE);
    b.quad(p(a0, inner, height - deep), p(a1, inner, height - deep), p(a1, inner, height), p(a0, inner, height), minus(out), WHITE);
    b.quad(p(a0, inner, height), p(a1, inner, height), p(a1, radius, height), p(a0, radius, height), UP, WHITE);
    b.quad(p(a0, inner, height - deep), p(a1, inner, height - deep), p(a1, radius, height - deep), p(a0, radius, height - deep), DOWN, SOFFIT);
  }
  // Knots on rings, each a little off its place, tied to the next on its ring and to the nearest further in.
  const rings = Math.max(3, Math.round(radius / 5.5));
  const thick = radius > 20 ? 0.24 : 0.13;
  let seed = Math.round(radius * 10);
  let inner: Point[] = [p(0, 0, height - deep / 2)];
  for (let ring = 1; ring <= rings; ring++) {
    const count = ring * 6;
    const outer = Array.from({ length: count }, (_, k) => {
      const [turn, reach] = ring === rings ? [0, radius - 0.3] : [chance(seed++) - 0.5, (radius * (ring + 0.55 * (chance(seed++) - 0.5))) / rings];
      return p(((k + 0.6 * turn) / count) * 2 * Math.PI, reach, height - deep / 2);
    });
    outer.forEach((knot, k) => {
      if (ring < rings) b.bar(knot, outer[(k + 1) % count], thick, WHITE);
      b.bar(knot, inner[Math.round((k / count) * inner.length) % inner.length], thick, WHITE);
    });
    inner = outer;
  }
  const fork = height * 0.52;
  const trunk = radius > 20 ? 0.6 : 0.4;
  b.bar(p(0, 0, FOOT_M), p(0, 0, fork), trunk, WHITE);
  for (let k = 0; k < 5; k++) b.bar(p(0, 0, fork - 0.5), p((k / 5) * 2 * Math.PI + 0.3, radius * 0.5, height - deep), trunk * 0.6, WHITE);
}

/** A flat roof of white bars over a ramp, on trees that stand in pairs on its two walls. */
export function latticeRoof(b: Builder, f: Frame, length: number, depth: number, height: number, pairs: number) {
  const p = f.at;
  const bay = length / pairs;
  for (const v of [0, depth]) b.bar(p(0, v, height), p(length, v, height), 0.2, WHITE);
  for (let k = 0; k <= pairs; k++) b.bar(p(k * bay, 0, height), p(k * bay, depth, height), 0.2, WHITE);
  for (let k = 0; k < pairs; k++) {
    const u = (k + 0.5) * bay;
    for (const [wall, inward] of [[0, 1], [depth, -1]]) {
      const v = wall + inward * TREE_IN_M;
      const crown = height - 0.5;
      b.bar(p(u, v, FOOT_M), p(u, v, crown), 0.34, WHITE);
      for (const [along, across] of ROOF_FAN) {
        const knot = p(u + along * bay, wall + inward * across * depth, height);
        b.bar(p(u, v, crown), knot, 0.13, WHITE);
        b.bar(p(u, v, height * 0.55), p(u + along * bay * 0.45, v + (inward * across * depth - inward * TREE_IN_M) * 0.45, crown), 0.1, WHITE);
      }
    }
  }
}

/** Lamps in rows on a crossed head, over a tapering pole. It faces against `f.back`. */
export function lightMast(b: Builder, f: Frame, height: number) {
  const front = minus(f.back);
  const sides: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  sides.forEach(([u0, v0], k) => {
    const [u1, v1] = sides[(k + 1) % 4];
    const out = [0, 1, 2].map((i) => f.along[i] * (u0 + u1) + f.back[i] * (v0 + v1)) as Facing;
    b.quad(f.at(u0 * 0.38, v0 * 0.38, FOOT_M), f.at(u1 * 0.38, v1 * 0.38, FOOT_M), f.at(u1 * 0.17, v1 * 0.17, height), f.at(u0 * 0.17, v0 * 0.17, height), out, STEEL);
  });
  const rows = height > 28 ? 4 : 3;
  for (let row = 0; row < rows; row++) {
    const y = height - 0.3 - row * 1.05;
    const half = rows === 4 ? 3 : 2.4;
    // Tilted to the road: the face, its back and the sheet over it.
    const [low, high] = [[-0.55, y - 0.35], [-0.25, y + 0.35]];
    const face = [f.at(-half, low[0], low[1]), f.at(half, low[0], low[1]), f.at(half, high[0], high[1]), f.at(-half, high[0], high[1])] as const;
    b.quad(...face, front, "#fbfaf2");
    b.quad(...face, f.back, "#7b8085");
  }
}

/** The teams' houses behind the pits: rooms with a garden on the roof, and yards between them. */
export function teamHouses(b: Builder, f: Frame, length: number, depth: number, count: number) {
  const p = f.at;
  const front = minus(f.back);
  const top = 8.6;
  const deep = 9;
  b.box(f, [0, length], [1.5, deep], [FOOT_M, 4], GLASS);
  b.box(f, [0, length], [0, deep], [4, top], STONE);
  b.box(f, [0, length], [0, deep], [top, top + 0.7], WHITE, PANELS);
  const pitch = length / count;
  for (let i = 0; i < count; i++) {
    const u = i * pitch;
    const wide = pitch - 4.2;
    b.quad(p(u + 2, -0.15, 4.6), p(u + pitch - 2, -0.15, 4.6), p(u + pitch - 2, -0.15, 8), p(u + 2, -0.15, 8), front, i % 2 ? SCREEN : MAROON);
    b.box(f, [u, u + wide], [deep, depth], [FOOT_M, top], STONE, WHITE);
    b.box(f, [u + 1.4, u + wide - 1.4], [deep + 1, depth - 4.5], [top, top + 0.5], STONE_DARK, LAWN);
    b.quad(p(u + 1.5, depth + 0.05, 0), p(u + wide - 1.5, depth + 0.05, 0), p(u + wide - 1.5, depth + 0.05, 3), p(u + 1.5, depth + 0.05, 3), f.back, GLASS);
  }
}

/** The way into the paddock: a broad white roof on splayed columns over two flights of stairs, and the deck on to the pits. */
export function paddockGate(b: Builder, f: Frame, length: number, depth: number) {
  const p = f.at;
  b.box(f, [0, length], [0, depth], [7.6, 9], WHITE);
  for (let v = 4; v < depth; v += 9) {
    for (const u of [0.8, length - 0.8]) for (const lean of [-2.2, 2.2]) b.bar(p(u, v, 0), p(u, v + lean, 7.6), 0.4, WHITE);
  }
  b.box(f, [3, length - 3], [0, 9], [FOOT_M, 7.6], STONE);
}

/** Bars a dark hall is built of, under a rounded white tent. */
export function hospitality(b: Builder, f: Frame, length: number, depth: number, height: number) {
  const p = f.at;
  const steps = 10;
  b.box(f, [0, length], [0, depth], [FOOT_M, height], MAROON);
  const arch = (i: number, u: number): Point => p(u, (i / steps) * depth, height + Math.sin((i / steps) * Math.PI) * 3.6);
  for (let i = 0; i < steps; i++) {
    const lean = (i + 0.5) / steps - 0.5;
    b.quad(arch(i, 0), arch(i, length), arch(i + 1, length), arch(i + 1, 0), [f.back[0] * lean, 0.6, f.back[2] * lean], WHITE);
    for (const [u, side] of [[0, minus(f.along)], [length, f.along]] as const) b.quad(p(u, (i / steps) * depth, height), p(u, ((i + 1) / steps) * depth, height), arch(i + 1, u), arch(i, u), side, MAROON);
  }
  b.quad(p(1, -0.1, height * 0.52), p(length - 1, -0.1, height * 0.52), p(length - 1, -0.1, height * 0.86), p(1, -0.1, height * 0.86), minus(f.back), GLASS);
}
