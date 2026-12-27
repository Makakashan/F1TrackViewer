/**
 * How far from the centreline the lap's verge may lie: up to the wall of a house, to a ramp under the
 * road, to the water, or to where the town drops away. The viewer lays the verge at the road's own level and sees neither.
 */

import * as THREE from "three";

import { buildFootprintIndex } from "../../src/lib/track/track-apron";
import { limitSlope, type VergeRoom } from "../../src/lib/track/track-reach-limit";
import type { Ribbon } from "./ribbon";

/** The furthest the viewer reaches: the road, its paving and the bank under that. */
const FURTHEST_M = 17;
const STEP_M = 0.1;
/** Between two samples of the lap it is looked for this many times: a corner may fall in the gap. */
const PER_SAMPLE = 3;
/** About what the viewer's bank digs under the road's level: lower ground is a drop. Higher ground only buries the verge. */
const DROP_M = 0.35;
/** Kept back from the brow: a bank that ends right on it shows the ground through it in slivers. */
const BROW_M = 0.5;
/** How fast the room may change, in metres per metre of lap: the barrier stands on the verge's edge and does not jog. */
const MAX_SLOPE = 0.25;

export function buildVergeRoom(
  ribbon: Ribbon,
  /** The ground as it is drawn, NaN where there is none. */
  groundAt: (x: number, z: number) => number,
  isWater: (x: number, z: number) => boolean,
  houses: { x: number; z: number }[][],
  /** Where the road is out of sight and has no verge. */
  hidden: (x: number, z: number) => boolean,
): VergeRoom {
  const inHouse = buildFootprintIndex(houses.map((ring) => ring.map(({ x, z }): [number, number] => [x, z])));
  const [point, tangent] = [new THREE.Vector3(), new THREE.Vector3()];
  const roomAt = (i: number, sign: number): number => {
    const u = (((i / ribbon.samples) % 1) + 1) % 1;
    ribbon.curve.getPointAt(u, point);
    if (hidden(point.x, point.z)) return FURTHEST_M;
    ribbon.curve.getTangentAt(u, tangent);
    const length = Math.hypot(tangent.x, tangent.z) || 1;
    const [sx, sz] = [(-tangent.z / length) * sign, (tangent.x / length) * sign];
    for (let reach = ribbon.halfWidthAt(u); reach < FURTHEST_M; reach += STEP_M) {
      const [x, z] = [point.x + sx * reach, point.z + sz * reach];
      if (inHouse(x, z) || isWater(x, z)) return reach;
      if (point.y + ribbon.riseAt(u, sign * reach) - groundAt(x, z) > DROP_M) return reach - BROW_M;
    }
    return FURTHEST_M;
  };
  const side = (sign: number): number[] => {
    const own = Array.from({ length: ribbon.samples }, (_, i) => {
      const about = Array.from({ length: 2 * PER_SAMPLE - 1 }, (_, k) => roomAt(i + (k + 1) / PER_SAMPLE - 1, sign));
      return Math.min(...about);
    });
    const step = (MAX_SLOPE * ribbon.curve.getLength()) / ribbon.samples;
    return Array.from(limitSlope(own, step), (room) => Math.round(room * 100) / 100);
  };
  return { plus: side(1), minus: side(-1) };
}
