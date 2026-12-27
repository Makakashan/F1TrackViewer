/**
 * Streets on a hillside, level kerb to kerb. A town on a slope is built in benches: the street
 * is flat and the bank or the wall beside it takes the drop. The belts' filter averages a
 * bench away, which left the paint lying askew on a smooth slope.
 */

import { BELT_RADIUS_M, type Corridor } from "./belts";
import { drawnStreets } from "./ground-map";
import { DEFAULT_TRACK_HALF_WIDTH_M, DEFAULT_VERGE_M, ROAD_FLOOR_M, type HeightField } from "./heightfield";
import type { StreetWay, SurfaceWay } from "./overpass";
import type { ScenePlane } from "./plane";

/** Level ground kept past the painted edge: a kerb and a pavement. */
const SHOULDER_M = 0.8;
/** Along a street its level is read this often. */
const STEP_M = 4;
/** How far the map's line may lie off the bench in the survey, and the step it is looked for in. */
const STRAY_M = 4;
const PROBE_M = 1;
/** How much its neighbours say against the survey, and the passes it takes to settle: about 20 m of street. */
const STIFFNESS = 25;
const SETTLE_PASSES = 400;
/** Ground this far either side that falls less than this needs no bench. */
const BESIDE_M = 8;
const FLAT_M = 1;
/** Samples of bench carried on into flat ground, so it does not end on the slope. */
const RUN_OUT = 3;
/** Distances are answered this far outside a bench. */
const REACH_M = 8;
const BUCKET_M = 16;
/** The lap is a bench too, out to its verge. A street beside it may take this much of that, less the bank between. */
const LAP_HALF_M = DEFAULT_TRACK_HALF_WIDTH_M + DEFAULT_VERGE_M;
const LAP_CLEAR_M = LAP_HALF_M - 2.5;
/** A street on the verge at another level than this is on the far side of a wall. */
const WALL_M = 2;
/** Off the shore, whose cells have an edge of their own. */
const SHORE_CLEAR_M = 9;
/** Benches stop short of the far belt, whose cell is wider than a street. */
const TOWN_M = BELT_RADIUS_M.city - 40;

/** Benches at levels further apart than this keep a bank between them, this wide. */
const BANK_FROM_M = 0.6;
const BANK_M = 1;
/** How sharply that bank opens, in metres of room per metre of level: two streets that part do not tear at once. */
const BANK_OPENS = 10;

/** Steps to a cell's side its edge is looked for in, and how far it may then be straightened. */
const EDGE_STEPS = 4;
const EDGE_SLACK_M = 0.08;
/** An edge keeps this far from its cell's corners: laid through one it is welded to it, and the bench tears. */
const CORNER_CLEAR_M = 0.1;

interface Way {
  points: [number, number][];
  widthM: number;
  isLap: boolean;
}

interface Sample {
  x: number;
  z: number;
  level: number;
}

interface Segment {
  a: Sample;
  b: Sample;
  halfM: number;
  isLap: boolean;
}

export interface Benches {
  /** Metres inside the nearest bench, negative outside it, and its level there. Null where there is none about. */
  at(x: number, z: number): { insideM: number; level: number } | null;
}

/** Where the ground is not painted no street shows, and the filter's own slope is enough. */
export const NO_BENCHES: Benches = { at: () => null };

/** An edge's own vertices come back this far outside it, off chords and quantisation. */
const ON_EDGE_M = 0.25;

/** The bench's level where the mesh stands on one, its edge included, and NaN elsewhere. */
export function benchLevelAt(benches: Benches, x: number, z: number): number {
  const bench = benches.at(x, z);
  return bench && bench.insideM > -ON_EDGE_M ? bench.level : Number.NaN;
}

/** The benches of a town: under the lap in the open, and under every street the ground's paint shows. */
export function buildTownBenches(
  streets: StreetWay[],
  surfaces: SurfaceWay[],
  field: HeightField,
  plane: ScenePlane,
  corridor: Corridor,
  buried: (lon: number, lat: number) => boolean,
  landAt: (x: number, z: number) => number,
  camberAt: (x: number, z: number) => number,
): Benches {
  const ways: Way[] = drawnStreets(streets, surfaces, plane)
    .filter((way) => !way.area)
    .map((way) => ({ points: way.points, widthM: way.lanes + 2 * SHOULDER_M, isLap: false }));
  let open: [number, number][] = [];
  for (const point of [...field.trackProfile.coords, null]) {
    if (point && !buried(...point)) open.push(point);
    else {
      if (open.length > 1) ways.push({ points: open, widthM: 2 * LAP_HALF_M, isLap: true });
      open = [];
    }
  }

  return buildBenches(
    ways,
    field,
    plane,
    (x, z, isLap) => {
      const lapM = corridor.distance(x, z);
      const isClear = isLap || (lapM < LAP_CLEAR_M && buried(plane.lon(x), plane.lat(z)));
      return Math.min(isClear ? Infinity : lapM - LAP_CLEAR_M, landAt(x, z) - SHORE_CLEAR_M, TOWN_M - lapM);
    },
    (x, z) => {
      const { distanceM, footX, footZ } = corridor.measure(x, z);
      if (distanceM > LAP_HALF_M || buried(plane.lon(x), plane.lat(z))) return Number.NaN;
      return field.heightAt(plane.lon(footX), plane.lat(footZ)) + camberAt(x, z);
    },
    camberAt,
  );
}

export function buildBenches(
  ways: Way[],
  field: HeightField,
  plane: ScenePlane,
  /** Metres clear of whatever else shapes the ground: the lap's own verge, the shore. */
  clearM: (x: number, z: number, isLap: boolean) => number,
  /** The lap's level on its verge, NaN elsewhere: a street comes up to meet it. */
  lapLevel: (x: number, z: number) => number = () => Number.NaN,
  /** What the lap's camber adds to its level here: a banked corner is no level bench. */
  camberAt: (x: number, z: number) => number = () => 0,
): Benches {
  const survey = (x: number, z: number) => field.heightAt(plane.lon(x), plane.lat(z));

  // Ways that share a node of the map share a sample, so a junction is one level.
  const samples: (Sample & { read: number; around: number[]; isSteep: boolean; isHeld: boolean })[] = [];
  const shared = new Map<string, number>();
  const segments: { a: number; b: number; halfM: number; isLap: boolean }[] = [];
  for (const way of ways) {
    const halfM = way.widthM / 2;
    let last = -1;
    way.points.forEach((point, k) => {
      const [x, z] = [plane.x(point[0]), plane.z(point[1])];
      const from = last < 0 ? { x, z } : samples[last];
      const [dx, dz] = [x - from.x, z - from.z];
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / STEP_M));
      const next = way.points[Math.min(k + 1, way.points.length - 1)];
      const along = k ? [dx, dz] : [plane.x(next[0]) - x, plane.z(next[1]) - z];
      const length = Math.hypot(along[0], along[1]) || 1;
      const side = { x: -along[1] / length, z: along[0] / length };
      for (let step = k ? 1 : steps; step <= steps; step++) {
        const at = { x: from.x + (dx * step) / steps, z: from.z + (dz * step) / steps };
        const key = step === steps ? point.join() : "";
        let index = key ? (shared.get(key) ?? -1) : -1;
        if (index < 0) {
          const own = way.isLap ? Number.NaN : benchLevel(survey, at, side, halfM - SHOULDER_M);
          const lap = lapLevel(at.x, at.z);
          // A street that ends at the lap's verge joins it, and one that runs on it shares it, unless a wall parts them.
          const isWayEnd = key && (k === 0 || k === way.points.length - 1);
          const isHeld = way.isLap || (!Number.isNaN(lap) && (isWayEnd || !(Math.abs(own - lap) > WALL_M)));
          const read = Math.max(ROAD_FLOOR_M, isHeld ? lap : own);
          index = samples.push({ ...at, level: read, read, around: [], isSteep: isSteep(survey, at, side, halfM), isHeld }) - 1;
          if (key) shared.set(key, index);
        }
        if (last >= 0 && last !== index) {
          segments.push({ a: last, b: index, halfM, isLap: way.isLap });
          samples[last].around.push(index);
          samples[index].around.push(last);
        }
        last = index;
      }
    });
  }

  for (let pass = 0; pass < SETTLE_PASSES; pass++) {
    for (const sample of samples) {
      let [sum, count] = [0, 0];
      for (const i of sample.around) {
        if (Number.isNaN(samples[i].level)) continue;
        sum += samples[i].level;
        count++;
      }
      // An end is held by the survey alone: one neighbour says nothing about the grade.
      if (count < 2 || sample.isHeld || Number.isNaN(sample.read)) continue;
      sample.level = (sample.read + (STIFFNESS * sum) / count) / (1 + STIFFNESS);
    }
  }
  for (let pass = 0; pass < RUN_OUT; pass++) {
    const reached = samples.filter((sample) => sample.isSteep || sample.around.some((i) => samples[i].isSteep));
    for (const sample of reached) sample.isSteep = true;
  }

  const buckets = new Map<string, Segment[]>();
  for (const { a: i, b: j, halfM, isLap } of segments) {
    const [a, b] = [samples[i], samples[j]];
    if (!a.isSteep || !b.isSteep || Number.isNaN(a.level + b.level)) continue;
    const reach = halfM + REACH_M;
    for (let c = Math.floor((Math.min(a.x, b.x) - reach) / BUCKET_M); c <= (Math.max(a.x, b.x) + reach) / BUCKET_M; c++) {
      for (let r = Math.floor((Math.min(a.z, b.z) - reach) / BUCKET_M); r <= (Math.max(a.z, b.z) + reach) / BUCKET_M; r++) {
        const key = `${c},${r}`;
        const list = buckets.get(key);
        if (list) list.push({ a, b, halfM, isLap });
        else buckets.set(key, [{ a, b, halfM, isLap }]);
      }
    }
  }

  return {
    at(x, z) {
      const clear = [clearM(x, z, false), clearM(x, z, true)];
      const near = (buckets.get(`${Math.floor(x / BUCKET_M)},${Math.floor(z / BUCKET_M)}`) ?? []).map(({ a, b, halfM, isLap }) => {
        const [dx, dz] = [b.x - a.x, b.z - a.z];
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
        const insideM = Math.min(halfM - Math.hypot(x - a.x - dx * t, z - a.z - dz * t), clear[Number(isLap)]);
        return { insideM, level: a.level + (b.level - a.level) * t + (isLap ? camberAt(x, z) : 0), isLap };
      });
      if (!near.length) return null;
      /** Room to spare where two levels are as good as one. */
      const slack = (a: number, b: number) => Math.max(0, BANK_FROM_M - Math.abs(a - b)) * BANK_OPENS;
      // The lap's verge gives way to a street: cut short, the street's asphalt ran down the wall.
      for (const lap of near) {
        if (!lap.isLap) continue;
        for (const street of near) {
          if (!street.isLap) lap.insideM = Math.min(lap.insideM, slack(street.level, lap.level) - street.insideM - BANK_M);
        }
      }
      const best = near.reduce((a, b) => (b.insideM > a.insideM ? b : a));
      // Two streets side by side at two levels each give way half the bank.
      let insideM = best.insideM;
      for (const other of near) {
        insideM = Math.min(insideM, (best.insideM - other.insideM - BANK_M) / 2 + slack(other.level, best.level));
      }
      return { insideM, level: best.level };
    },
  };
}

type Survey = (x: number, z: number) => number;
type Spot = { x: number; z: number };

/** The level of the flattest strip as wide as the street, near where the map draws it. */
function benchLevel(survey: Survey, at: Spot, side: Spot, halfM: number): number {
  let best = { score: Infinity, level: Number.NaN };
  for (let stray = -STRAY_M; stray <= STRAY_M; stray += PROBE_M) {
    const heights: number[] = [];
    for (let across = -halfM; across <= halfM; across += PROBE_M) {
      const height = survey(at.x + side.x * (stray + across), at.z + side.z * (stray + across));
      if (!Number.isNaN(height)) heights.push(height);
    }
    if (!heights.length) continue;
    heights.sort((a, b) => a - b);
    // Off the line it has to be clearly flatter to win.
    const score = heights[heights.length - 1] - heights[0] + Math.abs(stray) * 0.2;
    if (score < best.score) best = { score, level: heights[heights.length >> 1] };
  }
  return best.level;
}

function isSteep(survey: Survey, at: Spot, side: Spot, halfM: number): boolean {
  let [lowest, highest] = [Infinity, -Infinity];
  for (let across = -halfM - BESIDE_M; across <= halfM + BESIDE_M; across += 2) {
    const height = survey(at.x + side.x * across, at.z + side.z * across);
    if (Number.isNaN(height)) continue;
    lowest = Math.min(lowest, height);
    highest = Math.max(highest, height);
  }
  return highest - lowest > FLAT_M;
}

/** A bench's edge inside one cell, as [ax, ay, az, bx, by, bz] pieces. */
export function benchEdges(benches: Benches, x0: number, z0: number, cell: number): number[][] {
  const middle = benches.at(x0 + cell / 2, z0 + cell / 2);
  if (!middle || Math.abs(middle.insideM) > cell) return [];
  const step = cell / EDGE_STEPS;
  const nodes = Array.from({ length: (EDGE_STEPS + 1) ** 2 }, (_, i) => {
    const [x, z] = [x0 + (i % (EDGE_STEPS + 1)) * step, z0 + Math.floor(i / (EDGE_STEPS + 1)) * step];
    return { x, z, insideM: benches.at(x, z)?.insideM ?? -REACH_M };
  });
  const pieces: [Spot3, Spot3][] = [];
  for (let square = 0; square < EDGE_STEPS ** 2; square++) {
    const first = square + Math.floor(square / EDGE_STEPS);
    const corners = [first, first + 1, first + EDGE_STEPS + 2, first + EDGE_STEPS + 1].map((i) => nodes[i]);
    const crossings: Spot3[] = [];
    corners.forEach((from, i) => {
      const to = corners[(i + 1) % 4];
      if (from.insideM > 0 === to.insideM > 0) return;
      // Always from the same end, so the cell across this side finds the same point.
      const [a, b] = from.x + from.z <= to.x + to.z ? [from, to] : [to, from];
      const t = Math.max(CORNER_CLEAR_M / step, Math.min(1 - CORNER_CLEAR_M / step, a.insideM / (a.insideM - b.insideM)));
      // The level of the end that is on the bench: at a bank's far side the nearest one is another street.
      const inside = a.insideM > 0 ? a : b;
      const [x, z] = [a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t];
      const [there, own] = [benches.at(x, z), benches.at(inside.x, inside.z)!];
      const isOwn = there && Math.abs(there.level - own.level) < BANK_FROM_M;
      crossings.push([x, isOwn ? there.level : own.level, z]);
    });
    if (crossings.length === 2) pieces.push([crossings[0], crossings[1]]);
    if (crossings.length === 4) {
      // A saddle: the edge keeps clear of the two corners that are inside.
      const turn = corners[0].insideM > 0 ? 0 : 1;
      for (const [i, j] of turn ? [[0, 1], [2, 3]] : [[3, 0], [1, 2]]) pieces.push([crossings[i], crossings[j]]);
    }
  }
  return joinPieces(pieces).flatMap((line) => {
    const kept = straighten(line);
    return kept.slice(1).map((point, i) => [...kept[i], ...point]);
  });
}

type Spot3 = [number, number, number];

/** Pieces that share an end, as whole lines. */
function joinPieces(pieces: [Spot3, Spot3][]): Spot3[][] {
  const isSame = (a: Spot3, b: Spot3) => Math.abs(a[0] - b[0]) + Math.abs(a[2] - b[2]) < 1e-6;
  const lines: Spot3[][] = [];
  const left = [...pieces];
  while (left.length) {
    const line: Spot3[] = [...left.pop()!];
    for (let i = 0; i < left.length; i++) {
      const [a, b] = left[i];
      if (isSame(a, line[line.length - 1])) line.push(b);
      else if (isSame(b, line[line.length - 1])) line.push(a);
      else if (isSame(a, line[0])) line.unshift(b);
      else if (isSame(b, line[0])) line.unshift(a);
      else continue;
      left.splice(i, 1);
      i = -1;
    }
    lines.push(line);
  }
  return lines;
}

/** The line without the points it hardly bends at. Its ends lie on the cell's rim and stay. */
function straighten(line: Spot3[]): Spot3[] {
  const [first, last] = [line[0], line[line.length - 1]];
  const [dx, dz] = [last[0] - first[0], last[2] - first[2]];
  const length = Math.hypot(dx, dz);
  let [worst, at] = [EDGE_SLACK_M, 0];
  for (let i = 1; i < line.length - 1; i++) {
    const [x, z] = [line[i][0] - first[0], line[i][2] - first[2]];
    const off = length > 1e-6 ? Math.abs(x * dz - z * dx) / length : Math.hypot(x, z);
    if (off > worst) [worst, at] = [off, i];
  }
  if (!at) return [first, last];
  return [...straighten(line.slice(0, at + 1)), ...straighten(line.slice(at)).slice(1)];
}
