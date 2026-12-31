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
const GAP_M = 4;
const LANE_M = 5;
const APRON_M = 11;
const TEAMS = 10;
const TEAM_M = 20;

export function plainPitLane(curve: THREE.CatmullRomCurve3, halfWidth: HalfWidth, startS: number): PitLane {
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
  const inner = road + GAP_M;
  const [open, shut] = [from + TAPER_M, to - TAPER_M];
  const half = Math.min((TEAMS * TEAM_M) / 2, (shut - open) / 2 - STEP_M);
  const mid = (open + shut) / 2;
  return {
    // In the scene x runs right and z towards the viewer, so a lap driven clockwise has a positive area.
    ...(area < 0 && { isLeft: true as const }),
    lane: [
      { atM: from, inner: null, outer: null },
      { atM: open - 1, inner: null, outer: inner + LANE_M },
      { atM: open, inner, outer: inner + LANE_M },
      { atM: mid - half - 1, inner, outer: inner + LANE_M },
      { atM: mid - half, inner, outer: inner + APRON_M },
      { atM: mid + half, inner, outer: inner + APRON_M },
      { atM: mid + half + 1, inner, outer: inner + LANE_M },
      { atM: shut, inner, outer: inner + LANE_M },
      { atM: shut + 1, inner: null, outer: inner + LANE_M },
      { atM: to, inner: null, outer: null },
    ],
    garages: { offsetM: inner + APRON_M, rows: [{ fromM: mid - half, toM: mid + half, teams: TEAMS }] },
    grassIsland: true,
    wall: { fromM: 0, toM: 0 },
    limit: [open, shut],
    lines: [],
    gantry: { atM: startM, fromM: 0, toM: 0 } as PitLane["gantry"],
    grid: { poleSide: 1, boxes: 20 },
  };
}
