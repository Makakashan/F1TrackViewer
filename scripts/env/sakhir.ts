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
