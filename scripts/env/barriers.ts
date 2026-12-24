/** The barriers that really stand beside a lap: mapped lines and hand-drawn ones, set on the ground. */

import { TRACK_SURFACE_RAISE } from "../../src/lib/scene-config";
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
/** A side is surveyed where a line stands beside this much of the lap; less is a patchy map. */
const MIN_COVERAGE = 0.5;
const COVERAGE_BIN_M = 10;

/** The road is drawn above its ground: a wall this close stands level with it, one past the second on the ground. */
const LEVEL_WITH_ROAD_M = [13, 17];

type Point = [number, number];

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

function crosses(a: Point, b: Point, c: Point, d: Point): boolean {
  const side = (p: Point, q: Point, r: Point) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/** Undefined where the map is too thin to say, so the caller keeps its generic wall. */
export function surveyBarriers(
  ways: BarrierWay[],
  overrides: CityOverrides | null,
  lapLonLat: [number, number][],
  plane: ScenePlane,
  tunnels: Pick<TunnelMask, "buried">,
  groundAt: (x: number, z: number) => number,
): SurveyedBarrier[] | undefined {
  const toScene = ([lon, lat]: [number, number]): Point => [plane.x(lon), plane.z(lat)];
  const kinds = overrides?.barriers?.kinds ?? {};
  const mapped = ways.map(({ kind, points }) => ({ kind: kinds[kind] ?? kind, points: points.map(toScene) }));
  const drawn = (overrides?.barriers?.add ?? []).map(({ kind, fence, rows, color, points }) => ({
    kind,
    ...(fence && { fence }),
    ...(rows && { rows }),
    ...(color && { color }),
    points: points.map(toScene),
  }));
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
  const keep = (line: Omit<SurveyedBarrier, "points">, points: Point[]) => {
    const { kind, fence, rows, color } = line;
    let run: SurveyedBarrier["points"] = [];
    const close = () => {
      if (run.length > 1) {
        const middle = Math.floor((run.length - 1) / 2);
        const [[ax, , az], [bx, , bz]] = [run[middle], run[middle + 1]];
        const road = lap[nearest([ax, az]).index];
        if ((bz - az) * (ax - road[0]) + (bx - ax) * (road[1] - az) < 0) run.reverse();
        out.push({ kind, ...(fence && { fence }), ...(rows && { rows }), ...(color && { color }), points: run });
      }
      run = [];
    };
    for (const point of points) {
      const { index, distance } = nearest(point);
      const y = groundAt(point[0], point[1]);
      const [lon, lat] = lapLonLat[index];
      if (distance > BARRIER_REACH_M || distance < ROAD_CLEARANCE_M || Number.isNaN(y) || tunnels.buried(lon, lat)) {
        close();
        continue;
      }
      const [near, far] = LEVEL_WITH_ROAD_M;
      const lift = TRACK_SURFACE_RAISE * Math.min(1, Math.max(0, (far - distance) / (far - near)));
      run.push([point[0], y + lift, point[1]].map((v) => Number(v.toFixed(2))) as [number, number, number]);
      const [a, b] = [lap[index], lap[(index + 1) % lap.length]];
      const right = (b[0] - a[0]) * (point[1] - a[1]) - (b[1] - a[1]) * (point[0] - a[0]) > 0;
      covered.add(Math.floor(alongM[index] / COVERAGE_BIN_M) * 2 + Number(right));
    }
    close();
  };

  for (const line of drawn) keep(line, resample(line.points));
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
    if (near.length && facing.length * 2 >= near.length) keep(line, points);
  }
  return covered.size / (bins * 2) >= MIN_COVERAGE ? out : undefined;
}
