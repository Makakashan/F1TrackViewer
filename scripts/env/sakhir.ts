/** What stands beside Sakhir's lap and nowhere else. Where each size is from: docs/podium-sources.md. */

import type { Builder, Frame } from "./landmarks";

type Point = [number, number, number];
type Facing = [number, number, number];
type Span = [number, number];

const UP: Facing = [0, 1, 0];
const minus = ([x, y, z]: Facing): Facing => [-x, -y, -z];

const STONE = "#d6c19b";
const STONE_DARK = "#bfa882";
const ROOF = "#b3a78f";
const GLASS = "#23282d";
/** Near enough to the glass not to shimmer from across the track. */
const MULLION = "#59626a";
const WINDOW = "#383a3c";
const STEEL = "#c9ccce";
const FIN = "#8b9399";

const HOUSE = {
  topM: 14.6,
  /** How far the walls' feet stand out from their tops. */
  batterM: 1.3,
  /** A box of black glass hung out over the pit lane at the podium's end. */
  box: { fromM: 11.5, outM: 2.6, up: [5.4, 14] as Span, columns: 6, rows: 4 },
  tent: { edgeM: 15.1, coneM: 5.2, overM: 3, masts: [0.27, 0.73] },
};
/** A round tower at the far end, glass at its head, with fins all round. */
const TOWER = { at: [-8, 11.5], footR: 4.6, headR: 3, neckM: 12.4, topM: 16, fins: 14, sides: 28 };

/** The media centre: three floors behind leaning walls under a stretched roof. */
export function mediaCentre(b: Builder, f: Frame, length: number, depth: number) {
  const { topM, batterM, box, tent } = HOUSE;
  const out = (y: number) => batterM * (1 - y / topM);
  // `t` runs along each wall, from the south-west corner on the first two.
  const pitSide = (t: number, y: number, offM = 0): Point => f.at(t, -out(y) - offM, y);
  const farEnd = (t: number, y: number, offM = 0): Point => f.at(-out(y) - offM, t, y);

  const ring = (y: number) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => f.at(u < 0 ? -out(y) : length + out(y), v < 0 ? -out(y) : depth + out(y), y));
  const [feet, tops] = [ring(0), ring(topM)];
  [minus(f.back), f.along, f.back, minus(f.along)].forEach((toward, i) => {
    const next = (i + 1) % 4;
    b.quad(feet[i], feet[next], tops[next], tops[i], toward, i % 2 ? STONE_DARK : STONE);
  });
  b.quad(tops[0], tops[1], tops[2], tops[3], UP, ROOF);

  const pane = (wall: typeof pitSide, toward: Facing, [t0, t1]: Span, [y0, y1]: Span, color = WINDOW) =>
    b.quad(wall(t0, y0, 0.1), wall(t1, y0, 0.1), wall(t1, y1, 0.1), wall(t0, y1, 0.1), toward, color);
  for (let t = 3; t < length - 1; t += 2.6) pane(pitSide, minus(f.back), [t, t + 1.3], [0.2, 4]);
  for (let t = 4; t < depth - 2; t += 4) {
    pane(farEnd, minus(f.along), [t, t + 1.7], [0.2, 3.6]);
    if (t > 7) pane(farEnd, minus(f.along), [t, t + 1.4], [6.8, 8.6]);
    pane(farEnd, minus(f.along), [t, t + 1.4], [10.4, 12.3]);
  }
  for (const t of [2.8, 7]) pane(pitSide, minus(f.back), [t, t + 1.4], [10.4, 12.3]);
  // A strip of glass round the corner.
  pane(pitSide, minus(f.back), [0, 4.6], [6.8, 8.7], GLASS);
  pane(farEnd, minus(f.along), [0, 6.2], [6.8, 8.7], GLASS);

  const [low, high] = box.up;
  b.box(f, [box.fromM, length], [-box.outM, 0.5], box.up, GLASS);
  b.quad(f.at(box.fromM, -box.outM, low), f.at(length, -box.outM, low), f.at(length, 0, low), f.at(box.fromM, 0, low), minus(UP), STONE_DARK);
  for (let i = 0; i <= box.columns; i++) {
    const u = box.fromM + ((length - box.fromM) * i) / box.columns;
    b.bar(f.at(u, -box.outM - 0.04, low), f.at(u, -box.outM - 0.04, high), 0.07, MULLION);
  }
  for (let i = 0; i <= box.rows; i++) {
    const y = low + ((high - low) * i) / box.rows;
    b.bar(f.at(box.fromM, -box.outM - 0.04, y), f.at(length, -box.outM - 0.04, y), 0.07, MULLION);
  }

  tentRoof(b, f, length, depth, tent);
  roundTower(b, f);
}

/** Cloth over four masts, its edges drawn in between the struts that hold them. */
function tentRoof(b: Builder, f: Frame, length: number, depth: number, { edgeM, coneM, overM, masts }: typeof HOUSE.tent) {
  const [wide, deep] = [length + overM * 2, depth + overM * 2];
  const cells = 24;
  const scallop = (t: number) => Math.abs(Math.sin(t * 3 * Math.PI));
  b.cloth(
    Array.from({ length: cells + 1 }, (_, i) =>
      Array.from({ length: cells + 1 }, (_, j) => {
        const [s, t] = [i / cells, j / cells];
        const u = -overM + wide * (s + (0.5 - s) * 0.06 * scallop(t));
        const v = -overM + deep * (t + (0.5 - t) * 0.06 * scallop(s));
        const away = Math.min(...masts.flatMap((m) => masts.map((n) => Math.hypot(u - m * length, v - n * depth))));
        return f.at(u, v, edgeM + 1.6 * Math.sin(Math.PI * s) * Math.sin(Math.PI * t) + coneM * Math.max(0, 1 - away / 9) ** 2);
      }),
    ),
  );
  for (const m of masts) for (const n of masts) b.bar(f.at(m * length, n * depth, HOUSE.topM), f.at(m * length, n * depth, edgeM + coneM + 2.6), 0.14, STEEL);
  for (let i = 0; i <= 3; i++) {
    const [u, v] = [(length * i) / 3, (depth * i) / 3];
    const [tipU, tipV] = [-overM + (wide * i) / 3, -overM + (deep * i) / 3];
    b.bar(f.at(u, 0, HOUSE.topM - 1), f.at(tipU, -overM, edgeM), 0.12, STEEL);
    b.bar(f.at(0, v, HOUSE.topM - 1), f.at(-overM, tipV, edgeM), 0.12, STEEL);
  }
}

function roundTower(b: Builder, f: Frame) {
  const { at: [u, v], footR, headR, neckM, topM, fins, sides } = TOWER;
  const p = (angle: number, r: number, y: number) => f.at(u + Math.cos(angle) * r, v + Math.sin(angle) * r, y);
  const out = (angle: number) => [0, 1, 2].map((k) => f.along[k] * Math.cos(angle) + f.back[k] * Math.sin(angle)) as Facing;
  const radius = (y: number) => footR + (headR - footR) * Math.min(1, y / neckM);
  const turn = (k: number, of: number) => (k / of) * Math.PI * 2;
  for (let k = 0; k < sides; k++) {
    const [a, c] = [turn(k, sides), turn(k + 1, sides)];
    const toward = out((a + c) / 2);
    b.quad(p(a, footR, 0), p(c, footR, 0), p(c, headR, neckM), p(a, headR, neckM), toward, STONE);
    b.quad(p(a, headR, neckM), p(c, headR, neckM), p(c, headR, topM), p(a, headR, topM), toward, GLASS);
    b.flat([p(0, 0, topM), p(a, headR, topM), p(c, headR, topM)], UP, ROOF);
  }
  for (let k = 0; k < fins; k++) b.bar(p(turn(k, fins), headR + 0.35, neckM - 1.4), p(turn(k, fins), headR + 0.35, topM + 0.7), 0.16, FIN);
  for (let k = 0; k < 9; k++) {
    for (const y of [5, 7.4, 9.8]) {
      const [a, c] = [turn(k, 9) - 0.08, turn(k, 9) + 0.08];
      b.quad(p(a, radius(y) + 0.08, y), p(c, radius(y) + 0.08, y), p(c, radius(y + 1) + 0.08, y + 1), p(a, radius(y + 1) + 0.08, y + 1), out(turn(k, 9)), WINDOW);
    }
  }
  // The way across to the house.
  b.box(f, [u + headR - 0.5, 0.5], [v - 1.6, v + 1.6], [9.4, 12.2], GLASS, ROOF);
}

const CARPORT = { slabM: 0.18, everyM: 10, postM: 0.12, roof: "#4a4c4d", under: "#8f8d88" };

/** One pitch over a double row of cars, as high over the ground all along. */
export function carport(b: Builder, f: Frame, length: number, depth: number, heightM: number, groundAt: (x: number, z: number) => number) {
  const { slabM, everyM, postM, roof, under } = CARPORT;
  const bays = Math.max(1, Math.round(length / everyM));
  const tops = Array.from({ length: bays + 1 }, (_, i) => {
    const [x0, y0, z0] = f.at((length * i) / bays, 0, 0);
    const [x1, , z1] = f.at((length * i) / bays, depth, 0);
    // There is no ground to read on a seam between two of its meshes.
    const levels = [groundAt(x0, z0), groundAt((x0 + x1) / 2, (z0 + z1) / 2), groundAt(x1, z1)].filter(Number.isFinite);
    return (levels.length ? Math.max(...levels) : y0) + heightM;
  });
  const at = (i: number, v: number, y: number): Point => {
    const [x, , z] = f.at((length * i) / bays, v, 0);
    return [x, tops[i] + y, z];
  };
  for (let i = 0; i <= bays; i++) {
    b.bar(at(i, depth / 2, -heightM - 0.1), at(i, depth / 2, -slabM), postM, STEEL);
    if (i === bays) break;
    b.quad(at(i, 0, 0), at(i + 1, 0, 0), at(i + 1, depth, 0), at(i, depth, 0), UP, roof);
    b.quad(at(i, 0, -slabM), at(i + 1, 0, -slabM), at(i + 1, depth, -slabM), at(i, depth, -slabM), minus(UP), under);
    for (const [v, toward] of [[0, minus(f.back)], [depth, f.back]] as [number, Facing][]) {
      b.quad(at(i, v, -slabM), at(i + 1, v, -slabM), at(i + 1, v, 0), at(i, v, 0), toward, under);
    }
  }
  for (const [i, toward] of [[0, minus(f.along)], [bays, f.along]] as [number, Facing][]) {
    b.quad(at(i, 0, -slabM), at(i, depth, -slabM), at(i, depth, 0), at(i, 0, 0), toward, under);
  }
}

/** What stands on its own is this deep in the ground. */
const FOOT_M = -0.4;
const BOWL = { rows: 14, slices: 14, stageM: 1.2, seats: ["#e4d9c2", "#d6c9ae"], wall: "#c9b48f", stage: "#8f97b8" };

/** `centre` is on the ground, in the middle of the stage's front. */
export function amphitheatre(b: Builder, [x, y, z]: Point, [near, far]: Span, [from, to]: Span, heightM: number) {
  const { rows, slices, stageM, seats, wall, stage } = BOWL;
  const turn = (i: number) => ((from + ((to - from) * i) / slices) * Math.PI) / 180;
  const at = (i: number, r: number, h: number): Point => [x + Math.sin(turn(i)) * r, y + h, z - Math.cos(turn(i)) * r];
  const out = (i: number, sign = 1): Facing => [Math.sin(turn(i)) * sign, 0, -Math.cos(turn(i)) * sign];
  const [step, rise] = [(far - near) / rows, (heightM - stageM) / rows];
  for (let i = 0; i < slices; i++) {
    b.flat([at(i, 0, stageM), at(i, near, stageM), at(i + 1, near, stageM)], UP, stage);
    for (let row = 0; row < rows; row++) {
      const [r, h] = [near + row * step, stageM + (row + 1) * rise];
      b.quad(at(i, r, h - rise), at(i + 1, r, h - rise), at(i + 1, r, h), at(i, r, h), out(i + 0.5, -1), seats[1]);
      b.quad(at(i, r, h), at(i + 1, r, h), at(i + 1, r + step, h), at(i, r + step, h), UP, seats[row % 2]);
    }
    b.quad(at(i, far, FOOT_M), at(i + 1, far, FOOT_M), at(i + 1, far, heightM), at(i, far, heightM), out(i + 0.5), wall);
  }
  for (const [end, sign] of [[0, -1], [slices, 1]]) {
    const side: Facing = [Math.cos(turn(end)) * sign, 0, Math.sin(turn(end)) * sign];
    b.quad(at(end, 0, FOOT_M), at(end, near, FOOT_M), at(end, near, stageM), at(end, 0, stageM), side, wall);
    for (let row = 0; row < rows; row++) {
      const [r, h] = [near + row * step, stageM + (row + 1) * rise];
      b.quad(at(end, r, FOOT_M), at(end, r + step, FOOT_M), at(end, r + step, h), at(end, r, h), side, wall);
    }
  }
}

/** `centre` is on the ground. */
export function airDome(b: Builder, [x, y, z]: Point, radiusM: number, heightM: number) {
  const [round, up] = [40, 10];
  b.cloth(
    Array.from({ length: round }, (_, i) =>
      Array.from({ length: up + 1 }, (_, j) => {
        const [turn, rise] = [(i / round) * Math.PI * 2, (j / up) * (Math.PI / 2)];
        // Its foot goes into the ground, and its top is a point no triangle folds at.
        const r = radiusM * Math.max(0.01, Math.cos(rise));
        return [x + Math.cos(turn) * r, y + (j ? 0 : FOOT_M) + heightM * Math.sin(rise), z + Math.sin(turn) * r] as Point;
      }),
    ),
    true,
  );
}
