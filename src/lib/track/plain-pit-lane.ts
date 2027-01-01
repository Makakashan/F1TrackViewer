import * as THREE from "three";
import type { PitLane } from "@/lib/track/pit-lane";
import { halfWidthAt, type HalfWidth } from "@/lib/track/track-geometry";

/** A pit lane for a circuit whose own is not measured yet: a strip beside its start line, on the inside of the lap. */

/** As far as the straight goes, up to this much of it either way. */
const REACH_M = { before: 340, after: 300 };
const STEP_M = 10;
/** A bend tighter than this ends the straight. */
const STRAIGHT_RADIUS_M = 220;
/** The lane parts from the road and joins it over this much. */
const TAPER_M = 60;
const LANE_M = 4.5;
/** Off the road's edge, and how wide it is by the boxes: as they would be, and squeezed in before a house. */
const GAP_M = { most: 3, least: 0.6 };
const APRON_M = { most: 9, least: 7.5 };
const TEAMS = 10;
const TEAM_M = 20;

/** Where the town leaves less than that, or only the other side is free. `roomM` is from the middle of the road to the nearest house. */
const TIGHT: Record<string, { roomM: number; isLeft?: boolean }> = {
  "ae-2009": { roomM: 17.5 },
  "au-1953": { roomM: 17.5 },
  "az-2016": { roomM: 17.5 },
  "br-1940": { roomM: 15 },
  "de-1927": { roomM: 15.5 },
  "it-1922": { roomM: 17.5 },
  "sg-2008": { roomM: 14 },
};

export function plainPitLane(circuitId: string, curve: THREE.CatmullRomCurve3, halfWidth: HalfWidth, startS: number): PitLane {
  const lapM = curve.getLength();
  const startM = startS * lapM;
  const share = (m: number) => (((m / lapM) % 1) + 1) % 1;
  const bearing = (m: number) => {
    const { x, z } = curve.getTangentAt(share(m));
    return Math.atan2(x, z);
  };
  const reach = (way: 1 | -1, most: number) => {
    let m = 0;
    while (m < most) {
      const change = bearing(startM + way * (m + STEP_M)) - bearing(startM + way * m);
      if (Math.abs(Math.atan2(Math.sin(change), Math.cos(change))) / STEP_M > 1 / STRAIGHT_RADIUS_M) break;
      m += STEP_M;
    }
    return Math.max(m, TAPER_M * 2);
  };
  const from = startM - reach(-1, REACH_M.before);
  const to = startM + reach(1, REACH_M.after);

  let area = 0;
  const points = curve.getSpacedPoints(200);
  for (let i = 0; i < 200; i++) area += points[i].x * points[i + 1].z - points[i + 1].x * points[i].z;

  let road = 0;
  for (let m = from; m <= to; m += STEP_M) road = Math.max(road, halfWidthAt(halfWidth, share(m)));
  const tight = TIGHT[circuitId];
  const room = (tight?.roomM ?? Infinity) - road;
  const apron = THREE.MathUtils.clamp(room - GAP_M.least, APRON_M.least, APRON_M.most);
  const inner = road + THREE.MathUtils.clamp(room - apron, GAP_M.least, GAP_M.most);
  const [open, shut] = [from + TAPER_M, to - TAPER_M];
  const half = Math.min((TEAMS * TEAM_M) / 2, (shut - open) / 2 - STEP_M);
  const mid = (open + shut) / 2;
  return {
    // In the scene x runs right and z towards the viewer, so a lap driven clockwise has a positive area.
    ...((tight?.isLeft ?? area < 0) && { isLeft: true as const }),
    lane: [
      { atM: from, inner: null, outer: null },
      { atM: open - 1, inner: null, outer: inner + LANE_M },
      { atM: open, inner, outer: inner + LANE_M },
      { atM: mid - half - 1, inner, outer: inner + LANE_M },
      { atM: mid - half, inner, outer: inner + apron },
      { atM: mid + half, inner, outer: inner + apron },
      { atM: mid + half + 1, inner, outer: inner + LANE_M },
      { atM: shut, inner, outer: inner + LANE_M },
      { atM: shut + 1, inner: null, outer: inner + LANE_M },
      { atM: to, inner: null, outer: null },
    ],
    garages: { offsetM: inner + apron, rows: [{ fromM: mid - half, toM: mid + half, teams: TEAMS }] },
    grassIsland: true,
    wall: { fromM: 0, toM: 0 },
    limit: [open, shut],
    lines: [],
    gantry: { atM: startM, fromM: 0, toM: 0 } as PitLane["gantry"],
    grid: { poleSide: 1, boxes: 20 },
  };
}
