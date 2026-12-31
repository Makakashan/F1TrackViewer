import * as THREE from "three";
import { BRAKING_G } from "@/lib/race/speed-profile";
import { fastLaneMiddle, garagePlaces, lanePlace, pitSide, type PitLane } from "@/lib/track/pit-lane";
import type { CamberLay } from "@/lib/track/track-camber";
import { halfWidthAt, type HalfWidth } from "@/lib/track/track-geometry";

/** The way through the pits as a car drives it: off the road, down the fast lane and back, one sample a metre. */
export interface PitRoute {
  /** Metres of it; sample `i` lies `i` metres in. */
  lengthM: number;
  /** x, y, z of each sample, on the surface. */
  points: Float32Array;
  /** The way up from the surface there, three numbers a sample: the lane climbs away from the road. */
  ups: Float32Array;
  /** Which way a car points there, about y. */
  yaw: Float32Array;
  /** Metres past the start line, negative before it. Never runs back, though the road into Monaco's pits does. */
  atM: Float32Array;
  /** The most a car does there, in m/s. */
  speeds: Float32Array;
  /** The way right of a lap's travel is to a box, or left. */
  boxShiftM: number;
  /** Where each team's box is along the route, from the pit entry on. */
  boxes: number[];
  /** Off the lap's middle, right of travel, where it leaves the lap and where it is back on it. */
  startLateral: number;
  endLateral: number;
  /** Against the road's own direction at both. */
  startHeading: number;
  endHeading: number;
}

/** The speed limit in the pits, and Monaco's: there is no room there for more. */
export const PIT_LIMIT_MS = 80 / 3.6;
const PIT_LIMIT_SLOW_MS = 60 / 3.6;
const SLOW_PITS = new Set(["mc-1929"]);
export const pitLimitFor = (circuitId: string) => (SLOW_PITS.has(circuitId) ? PIT_LIMIT_SLOW_MS : PIT_LIMIT_MS);

/** Between two samples of the lane; its own roads keep the points they were measured at. */
const LANE_STEP_M = 8;
/** Clear of the edge line where the lane is still the road. */
const EDGE_M = 2;
/** The lane's middle and a road that carries it on are not measured to join: this much is left to the curve. */
const JOIN_M = 12;
/** On and off the road it takes this long to be on the edge, where the lane has no road of its own. */
const MERGE_M = 30;
/** Off the racing line and on cool tyres a car corners at less than on the lap. */
const LATERAL_G = 2.6;
const LEAVING_G = 1.2;
const TOP_MS = 85;
const G = 9.81;
/** From the middle of the fast lane to the middle of a box. */
const BOX_SHIFT_M = 4.35;
/** Bends are read over this far either way, or every measured point is one. */
const BEND_REACH_M = 6;
const SMOOTH_M = 7;
const NEAREST_M = 4;

export function buildPitRoute({ pit, curve, halfWidth, startS, limitMs, raise, lay }: {
  pit: PitLane;
  curve: THREE.CatmullRomCurve3;
  halfWidth: HalfWidth;
  /** Where the start line is, which the race counts from. */
  startS: number;
  limitMs: number;
  /** Height of the driving surface over the curve. */
  raise: number;
  lay?: CamberLay | null;
}): PitRoute {
  const lapM = curve.getLength();
  const shareOf = (m: number) => (((m / lapM) % 1) + 1) % 1;
  const roadAt = (m: number) => halfWidthAt(halfWidth, shareOf(m));
  const hand = pitSide(pit);

  const way: [atM: number, offsetM: number, liftM: number][] = [];
  const from = pit.lane[0].atM;
  const to = pit.lane[pit.lane.length - 1].atM;
  const onEdge = (m: number) => way.push([m, roadAt(m) - EDGE_M, 0]);
  if (pit.entry) {
    // Straight on first: into Monaco's the turn starts at the first point measured.
    const [m0, o0] = pit.entry.points[0];
    way.push([m0 - JOIN_M, o0, 0]);
    for (const [m, o, lift = 0] of pit.entry.points) way.push([m, o, lift]);
  } else for (const m of [from - MERGE_M, from - MERGE_M / 2]) onEdge(m);
  const joinedM = pit.entry ? Math.max(from, way[way.length - 1][0]) + JOIN_M : from;
  const leftM = pit.exit && pit.exit.points[0][0] - to < JOIN_M ? pit.exit.points[0][0] - JOIN_M : to;
  for (let m = joinedM; m <= leftM; m += LANE_STEP_M) way.push([m, fastLaneMiddle(pit, m, roadAt(m)), 0]);
  if (pit.exit) {
    // Between the lane's end and its own road out, a car keeps to the edge of the lap.
    for (let m = leftM + JOIN_M; m < pit.exit.points[0][0] - JOIN_M; m += LANE_STEP_M) onEdge(m);
    for (const [m, o, lift = 0] of pit.exit.points) way.push([m, o, lift]);
  } else {
    for (const m of [to + MERGE_M / 2, to + MERGE_M]) onEdge(m);
  }

  // Inside a corner the lap's own distances bunch up and fold: two points of a road may be one place,
  // and a later one may lie behind it.
  const places: THREE.Vector3[] = [];
  const kept = way.filter(([m, o, lift]) => {
    const place = lanePlace(pit, curve, halfWidth, raise, m, o, lift);
    const [before, last] = places.slice(-2);
    if (before && place.distanceTo(last ?? before) < NEAREST_M) return false;
    if (last && place.clone().sub(last).dot(last.clone().sub(before)) < 0) return false;
    places.push(place);
    return true;
  });
  const path = new THREE.CatmullRomCurve3(places, false, "centripetal");
  const divisions = kept.length * 24;
  const lengths = path.getLengths(divisions);
  const lengthM = Math.floor(lengths[divisions]);
  const count = lengthM + 1;
  const points = new Float32Array(count * 3);
  const ups = new Float32Array(count * 3);
  const slopes = kept.map(([m, o, lift]) => {
    // Its own roads in and out lie level across.
    if ((pit.entry && m < joinedM) || (pit.exit && m > to)) return new THREE.Vector3(0, 1, 0);
    const [near, far] = [o - 0.5, o + 0.5].map((offset) => lanePlace(pit, curve, halfWidth, raise, m, offset, lift));
    return new THREE.Vector3(near.x - far.x, 0, near.z - far.z).multiplyScalar(far.y - near.y).setY(1).normalize();
  });
  const atM = new Float32Array(count);
  const startM = startS * lapM;
  const pastLine = (m: number) => {
    const past = (((m - startM) % lapM) + lapM) % lapM;
    return past > lapM / 2 ? past - lapM : past;
  };
  const spot = new THREE.Vector3();
  for (let i = 0, k = 0; i < count; i++) {
    while (k < divisions - 1 && lengths[k + 1] < i) k++;
    const t = (k + (i - lengths[k]) / Math.max(1e-6, lengths[k + 1] - lengths[k])) / divisions;
    path.getPoint(Math.min(1, t), spot).toArray(points, i * 3);
    const at = Math.min(kept.length - 1.001, t * (kept.length - 1));
    const [a, b] = [kept[Math.floor(at)][0], kept[Math.floor(at) + 1][0]];
    const m = pastLine(a + (b - a) * (at % 1));
    spot.copy(slopes[Math.floor(at)]).lerp(slopes[Math.floor(at) + 1], at % 1).normalize().toArray(ups, i * 3);
    atM[i] = i ? Math.max(atM[i - 1], m) : m;
  }
  smooth(points, SMOOTH_M);
  if (lay) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(points, 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(ups, 3));
    lay(geometry);
  }

  const yaw = new Float32Array(count);
  const speeds = new Float32Array(count);
  const x = (i: number) => points[Math.min(count - 1, Math.max(0, i)) * 3];
  const z = (i: number) => points[Math.min(count - 1, Math.max(0, i)) * 3 + 2];
  for (let i = 0; i < count; i++) yaw[i] = Math.atan2(x(i + 2) - x(i - 2), z(i + 2) - z(i - 2));
  const [limitFrom, limitTo] = pit.limit.map(pastLine);
  for (let i = 0; i < count; i++) {
    const [a, b] = [Math.max(0, i - BEND_REACH_M), Math.min(count - 1, i + BEND_REACH_M)];
    const bend = Math.abs(turn(yaw[a], yaw[b])) / (b - a);
    speeds[i] = Math.min(TOP_MS, Math.sqrt((LATERAL_G * G) / Math.max(bend, 1e-4)));
    if (atM[i] >= limitFrom && atM[i] <= limitTo) speeds[i] = Math.min(speeds[i], limitMs);
  }
  for (let i = count - 2; i >= 0; i--) speeds[i] = Math.min(speeds[i], Math.sqrt(speeds[i + 1] ** 2 + 2 * BRAKING_G * 0.7 * G));
  for (let i = 1; i < count; i++) speeds[i] = Math.min(speeds[i], Math.sqrt(speeds[i - 1] ** 2 + 2 * LEAVING_G * G));

  const boxes = garagePlaces(pit).map(({ from: m, teamM }) => {
    const mid = pastLine(m + teamM / 2);
    const found = atM.findIndex((at) => at >= mid);
    return found < 0 ? lengthM / 2 : found;
  });
  const headingAt = (i: number, m: number) => {
    const along = curve.getTangentAt(shareOf(m));
    return turn(yaw[i], Math.atan2(along.x, along.z));
  };
  const lastWay = way[way.length - 1];
  return {
    lengthM, points, ups, yaw, atM, speeds, boxes,
    boxShiftM: hand * (pit.garages.facesAway ? -1 : 1) * BOX_SHIFT_M,
    startLateral: hand * way[0][1],
    endLateral: hand * Math.min(lastWay[1], roadAt(lastWay[0]) - EDGE_M),
    startHeading: headingAt(0, way[0][0]),
    endHeading: headingAt(count - 1, lastWay[0]),
  };
}

/** Each point is the mean of those round it, evenly less toward both ends, which stay where they are. */
function smooth(points: Float32Array, reach: number) {
  const from = points.slice();
  const count = points.length / 3;
  for (let i = 0; i < count; i++) {
    const near = Math.min(reach, i, count - 1 - i);
    for (let axis = 0; axis < 3; axis++) {
      let sum = 0;
      for (let k = -near; k <= near; k++) sum += from[(i + k) * 3 + axis];
      points[i * 3 + axis] = sum / (2 * near + 1);
    }
  }
}

/** The short way from one bearing to another. */
export function turn(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

/** A sample between two of them. */
export function routeAt(values: Float32Array, u: number): number {
  const last = values.length - 1;
  const at = Math.min(last, Math.max(0, u));
  const i = Math.min(last - 1, Math.floor(at));
  return values[i] + (values[i + 1] - values[i]) * (at - i);
}

/** What a stop costs over driving past, standing time and all. */
export function pitLossS(route: PitRoute, standingS: number, passS: number): number {
  let inside = standingS;
  for (let i = 0; i < route.lengthM; i++) inside += 1 / Math.max(5, (route.speeds[i] + route.speeds[i + 1]) / 2);
  // Down to a stop from the limit and back up to it.
  return inside + 2 - passS;
}
