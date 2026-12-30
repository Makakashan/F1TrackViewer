/** Where the first three stand after the race. Each circuit's own, dressed as in 2025; docs/podium-sources.md names the photographs. */

import type { Builder, Frame } from "./landmarks";

type Point = [number, number, number];
type Facing = [number, number, number];
type Span = [number, number];

export type PodiumStyle = "blade" | "terrace" | "portal" | "royal-box" | "green-box" | "loggia" | "grove" | "shell" | "bay";

const UP: Facing = [0, 1, 0];
const DOWN: Facing = [0, -1, 0];
const minus = ([x, y, z]: Facing): Facing => [-x, -y, -z];
const mix = (a: Point, c: Point, t: number): Point => [0, 1, 2].map((i) => a[i] + (c[i] - a[i]) * t) as Point;

/** Below its floor, so that no slope of the ground shows a gap. */
const FOOT_M = -3;
const BLACK = "#16171a";
const FLOOR = "#2b2d32";
const STEEL = "#c3c8cc";
const WHITE = "#e8e9ea";
const RED = "#c8102e";

function mixHex(a: string, c: string, t: number): string {
  const part = (hex: string, i: number) => Number.parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(part(a, i) + (part(c, i) - part(a, i)) * t).toString(16).padStart(2, "0")).join("")}`;
}

/** The boxes for the winner, the second on his right hand and the third on his left. */
function boxes(b: Builder, f: Frame, middle: number, v: number, floorM: number, color: string) {
  // Walked with the crowd on the left, so the winner's right hand is further along.
  for (const [at, halfM, heightM] of [[0, 1.1, 0.45], [2.6, 0.85, 0.25], [-2.6, 0.85, 0.25]]) {
    b.box(f, [middle + at - halfM, middle + at + halfM], [v, v + 0.95], [floorM, floorM + heightM], color, FLOOR);
    if (color === BLACK) face(b, f, [middle + at - halfM, middle + at + halfM], v - 0.05, [floorM + heightM - 0.08, floorM + heightM - 0.02], WHITE);
  }
}

/** Posts and three wires: more of them shimmer from across the track. `edge` is where the floor ends, for a bowed one. */
function rail(b: Builder, f: Frame, [from, to]: Span, edge: number | ((u: number) => number), floorM: number) {
  const posts = Math.max(1, Math.round((to - from) / 2.5));
  const at = (i: number, inM: number, upM: number) => {
    const u = from + ((to - from) * i) / posts;
    return f.at(u, (typeof edge === "number" ? edge : edge(u)) + inM, floorM + upM);
  };
  for (let i = 0; i <= posts; i++) {
    b.bar(at(i, 0, 0), at(i, -0.12, 1.1), 0.035, STEEL);
    if (i) for (const upM of [0.45, 0.8, 1.1]) b.bar(at(i - 1, -0.1, upM), at(i, -0.1, upM), upM > 1 ? 0.035 : 0.015, STEEL);
  }
}

/** A rectangle facing the crowd. */
function face(b: Builder, f: Frame, [u0, u1]: Span, v: number, [y0, y1]: Span, color: string) {
  b.quad(f.at(u0, v, y0), f.at(u1, v, y0), f.at(u1, v, y1), f.at(u0, v, y1), minus(f.back), color);
}

/** A board on a front that ends `deepM` behind its face at the most. */
function board(b: Builder, f: Frame, along: Span, v: number, up: Span, color: string, deepM = 0.2) {
  b.box(f, along, [v, v + deepM], up, color);
}

/** A wall of screens, with a band along its top and the partners' names in rows. */
function screens(b: Builder, f: Frame, [from, to]: Span, v: number, [low, high]: Span, colors: { wall: string; band: string }) {
  face(b, f, [from, to], v, [low, high], colors.wall);
  face(b, f, [from, to], v - 0.12, [high - 0.35, high], colors.band);
  const [columns, rows] = [5, 3];
  const pitch = (to - from) / columns;
  for (let row = 0; row < rows; row++) {
    const y = low + (high - low) * (0.3 + row * 0.15);
    for (let i = 0; i < columns; i++) {
      const u = from + (i + (row % 2 ? 0.5 : 0.18)) * pitch;
      if (u + pitch * 0.5 < to) face(b, f, [u, u + pitch * 0.45], v - 0.12, [y, y + 0.16], WHITE);
    }
  }
}

/** Silverstone: a stage at the foot of a leaning blade, before race control at the end of the Wing. */
const BLADE = {
  floorM: 2.2,
  /** Along and up; the foot is `footV` back, and the top leans out from there. */
  foot: [1.2, 12.8],
  top: [{ u: 5.1, y: 15.7, outM: 1.5 }, { u: 15.6, y: 20, outM: 2.8 }],
  footV: 4.4,
  thickM: 1,
  opening: { u: [4.5, 11.9] as Span, topM: 8.8, deepM: 1.6 },
  wrap: { low: "#6b1038", high: "#e2503f", picture: "#cf9c9b" },
  cells: [14, 20],
  metal: "#8a9399",
};
const RACE_CONTROL = {
  outline: [[23.7, 14.1], [16.4, 3.4], [11.7, 6.4], [3, 6.4], [3, 9.8], [15.9, 23.1]],
  courses: [
    { from: FOOT_M, to: 4.2, color: "#24262b" }, { from: 4.2, to: 6.4, color: "#d5d7d8" },
    { from: 6.4, to: 8.6, color: "#33424a" }, { from: 8.6, to: 10.8, color: "#d5d7d8" },
  ],
  terrace: "#d9d5c6",
};

function blade(b: Builder, f: Frame, length: number) {
  const p = f.at;
  const front = minus(f.back);
  const { floorM, foot, top, footV, thickM, opening, wrap, cells, metal } = BLADE;

  b.box(f, [0, length], [0, footV], [FOOT_M, floorM], BLACK, FLOOR);
  const middle = (opening.u[0] + opening.u[1]) / 2;
  for (const [u0, u1, color] of [[middle - 1.8, middle + 1.8, RED], [1.5, 2.7, WHITE], [length - 2.7, length - 1.5, WHITE]] as const) {
    board(b, f, [u0, u1], -0.12, [0.8, 1.5], color);
  }
  rail(b, f, [0.1, length - 0.1], 0.2, floorM);

  const corners = [p(foot[0], footV, FOOT_M), p(foot[1], footV, FOOT_M), ...top.map(({ u, y, outM }) => p(u, footV - outM, y))];
  const at = (s: number, t: number) => mix(mix(corners[0], corners[1], s), mix(corners[2], corners[3], s), t);
  const [across, up] = cells;
  for (let i = 0; i < across; i++) {
    for (let j = 0; j < up; j++) {
      const [s, t] = [(i + 0.5) / across, (j + 0.5) / up];
      const isPicture = ((s - 0.52) / 0.36) ** 2 + ((t - 0.74) / 0.13) ** 2 < 1;
      // Broad black stripes over the tip and down by the low corner.
      const isStripe = (s > 0.45 && t > 0.88 && (i + j) % 4 < 2) || (s < 0.3 && t > 0.45 && t < 0.66 && (i + 14 - j) % 5 < 2);
      const color = isPicture ? wrap.picture : isStripe ? BLACK : mixHex(wrap.low, wrap.high, Math.max(0, (t - 0.25) / 0.75));
      b.quad(at(i / across, j / up), at((i + 1) / across, j / up), at((i + 1) / across, (j + 1) / up), at(i / across, (j + 1) / up), front, color);
    }
  }
  const behind = (q: Point) => mix(q, [q[0] + f.back[0], q[1] + f.back[1], q[2] + f.back[2]], thickM);
  const [low0, low1, high0, high1] = corners;
  b.quad(behind(low0), behind(low1), behind(high1), behind(high0), f.back, metal);
  b.quad(low0, behind(low0), behind(high0), high0, minus(f.along), metal);
  b.quad(low1, behind(low1), behind(high1), high1, f.along, metal);
  b.quad(high0, high1, behind(high1), behind(high0), UP, metal);

  // The opening stands square before a face that leans over it.
  const frameV = footV - opening.deepM;
  b.box(f, opening.u, [frameV, footV + 0.2], [floorM, opening.topM], BLACK);
  screens(b, f, [opening.u[0] + 0.4, opening.u[1] - 0.4], frameV - 0.12, [floorM + 0.1, opening.topM - 0.4], { wall: "#4a3f45", band: RED });
  boxes(b, f, middle, 1.4, floorM, RED);

  raceControl(b, f);
}

/** Four courses of cladding and dark glass, with a terrace on top. */
function raceControl(b: Builder, f: Frame) {
  const { outline, courses, terrace } = RACE_CONTROL;
  const topM = courses[courses.length - 1].to;
  const centre = [0, 1].map((k) => outline.reduce((sum, corner) => sum + corner[k], 0) / outline.length);
  outline.forEach(([u0, v0], i) => {
    const [u1, v1] = outline[(i + 1) % outline.length];
    let [du, dv] = [v1 - v0, u0 - u1];
    if (du * ((u0 + u1) / 2 - centre[0]) + dv * ((v0 + v1) / 2 - centre[1]) < 0) [du, dv] = [-du, -dv];
    const out = [0, 1, 2].map((k) => f.along[k] * du + f.back[k] * dv) as Facing;
    for (const { from, to, color } of courses) b.quad(f.at(u0, v0, from), f.at(u1, v1, from), f.at(u1, v1, to), f.at(u0, v0, to), out, color);
    b.flat([f.at(centre[0], centre[1], topM - 0.3), f.at(u0, v0, topM - 0.3), f.at(u1, v1, topM - 0.3)], UP, terrace);
    b.quad(f.at(u0, v0, topM - 0.3), f.at(u1, v1, topM - 0.3), f.at(u1, v1, topM), f.at(u0, v0, topM), minus(out), WHITE);
  });
}

/** Sakhir: a terrace cut into the first floor of the beige block before the garages, open to the sky. */
const TERRACE = {
  recess: [4.6, 18.2] as Span,
  depthM: 27,
  deepM: 4.5,
  floorM: 5.4,
  topM: 11.7,
  lipM: 1,
  fasciaM: 1.6,
  /** How far the northern tower's foot stands out from its top. */
  batterM: 1.1,
  stone: "#cdb68f",
  stoneDark: "#b79f78",
  roof: "#a79c88",
  door: "#7f8c96",
  glass: "#20262b",
  set: { wall: "#1c1d20", band: "#d8201f", fascia: "#2f2726" },
};

function terrace(b: Builder, f: Frame, length: number) {
  const p = f.at;
  const { recess, depthM, deepM, floorM, topM, lipM, fasciaM, batterM, stone, stoneDark, roof, door, glass, set } = TERRACE;
  const [from, to] = recess;
  const middle = (from + to) / 2;

  b.box(f, [0, length], [deepM, depthM], [FOOT_M, topM], stone, roof);
  b.box(f, [from, to], [0, deepM], [FOOT_M, floorM], stoneDark, FLOOR);
  b.box(f, [from, to], [-lipM, 0], [floorM - fasciaM, floorM], stone, FLOOR);

  // The southern tower: a corner of glass beside the stage, and the wall above it standing out.
  b.box(f, [0, from], [0, deepM], [FOOT_M, floorM], stone);
  b.box(f, [0, from], [0.5, deepM], [floorM, 8.6], glass);
  b.box(f, [0, from], [-0.4, deepM], [8.6, topM], stone, roof);

  // The northern one leans back from its foot.
  const footV = (-batterM * (topM - FOOT_M)) / topM;
  const [foot0, foot1, top0, top1] = [p(to, footV, FOOT_M), p(length, footV, FOOT_M), p(to, 0, topM), p(length, 0, topM)];
  b.quad(foot0, foot1, top1, top0, minus(f.back), stone);
  b.quad(foot0, p(to, deepM, FOOT_M), p(to, deepM, topM), top0, minus(f.along), stoneDark);
  b.quad(foot1, p(length, deepM, FOOT_M), p(length, deepM, topM), top1, f.along, stone);
  b.quad(top0, top1, p(length, deepM, topM), p(to, deepM, topM), UP, roof);

  const doorM = (to - from) / 3;
  for (let i = 0; i < 3; i++) face(b, f, [from + i * doorM + 0.5, from + (i + 1) * doorM - 0.5], -0.1, [0, 3.4], door);

  screens(b, f, [middle - 4.1, middle + 4.1], 2.9, [floorM, floorM + 4.4], set);
  b.box(f, [middle - 4.1, middle + 4.1], [2.95, 3.3], [floorM, floorM + 4.4], BLACK);
  for (const side of [-1, 1]) {
    const u = middle + side * 5.4;
    b.box(f, [u - 1.3, u + 1.3], [2.2, 2.6], [floorM, floorM + 5], set.wall);
    face(b, f, [u - 1.3, u + 1.3], 2.08, [floorM + 4.65, floorM + 5], set.band);
    face(b, f, [u - 0.8, u + 0.8], 2.08, [floorM + 2.4, floorM + 3.1], WHITE);
  }
  b.box(f, [middle - 5.75, middle + 5.75], [-lipM - 0.15, -lipM], [floorM - 2.5, floorM + 0.05], set.fascia);
  for (let i = -4; i <= 4; i++) board(b, f, [middle + i * 1.15 - 0.32, middle + i * 1.15 + 0.32], -lipM - 0.27, [floorM - 0.55, floorM - 0.35], WHITE);
  board(b, f, [middle - 1.6, middle + 1.6], -lipM - 0.27, [floorM - 1.7, floorM - 1.1], "#c8a35a");
  boxes(b, f, middle, 0.5, floorM, BLACK);
  rail(b, f, [from + 0.1, to - 0.1], -lipM + 0.25, floorM);
}

/** Lusail: a slab hung out from the pit building over garages 2 to 4, under a black portal with a red frame drawn in it. */
const PORTAL = {
  floorM: 4.6,
  slabM: 1.05,
  /** The slab runs in under the building's balcony. */
  depthM: 5,
  slab: "#c9c6c0",
  frameV: [1.5, 2.4] as Span,
  widthM: 14.2,
  heightM: 6.2,
  opening: { widthM: 7.5, heightM: 3.6 },
  black: "#17171b",
  red: "#e8303a",
  lines: { count: 4, pitchM: 0.4, thickM: 0.2, outer: [6.1, 5.5], radiusM: 2 },
  wall: { wall: "#a81745", band: "#e8202a" },
};

function portal(b: Builder, f: Frame, length: number) {
  const { floorM, slabM, depthM, slab, frameV, widthM, heightM, opening, black, red, lines, wall } = PORTAL;
  const middle = length / 2;
  const topM = floorM + heightM;
  const sillM = floorM + opening.heightM;

  b.box(f, [0, length], [0, depthM], [floorM - slabM, floorM], slab, FLOOR);
  b.box(f, [middle - widthM / 2, middle - opening.widthM / 2], frameV, [floorM, topM], black);
  b.box(f, [middle + opening.widthM / 2, middle + widthM / 2], frameV, [floorM, topM], black);
  b.box(f, [middle - opening.widthM / 2, middle + opening.widthM / 2], frameV, [sillM, topM], black);
  screens(b, f, [middle - opening.widthM / 2, middle + opening.widthM / 2], frameV[1] - 0.05, [floorM, sillM], wall);

  const [halfM, highM] = lines.outer;
  for (let line = 0; line < lines.count; line++) {
    const path = (inM: number) => {
      const [half, high, radius] = [halfM - inM, highM - inM, lines.radiusM - inM];
      const turn = [0, 1, 2, 3, 4, 5].map((i) => (i / 5) * (Math.PI / 2));
      const right = turn.map((t) => [half - radius + radius * Math.cos(t), high - radius + radius * Math.sin(t)]);
      return [[half, 0], ...right, ...right.map(([u, y]) => [-u, y]).reverse(), [-half, 0]].map(([u, y]) => f.at(middle + u, frameV[0] - 0.12, floorM + y));
    };
    const [outer, inner] = [path(line * lines.pitchM), path(line * lines.pitchM + lines.thickM)];
    for (let i = 1; i < outer.length; i++) b.quad(outer[i - 1], outer[i], inner[i], inner[i - 1], minus(f.back), red);
  }

  // The winner's car is parked before this one.
  b.box(f, [middle - 4.5, middle + 4.5], [-0.2, 0], [FOOT_M, floorM - 0.05], black);
  for (let i = -3; i <= 3; i++) board(b, f, [middle + i * 1.2 - 0.35, middle + i * 1.2 + 0.35], -0.32, [floorM - 0.6, floorM - 0.4], WHITE);
  for (const [u, color] of [[-2.9, WHITE], [0, red], [2.9, WHITE]] as const) board(b, f, [middle + u - 0.8, middle + u + 0.8], -0.32, [1.8, 2.4], color);

  boxes(b, f, middle, 0.9, floorM, BLACK);
  rail(b, f, [0.1, length - 0.1], 0.2, floorM);
}

/** Monaco: the prince's box in the forecourt of the Palais Héraclès, a glass room with a deck on it under a white wing. */
const ROYAL_BOX = {
  roomM: 3,
  floorM: 3.4,
  depthM: 7,
  /** The deck and the wing bow out towards the road by this much in the middle. */
  bowM: 0.8,
  stage: { halfM: 3.35, stepsM: 4.4, v: 2.8, upM: 0.55 },
  cabin: { widthM: 2.8, v: [2.9, 5.6] as Span, heightM: 3.2 },
  wing: { halfM: 8.25, underM: 7.5, thickM: 1.2, nose: -1.7, stations: 12 },
  mirror: "#46525c",
  frame: "#79828a",
  /** The road's guard rail goes by before the glass. */
  rail: { v: -1.9, beams: [0.3, 0.68, 1.06], beamM: 0.3 },
  drape: "#1e222b",
  white: "#e9e6e0",
  soffit: "#cfc9c6",
  boxes: "#ce1126",
  wall: { wall: "#2b2d32", band: "#2b2d32" },
};

function royalBox(b: Builder, f: Frame, length: number) {
  const p = f.at;
  const { roomM, floorM, depthM, bowM, stage, cabin, wing, mirror, frame, rail: guard, drape, white, soffit, boxes: boxColor, wall } = ROYAL_BOX;
  const front = minus(f.back);
  const middle = length / 2;
  const bow = (u: number) => -bowM * (1 - ((u - middle) / middle) ** 2);

  b.box(f, [0.2, length - 0.2], [0.3, depthM], [FOOT_M, roomM], mirror);
  for (let i = 0; i <= 5; i++) b.bar(p(0.2 + (i * (length - 0.4)) / 5, 0.2, 0), p(0.2 + (i * (length - 0.4)) / 5, 0.2, roomM), 0.04, frame);
  b.box(f, [0, length], [0, depthM], [roomM - 0.4, floorM], BLACK, FLOOR);
  const strips = 8;
  for (let i = 0; i < strips; i++) {
    const [u0, u1] = [(i * length) / strips, ((i + 1) * length) / strips];
    b.quad(p(u0, bow(u0), roomM - 0.5), p(u1, bow(u1), roomM - 0.5), p(u1, bow(u1), floorM), p(u0, bow(u0), floorM), front, BLACK);
    b.quad(p(u0, bow(u0), floorM), p(u1, bow(u1), floorM), p(u1, 0, floorM), p(u0, 0, floorM), UP, FLOOR);
    b.quad(p(u0, bow(u0), roomM - 0.5), p(u1, bow(u1), roomM - 0.5), p(u1, 0, roomM - 0.5), p(u0, 0, roomM - 0.5), DOWN, BLACK);
  }
  for (const [u, color] of [[-4.6, "#1f8a5b"], [-1.1, boxColor], [1.1, WHITE], [4.6, "#1f8a5b"]] as const) {
    // The deck bows away from the outer ones.
    board(b, f, [middle + u - 0.7, middle + u + 0.7], -bowM - 0.1, [roomM - 0.25, floorM - 0.15], color, 0.6);
  }
  rail(b, f, [0.1, length - 0.1], (u) => bow(u) + 0.2, floorM);

  b.box(f, [middle - stage.stepsM, middle + stage.stepsM], [stage.v, depthM], [floorM, floorM + stage.upM / 2], BLACK, FLOOR);
  b.box(f, [middle - stage.halfM, middle + stage.halfM], [stage.v - 0.3, depthM], [floorM, floorM + stage.upM], BLACK, FLOOR);
  boxes(b, f, middle, 1, floorM, boxColor);

  b.box(f, [0.4, length - 0.4], [depthM - 0.4, depthM], [floorM, wing.underM], drape);
  screens(b, f, [middle - 2.6, middle + 2.6], depthM - 0.55, [floorM + stage.upM, floorM + stage.upM + 3.3], wall);
  for (const [u, color] of [[-1.6, "#c33a45"], [0, "#3d4d85"], [1.6, "#3b5a9a"]] as const) {
    face(b, f, [middle + u - 0.5, middle + u + 0.5], depthM - 0.7, [floorM + 3, floorM + 3.6], color);
  }

  for (const y of guard.beams) b.box(f, [-1, length + 1], [guard.v, guard.v + 0.1], [y, y + guard.beamM], STEEL);
  for (let u = -0.9; u < length + 1; u += 2.2) b.box(f, [u, u + 0.1], [guard.v + 0.1, guard.v + 0.2], [FOOT_M, 1.36], frame);

  // Glass rooms either side, turned to the stage like open doors.
  for (const side of [-1, 1]) {
    const u = (outM: number) => middle + side * (middle - outM);
    const [near, far] = cabin.v;
    const corners = [[u(0.4), near], [u(0.4 + cabin.widthM), near + 0.9], [u(0.4 + cabin.widthM), far], [u(0.4), far]];
    corners.forEach(([u0, v0], i) => {
      const [u1, v1] = corners[(i + 1) % 4];
      const out = (i === 0 ? front : i === 1 ? f.along.map((x) => -side * x) : i === 2 ? f.back : f.along.map((x) => side * x)) as Facing;
      b.quad(p(u0, v0, floorM), p(u1, v1, floorM), p(u1, v1, floorM + cabin.heightM), p(u0, v0, floorM + cabin.heightM), out, mirror);
      b.bar(p(u0, v0, floorM), p(u0, v0, floorM + cabin.heightM), 0.07, frame);
      b.bar(p(u0, v0, floorM + cabin.heightM), p(u1, v1, floorM + cabin.heightM), 0.07, frame);
    });
    b.flat(corners.map(([cu, cv]) => p(cu, cv, floorM + cabin.heightM)), UP, frame);
    b.bar(p(u(0.4), near, floorM + cabin.heightM), p(u(-0.4), near - 1.4, wing.underM + 0.3), 0.06, white);
  }

  // The wing: a round nose, thinner towards its tips, and an underside that rises to the front.
  const section = (i: number): Point[] => {
    const s = (i / wing.stations) * 2 - 1;
    const u = middle + s * wing.halfM;
    const thick = wing.thickM * (1 - 0.65 * s ** 4);
    const topY = wing.underM + wing.thickM - 0.35 * s ** 2;
    const nose = wing.nose + 1.9 * s ** 2;
    return [
      p(u, depthM + 0.2, topY - 0.45), p(u, depthM * 0.45, topY), p(u, nose + 0.7, topY - 0.08), p(u, nose + 0.12, topY - thick * 0.3),
      p(u, nose, topY - thick * 0.55), p(u, nose + 0.25, topY - thick * 0.82), p(u, nose + 1.2, topY - thick), p(u, depthM + 0.2, topY - thick - 0.15),
    ];
  };
  const towards: [Facing, string][] = [[UP, white], [UP, white], [UP, white], [front, white], [front, white], [DOWN, soffit], [DOWN, soffit]];
  for (let i = 0; i < wing.stations; i++) {
    const [a, c] = [section(i), section(i + 1)];
    towards.forEach(([toward, color], k) => b.quad(a[k], c[k], c[k + 1], a[k + 1], toward, color));
  }
  b.flat(section(0), minus(f.along), white);
  b.flat(section(wing.stations), f.along, white);
}

const GREEN_BOX = {
  floorM: 4.2,
  topM: 9.2,
  /** Closed to `u` metres from each end, and open between. The first is by race control. */
  opening: [3.8, 11.4] as Span,
  openM: [4.3, 8.3] as Span,
  legs: 3.4,
  stripes: 4,
  green: "#12673a",
  dark: "#0c4a2b",
  orange: "#e8502a",
  star: "#e4352b",
};

function redStar(b: Builder, f: Frame, u: number, y: number, radiusM: number) {
  const corner = (k: number) => {
    const [turn, reach] = [(k * Math.PI) / 5, k % 2 ? radiusM * 0.4 : radiusM];
    return f.at(u + Math.sin(turn) * reach, -0.08, y + Math.cos(turn) * reach);
  };
  for (let k = 0; k < 10; k += 2) b.quad(f.at(u, -0.08, y), corner(k + 9), corner(k), corner(k + 1), minus(f.back), GREEN_BOX.star);
}

/** Zandvoort: a stage in the brewer's green on two legs before the garages, bound in orange stripes. */
function greenBox(b: Builder, f: Frame, length: number, depth: number) {
  const p = f.at;
  const { floorM, topM, opening, openM, legs, stripes, green, dark, orange, star } = GREEN_BOX;
  const [u0, u1] = opening;
  const middle = (u0 + u1) / 2;

  b.box(f, [0, legs], [0.6, depth], [FOOT_M, floorM - 0.6], green);
  b.box(f, [length - legs, length], [0.6, depth], [FOOT_M, floorM - 0.6], green);
  b.box(f, [legs, length - legs], [1.6, depth], [FOOT_M, floorM - 0.6], BLACK);
  board(b, f, [middle - 2.6, middle + 2.6], 1.35, [0.7, 3.1], "#212329");
  board(b, f, [middle - 0.9, middle + 1.1], 1.25, [2.1, 2.7], star);
  board(b, f, [middle - 1.4, middle + 1.4], 1.25, [1.1, 1.4], WHITE);

  b.box(f, [0, length], [0, depth], [floorM - 0.6, floorM], green, FLOOR);
  b.quad(p(0, 0, floorM - 0.6), p(length, 0, floorM - 0.6), p(length, depth, floorM - 0.6), p(0, depth, floorM - 0.6), DOWN, BLACK);
  b.box(f, [0, u0], [0, depth], [floorM, topM], green);
  b.box(f, [u1, length], [0, depth], [floorM, topM], green);
  b.box(f, [u0, u1], [0, depth], [openM[1], topM], green);
  b.quad(p(u0, 0.1, openM[1]), p(u1, 0.1, openM[1]), p(u1, depth, openM[1]), p(u0, depth, openM[1]), DOWN, BLACK);
  screens(b, f, [u0, u1], depth - 0.4, [floorM, openM[1]], { wall: dark, band: star });
  // Stripes round the front, turning the corner on the garages' side.
  const [stripeM, pitchM] = [0.13, 0.24];
  for (let i = 0; i < stripes; i++) {
    const inM = i * pitchM;
    const [low, high] = [floorM - 0.55 + inM, topM - inM];
    for (const y of [low, high - stripeM]) {
      face(b, f, [0, length - inM], -0.06, [y, y + stripeM], orange);
      b.quad(p(length + 0.06, 0, y), p(length + 0.06, depth, y), p(length + 0.06, depth, y + stripeM), p(length + 0.06, 0, y + stripeM), f.along, orange);
    }
    face(b, f, [length - inM - stripeM, length - inM], -0.06, [low, high], orange);
  }
  for (const [at, wideM] of [[u0 / 2, 2.4], [(u1 + length - stripes * pitchM) / 2, 2.6]]) {
    face(b, f, [at - wideM / 2, at + wideM / 2], -0.08, [6.3, 6.85], WHITE);
    redStar(b, f, at, 7.55, 0.5);
    face(b, f, [at - 0.55, at + 0.55], -0.08, [5.5, 5.95], WHITE);
  }
  boxes(b, f, middle, 1.5, floorM, BLACK);
  rail(b, f, [u0, u1], 0.25, floorM);
}

const LOGGIA = {
  floorM: 5.3,
  depthM: 4.9,
  /** The wall of screens, between two dark flats. */
  screen: { u: [3.4, 11.8] as Span, topM: 9.3 },
  /** The board over it, on the front of the floor above: its foot rises in the middle. */
  board: { v: 0.5, footM: [9.5, 10.2] as Span, slantM: 2.6, topM: 13.3 },
  navy: "#17395b",
  slate: "#46566f",
  red: "#d5343f",
};

/** Austin: a bay of the pit building's first balcony, open between two floors of glass. */
function loggia(b: Builder, f: Frame, length: number) {
  const p = f.at;
  const { floorM, depthM, screen, board: over, navy, slate, red } = LOGGIA;
  const front = minus(f.back);
  const middle = length / 2;

  b.box(f, [0, length], [0.2, depthM], [floorM - 0.7, floorM], navy, FLOOR);
  b.quad(p(0, 0.2, floorM - 0.7), p(length, 0.2, floorM - 0.7), p(length, depthM, floorM - 0.7), p(0, depthM, floorM - 0.7), DOWN, BLACK);
  face(b, f, [0, length], 0.08, [floorM - 0.7, floorM - 0.5], red);
  face(b, f, [0, length], depthM - 0.15, [floorM, over.footM[1]], "#20252d");
  screens(b, f, screen.u, depthM - 0.3, [floorM, screen.topM], { wall: navy, band: slate });
  for (const [from, y] of [[0.62, 6.1], [0.72, 6.55], [0.55, 8.2]]) {
    const u = screen.u[0] + (screen.u[1] - screen.u[0]) * from;
    face(b, f, [u, screen.u[1]], depthM - 0.44, [y, y + 0.25], red);
  }

  const [low, high] = over.footM;
  const foot: Span[] = [[0, low], [over.slantM, high], [length - over.slantM, high], [length, low]];
  for (let i = 1; i < foot.length; i++) {
    const [[u0, y0], [u1, y1]] = [foot[i - 1], foot[i]];
    b.quad(p(u0, over.v, y0), p(u1, over.v, y1), p(u1, over.v, over.topM), p(u0, over.v, over.topM), front, navy);
    b.quad(p(u0, over.v - 0.12, y0), p(u1, over.v - 0.12, y1), p(u1, over.v - 0.12, y1 + 0.22), p(u0, over.v - 0.12, y0 + 0.22), front, red);
    b.quad(p(u0, over.v, y0), p(u1, over.v, y1), p(u1, depthM, y1), p(u0, depthM, y0), DOWN, "#b9b6ae");
  }
  for (const [u, side] of [[0, minus(f.along)], [length, f.along]] as const) {
    b.quad(p(u, over.v, low), p(u, depthM, low), p(u, depthM, over.topM), p(u, over.v, over.topM), side, WHITE);
  }
  // The race's name, as far as it can be read from the stand across the road.
  face(b, f, [middle - 4.6, middle + 4.6], over.v - 0.1, [11.7, 12.4], WHITE);
  face(b, f, [middle - 3, middle + 3], over.v - 0.1, [10.95, 11.35], WHITE);
  b.box(f, [middle - 4.2, middle + 4.2], [2.6, depthM - 0.4], [floorM, floorM + 0.3], BLACK, FLOOR);
  boxes(b, f, middle, 1.6, floorM, navy);
  rail(b, f, [0.1, length - 0.1], 0.4, floorM);
}

/** Jeddah: two decks in the gap between the halves of the pit building, under the woven roof. The three stand on the lower. */
const GROVE = {
  /** The decks' floors, each over a parapet. */
  lowM: 5.2, highM: 9.5,
  wallV: 4.6,
  /** The lower one is only as wide as the gap between the teams' garages, and that far along. */
  stageFrom: 9,
  towers: { wideM: 2.6, topM: 14 },
  blue: "#1d43c4", streak: "#6fa3ea", purple: "#5b2bb5",
};

function grove(b: Builder, f: Frame, length: number) {
  const { lowM, highM, wallV, stageFrom, towers, blue, streak, purple } = GROVE;
  const p = f.at;
  const front = minus(f.back);
  const [from, to] = [stageFrom + 0.6, length - 0.6];
  const middle = (from + to) / 2;

  for (const [floorM, color, u0, names] of [[lowM, BLACK, stageFrom, 9], [highM, purple, 0, 11]] as const) {
    b.box(f, [u0, length], [0, wallV], [floorM - 0.12, floorM], color, FLOOR);
    face(b, f, [u0, length], -0.05, [floorM - 1, floorM], color);
    for (let i = 0; i < names; i++) {
      const u = u0 + ((i + 0.5) / names) * (length - u0);
      const isRace = color === BLACK && i === 4;
      face(b, f, [u - (isRace ? 0.9 : 0.6), u + (isRace ? 0.9 : 0.6)], -0.1, isRace ? [floorM - 0.8, floorM - 0.25] : [floorM - 0.62, floorM - 0.36], isRace ? RED : WHITE);
    }
    rail(b, f, [u0 + 0.1, length - 0.1], 0.3, floorM);
  }
  rail(b, f, [0.1, stageFrom - 0.1], 0.3, lowM);

  // The drivers' wall: pale streaks up a blue ground, a dark door at each end, a red line of light down its sides.
  const topM = highM - 1.3;
  face(b, f, [from, to], wallV, [lowM, topM], blue);
  for (let i = 0; i < 9; i++) {
    const u = from + ((i + 0.3) / 9) * (to - from);
    b.quad(p(u, wallV - 0.06, topM - 1), p(u + 0.9, wallV - 0.06, topM - 0.75), p(u + 1.3, wallV - 0.06, topM - 0.2), p(u + 0.7, wallV - 0.06, topM - 0.4), front, streak);
  }
  for (const u of [from + 2, to - 3.6]) face(b, f, [u, u + 1.6], wallV - 0.08, [lowM, lowM + 2.1], BLACK);
  face(b, f, [middle - 2.6, middle - 1], wallV - 0.08, [topM - 1.7, topM - 1.25], RED);
  face(b, f, [middle - 0.7, middle + 2.6], wallV - 0.08, [topM - 1.7, topM - 1.25], WHITE);
  for (const u of [from, to]) b.bar(p(u, wallV - 0.15, lowM), p(u, wallV - 0.15, topM), 0.09, "#ff4a3a");

  // The crew's: low between two towers of screens.
  b.box(f, [from, to], [wallV, wallV + 0.3], [highM, highM + 2.6], purple);
  for (const u of [from, to - towers.wideM]) b.box(f, [u, u + towers.wideM], [wallV - 0.4, wallV + 0.4], [highM, towers.topM], blue);
  boxes(b, f, middle, 1.7, lowM, BLACK);
}

/** Montreal: a set on the paddock building's first floor, between two curved flanks under a white shell. */
const SHELL = {
  floorM: 4.7,
  wallV: 3.6,
  /** The flanks lean in from the foot, and the shell springs from their tops. */
  flankM: 1.9,
  topM: 8.1,
  riseM: 0.55,
  silver: "#aeb4b8", check: "#c9cdd0", lining: "#5c6165",
};

function shell(b: Builder, f: Frame, length: number) {
  const { floorM, wallV, flankM, topM, riseM, silver, check, lining } = SHELL;
  const p = f.at;
  const front = minus(f.back);
  const [from, to] = [flankM, length - flankM];
  const middle = length / 2;

  b.box(f, [0, length], [-0.4, wallV], [floorM - 0.15, floorM + 0.02], BLACK, FLOOR);
  face(b, f, [0.4, length - 0.4], -0.45, [floorM - 0.95, floorM], BLACK);
  for (let i = 0; i < 5; i++) {
    const u = from + ((i + 0.5) / 5) * (to - from);
    face(b, f, [u - 0.55, u + 0.55], -0.5, [floorM - 0.62, floorM - 0.32], WHITE);
  }
  face(b, f, [from, to], wallV, [floorM, topM - 1.2], BLACK);
  face(b, f, [from, to], wallV - 0.05, [topM - 1.2, topM + 0.2], check);
  // The tyre maker's yellow in rows, and the first three's flags over it, dark until the race is over.
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 6; i++) {
      const u = from + ((i + (row % 2 ? 0.7 : 0.2)) / 6) * (to - from);
      if (u + 0.7 < to) face(b, f, [u, u + 0.7], wallV - 0.06, [floorM + 0.6 + row * 0.55, floorM + 0.8 + row * 0.55], "#f2c318");
    }
  }
  for (const at of [-2.5, 0, 2.5]) face(b, f, [middle + at - 0.9, middle + at + 0.9], wallV - 0.1, [topM - 1, topM - 0.05], "#2a2d33");
  face(b, f, [middle - 1.3, middle + 1.3], wallV - 0.1, [topM - 1.65, topM - 1.28], WHITE);

  for (const [foot, way] of [[0, 1], [length, -1]] as const) {
    const courses = 5;
    const edge = (k: number) => foot + way * (0.3 + 1.1 * Math.sin((k / courses) * Math.PI) ** 0.7);
    for (let k = 0; k < courses; k++) {
      const [y0, y1] = [k, k + 1].map((i) => floorM + ((topM - floorM) * i) / courses);
      const [u0, u1] = [edge(k), edge(k + 1)];
      const inner = foot + way * flankM;
      b.quad(p(u0, 0.5, y0), p(inner, 1.4, y0), p(inner, 1.4, y1), p(u1, 0.5, y1), front, silver);
      b.quad(p(inner, 1.4, y0), p(inner, wallV, y0), p(inner, wallV, y1), p(inner, 1.4, y1), way > 0 ? f.along : minus(f.along), silver);
    }
    face(b, f, [Math.min(foot + way * 1.1, foot + way * 1.7), Math.max(foot + way * 1.1, foot + way * 1.7)], 0.9, [topM - 0.8, topM - 0.45], RED);
  }
  const steps = 10;
  const arch = (i: number, v: number): Point => p((i / steps) * length, v, topM + riseM * 2 * Math.sin((i / steps) * Math.PI));
  for (let i = 0; i < steps; i++) {
    b.quad(arch(i, -0.7), arch(i + 1, -0.7), arch(i + 1, wallV), arch(i, wallV), UP, WHITE);
    b.quad(arch(i, -0.7), arch(i + 1, -0.7), arch(i + 1, wallV), arch(i, wallV), DOWN, lining);
    const [a, c] = [arch(i, -0.72), arch(i + 1, -0.72)];
    b.quad(a, c, [c[0], c[1] + 0.3, c[2]], [a[0], a[1] + 0.3, a[2]], front, WHITE);
  }
  boxes(b, f, middle, 1.5, floorM, WHITE);
  rail(b, f, [0.4, length - 0.4], -0.3, floorM);
}

/** Spielberg: a bay of the pit building's first balcony that stands out over the garages, before a wall of screens. */
const BAY = {
  floorM: 4.9,
  footM: 4.35,
  edgeV: -1.5,
  wallV: 0.7,
  screen: { u: [1, 10.2] as Span, topM: 8.8 },
  /** The winner stands on a step of its own, over the other two. */
  step: { halfM: 2.9, topM: 6.1, v: -0.1 },
  navy: "#233f69", grey: "#54575d", red: "#e2263c", flowers: "#c22a35", leaves: "#3f6b35",
};

function bay(b: Builder, f: Frame, length: number) {
  const { floorM, footM, edgeV, wallV, screen, step, navy, grey, red, flowers, leaves } = BAY;
  const [from, to] = screen.u;
  const middle = (from + to) / 2;

  b.box(f, [0, length], [edgeV, 2.2], [footM, floorM], grey, FLOOR);
  b.quad(f.at(0, edgeV, footM), f.at(length, edgeV, footM), f.at(length, 2.2, footM), f.at(0, 2.2, footM), DOWN, BLACK);
  for (let i = 0; i < 7; i++) {
    const u = ((i + 0.5) / 7) * length;
    face(b, f, [u - 0.5, u + 0.5], edgeV - 0.05, [footM + 0.18, footM + 0.38], i === 3 ? RED : WHITE);
  }

  b.box(f, [from, to], [wallV, wallV + 0.15], [floorM, screen.topM], navy);
  // The mark of the series: two bars bent forward and the stroke of its figure. The crowd's right is where `u` falls.
  const stroke = (marks: [number, number][]) => {
    const at = ([right, up]: [number, number]) => f.at(middle + 2.6 - right, wallV - 0.06, 7.1 + up);
    const [a, c, d, e] = marks.map(at);
    b.quad(a, c, d, e, minus(f.back), red);
  };
  stroke([[0, 0], [0.62, 0], [1.32, 0.95], [1.05, 1.4]]);
  stroke([[1.05, 1.4], [1.32, 0.95], [3.8, 0.95], [4.12, 1.4]]);
  stroke([[1, 0], [1.6, 0], [1.94, 0.45], [1.34, 0.45]]);
  stroke([[1.34, 0.45], [1.62, 0.8], [3.68, 0.8], [3.42, 0.45]]);
  stroke([[3.35, 0], [4.05, 0], [5.15, 1.4], [4.45, 1.4]]);
  for (let i = 0; i < 4; i++) face(b, f, [to + i * 0.2, to + i * 0.2 + 0.1], wallV, [floorM, screen.topM], red);

  b.box(f, [middle - step.halfM, middle + step.halfM], [step.v, wallV], [floorM, step.topM], grey, FLOOR);
  for (const [at, v, y] of [[0, step.v + 0.05, step.topM], [2.6, edgeV + 0.35, floorM], [-2.6, edgeV + 0.35, floorM]]) {
    b.box(f, [middle + at - 0.8, middle + at + 0.8], [v, v + 0.7], [y, y + 0.25], BLACK, FLOOR);
    face(b, f, [middle + at - 0.45, middle + at + 0.45], v - 0.04, [y + 0.07, y + 0.18], WHITE);
  }
  for (const u of [0.3, length - 2.7]) {
    b.box(f, [u, u + 2.4], [edgeV + 0.02, edgeV + 0.3], [floorM, floorM + 0.3], leaves);
    b.box(f, [u, u + 2.4], [edgeV - 0.02, edgeV + 0.34], [floorM + 0.3, floorM + 0.5], flowers);
  }
  rail(b, f, [0.1, length - 0.1], edgeV + 0.1, floorM);
}

export function podium(b: Builder, f: Frame, length: number, depth: number, style: PodiumStyle) {
  if (style === "blade") blade(b, f, length);
  else if (style === "terrace") terrace(b, f, length);
  else if (style === "portal") portal(b, f, length);
  else if (style === "royal-box") royalBox(b, f, length);
  else if (style === "loggia") loggia(b, f, length);
  else if (style === "grove") grove(b, f, length);
  else if (style === "shell") shell(b, f, length);
  else if (style === "bay") bay(b, f, length);
  else greenBox(b, f, length, depth);
}
