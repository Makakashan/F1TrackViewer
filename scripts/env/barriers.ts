/** The barriers that really stand beside a lap: mapped lines and hand-drawn ones, set on the ground. */

import { TRACK_SURFACE_RAISE } from "../../src/lib/scene-config";
import { BANK, type PitLane } from "../../src/lib/track/pit-lane";
import type { SurveyedBarrier } from "../../src/lib/track/surveyed-barriers";
import type { BarrierWay } from "./overpass";
import type { CityOverrides } from "./overrides";
import type { ScenePlane } from "./plane";
import type { TunnelMask } from "./tunnels";

/** Past this a line is the far side of the land, not of the run-off. */
export const BARRIER_REACH_M = 90;
/** Closer than this it would stand on the road. */
const ROAD_CLEARANCE_M = 6;
const STEP_M = 6;
/** One block of a tyre wall painted in two colours, unless it says otherwise. */
const BLOCK_M = 3.25;
/** A side is surveyed where a line stands beside this much of the lap; less is a patchy map. */
const MIN_COVERAGE = 0.5;
const COVERAGE_BIN_M = 10;

/** The road is drawn above its ground: a wall this close stands level with it, one past the second on the ground. */
const LEVEL_WITH_ROAD_M = [13, 17];

/** A painted line within this of a bare one is the same barrier, seen closer. */
const SAME_LINE_M = 1.3;
const CUT_STEP_M = 0.5;
/** Metres; the fence over a painted line is this much of it, or it is only passing by. */
const FENCED_SHARE = 0.6;

/** A wall that steps aside by less than this, and goes on the same way, is two walls with a way out between them. */
const STEP_ASIDE_M = 9;
const STEP_ASIDE_COS = Math.cos((40 * Math.PI) / 180);
/** Metres; a bare piece shorter than this is a leftover of the cutting. */
const SCRAP_M = 9;

type Point = [number, number];

/** The walls a mapped line is made of: the map draws it across the ways out as well. */
function wallsOf(points: Point[]): Point[][] {
  const legs = points.slice(1).map(([x, z], i) => {
    const [dx, dz] = [x - points[i][0], z - points[i][1]];
    const lengthM = Math.hypot(dx, dz) || 1;
    return { x: dx / lengthM, z: dz / lengthM, lengthM };
  });
  const turnsBack = (i: number) => {
    const [a, b, c] = [legs[i - 1], legs[i], legs[i + 1]];
    if (!a || !c || b.lengthM > STEP_ASIDE_M) return false;
    const [into, out] = [a.x * b.z - a.z * b.x, b.x * c.z - b.z * c.x];
    return into * out < 0 && a.x * b.x + a.z * b.z < STEP_ASIDE_COS && b.x * c.x + b.z * c.z < STEP_ASIDE_COS;
  };
  const walls: Point[][] = [[points[0]]];
  for (let i = 0; i < legs.length; i++) {
    if (turnsBack(i)) walls.push([]);
    walls[walls.length - 1].push(points[i + 1]);
  }
  return walls.filter((wall) => wall.length > 1);
}

function resample(points: Point[]): Point[] {
  const out: Point[] = [];
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1];
    const [bx, bz] = points[i];
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / STEP_M));
    for (let k = 0; k < steps; k++) out.push([ax + ((bx - ax) * k) / steps, az + ((bz - az) * k) / steps]);
  }
  out.push(points[points.length - 1]);
  return out;
}

/** The line in even steps of about `stepM`, whatever its corners. */
function evenly(points: Point[], stepM: number): Point[] {
  const alongM = [0];
  for (let i = 1; i < points.length; i++) alongM.push(alongM[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const lengthM = alongM[alongM.length - 1];
  const steps = Math.max(1, Math.round(lengthM / stepM));
  let i = 1;
  return Array.from({ length: steps + 1 }, (_, k) => {
    const m = (lengthM * k) / steps;
    while (i < points.length - 1 && alongM[i] < m) i++;
    const t = (m - alongM[i - 1]) / (alongM[i] - alongM[i - 1]);
    const [[ax, az], [bx, bz]] = [points[i - 1], points[i]];
    return [ax + (bx - ax) * t, az + (bz - az) * t];
  });
}

function crosses(a: Point, b: Point, c: Point, d: Point): boolean {
  const side = (p: Point, q: Point, r: Point) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/** Whether `point` has `line` beside it, not merely an end of it nearby. */
function runsAlong([x, z]: Point, line: Point[]): boolean {
  return line.some(([bx, bz], i) => {
    if (!i) return false;
    const [ax, az] = line[i - 1];
    const [dx, dz] = [bx - ax, bz - az];
    const t = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz);
    return t >= 0 && t <= 1 && Math.hypot(ax + dx * t - x, az + dz * t - z) < SAME_LINE_M;
  });
}

/** What is left of a line where none of `others` runs along it: its corners, and the ends of each piece. */
function without(points: Point[], others: Point[][]): Point[][] {
  const pieces: { point: Point; isCorner: boolean }[][] = [[]];
  const put = (point: Point, isCorner: boolean) => {
    if (others.some((other) => runsAlong(point, other))) pieces.push([]);
    else pieces[pieces.length - 1].push({ point, isCorner });
  };
  for (let i = 1; i < points.length; i++) {
    const [[ax, az], [bx, bz]] = [points[i - 1], points[i]];
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / CUT_STEP_M));
    for (let k = 0; k < steps; k++) put([ax + ((bx - ax) * k) / steps, az + ((bz - az) * k) / steps], k === 0);
  }
  put(points[points.length - 1], true);
  return pieces
    .filter((piece) => piece.length > 1)
    .map((piece) => piece.filter(({ isCorner }, k) => isCorner || k === 0 || k === piece.length - 1).map(({ point }) => point));
}

/** How far under the road lies the ground a lane past open grass is banked up on; it is drawn over the town's. */
function belowLane(pit: PitLane | undefined, atM: number, lapM: number, offsetM: number): number {
  if (!pit?.grassIsland) return Infinity;
  const m = atM > lapM / 2 ? atM - lapM : atM;
  const next = pit.lane.findIndex((row) => row.atM >= m);
  if (next < 1) return Infinity;
  const [from, to] = [pit.lane[next - 1], pit.lane[next]];
  if (from.outer === null || to.outer === null) return Infinity;
  const outer = from.outer + ((to.outer - from.outer) * (m - from.atM)) / (to.atM - from.atM);
  const share = Math.max(0, offsetM - outer) / BANK.widthM;
  return share > 1 ? Infinity : BANK.sinkM + share * (BANK.dropM - BANK.sinkM);
}

/** Undefined where the map is too thin to say, so the caller keeps its generic wall. */
export function surveyBarriers(
  ways: BarrierWay[],
  overrides: CityOverrides | null,
  lapLonLat: [number, number][],
  plane: ScenePlane,
  tunnels: Pick<TunnelMask, "buried">,
  groundAt: (x: number, z: number) => number,
  pit?: PitLane,
): SurveyedBarrier[] | undefined {
  const toScene = ([lon, lat]: [number, number]): Point => [plane.x(lon), plane.z(lat)];
  const kinds = overrides?.barriers?.kinds ?? {};
  const mapped = (overrides?.barriers?.isWhole ? [] : ways).flatMap(({ kind, points }) =>
    wallsOf(points.map(toScene)).map((wall) => ({ kind: kinds[kind] ?? kind, points: wall })),
  );
  const fences = mapped.filter(({ kind }) => kind === "fence").map(({ points }) => points);
  const added = (overrides?.barriers?.add ?? []).flatMap((line) =>
    wallsOf(line.points.map(toScene)).map((points) => ({ ...line, points })),
  );
  const drawn = added.map((line) => {
    const { kind, rows, color, second, blockM, points } = line;
    const along = resample(points);
    const fenced = color && along.filter((point) => fences.some((other) => runsAlong(point, other))).length;
    const fence = line.fence || (fenced && fenced >= along.length * FENCED_SHARE);
    return { kind, ...(fence && { fence: true }), ...(rows && { rows }), ...(color && { color }), ...(second && { second }), ...(blockM && { blockM }), points };
  });
  // The paint was read off the barrier the map has bare: one of the two stands, and carries the fence.
  const painted = drawn.filter(({ color }) => color);
  const inPlaceOf = ({ kind, color }: { kind: SurveyedBarrier["kind"]; color?: string }) =>
    color ? [] : painted.filter(({ fence }) => kind !== "fence" || fence).map(({ points }) => points);
  if (!mapped.length && !drawn.length) return undefined;

  const lap = lapLonLat.map(toScene);
  const alongM = [0];
  for (let i = 1; i < lap.length; i++) {
    alongM.push(alongM[i - 1] + Math.hypot(lap[i][0] - lap[i - 1][0], lap[i][1] - lap[i - 1][1]));
  }
  const nearest = ([x, z]: Point) => {
    let index = 0;
    let best = Infinity;
    for (let i = 0; i < lap.length; i++) {
      const d = (lap[i][0] - x) ** 2 + (lap[i][1] - z) ** 2;
      if (d < best) [best, index] = [d, i];
    }
    return { index, distance: Math.sqrt(best) };
  };

  const bins = Math.ceil(alongM[alongM.length - 1] / COVERAGE_BIN_M);
  const covered = new Set<number>();
  const out: SurveyedBarrier[] = [];
  const keep = (line: Omit<SurveyedBarrier, "points">, points: Point[], reachM: number) => {
    const { kind, fence, rows, color, second } = line;
    let run: SurveyedBarrier["points"] = [];
    const close = () => {
      const lengthM = run.reduce((sum, [x, , z], i) => sum + (i && Math.hypot(x - run[i - 1][0], z - run[i - 1][2])), 0);
      if (run.length > 1 && (color || lengthM > SCRAP_M)) {
        const middle = Math.floor((run.length - 1) / 2);
        const [[ax, , az], [bx, , bz]] = [run[middle], run[middle + 1]];
        const road = lap[nearest([ax, az]).index];
        if ((bz - az) * (ax - road[0]) + (bx - ax) * (road[1] - az) < 0) run.reverse();
        out.push({ kind, ...(fence && { fence }), ...(rows && { rows }), ...(color && { color }), ...(second && { second }), points: run });
      }
      run = [];
    };
    for (const point of points) {
      const { index, distance } = nearest(point);
      const y = groundAt(point[0], point[1]);
      const [lon, lat] = lapLonLat[index];
      if (distance > reachM || distance < ROAD_CLEARANCE_M || Number.isNaN(y) || tunnels.buried(lon, lat)) {
        close();
        continue;
      }
      const [near, far] = LEVEL_WITH_ROAD_M;
      const lift = TRACK_SURFACE_RAISE * Math.min(1, Math.max(0, (far - distance) / (far - near)));
      const [a, b] = [lap[index], lap[(index + 1) % lap.length]];
      const right = (b[0] - a[0]) * (point[1] - a[1]) - (b[1] - a[1]) * (point[0] - a[0]) > 0;
      const bank = right === !pit?.isLeft ? groundAt(a[0], a[1]) + TRACK_SURFACE_RAISE - belowLane(pit, alongM[index], alongM[alongM.length - 1], distance) : -Infinity;
      run.push([point[0], Math.max(y + lift, bank), point[1]].map((v) => Number(v.toFixed(2))) as [number, number, number]);
      covered.add(Math.floor(alongM[index] / COVERAGE_BIN_M) * 2 + Number(right));
    }
    close();
  };

  const stand = (line: (typeof drawn)[number], reachM: number) => {
    for (const piece of without(line.points, inPlaceOf(line))) keep(line, line.second ? evenly(piece, line.blockM ?? BLOCK_M) : resample(piece), reachM);
  };
  // What is drawn by hand is the circuit's, however deep the run-off before it.
  for (const line of drawn) stand(line, Infinity);
  for (const line of mapped) {
    const points = resample(line.points);
    // Grounds and grandstands are fenced too; only what faces the road is the circuit's.
    const near = points.filter((point) => nearest(point).distance <= BARRIER_REACH_M);
    const facing = near.filter((point) => {
      const road = lap[nearest(point).index];
      return !mapped.some(
        (other) =>
          other !== line && other.points.some((p, i) => i > 0 && crosses(point, road, other.points[i - 1], p)),
      );
    });
    if (near.length && facing.length * 2 >= near.length) stand(line, BARRIER_REACH_M);
  }
  return covered.size / (bins * 2) >= MIN_COVERAGE ? out : undefined;
}
