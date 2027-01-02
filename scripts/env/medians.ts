/** Two halves of a road with a hand's breadth between them: on the ground's map that is a string of beads, so they close up. */

import type { StreetWay } from "./overpass";
import { pieces } from "./polyline";

/** A median narrower than this is a line of paint. */
const LEAST_M = 2.6;
const SAMPLE_M = 20;
const CELL_M = 40;

export function closeMedians(ways: StreetWay[], oneWays: Set<string>, inScene: (points: [number, number][]) => { x: number; z: number }[]): StreetWay[] {
  const halves = ways.filter(({ id, offGround, area, highway }) => oneWays.has(id) && !offGround && !area && highway !== "service");
  const lines = new Map(halves.map((way) => [way.id, pieces(inScene(way.points))]));
  const near = new Map<string, { id: string; widthM: number; x: number; z: number; along: { x: number; z: number } }[]>();
  const keyOf = (x: number, z: number) => `${Math.floor(x / CELL_M)},${Math.floor(z / CELL_M)}`;
  for (const { id, lanes } of halves) {
    for (const { from, lengthM, along } of lines.get(id)!) {
      for (let m = 0; m < lengthM; m += SAMPLE_M / 4) {
        const at = { id, widthM: lanes, x: from.x + along.x * m, z: from.z + along.z * m, along };
        near.set(keyOf(at.x, at.z), [...(near.get(keyOf(at.x, at.z)) ?? []), at]);
      }
    }
  }
  return ways.map((way) => {
    const gaps: number[] = [];
    for (const { from, lengthM, along } of lines.get(way.id) ?? []) {
      for (let m = SAMPLE_M / 2; m < lengthM; m += SAMPLE_M) {
        const [x, z] = [from.x + along.x * m, from.z + along.z * m];
        let gap = Infinity;
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
          for (const other of near.get(keyOf(x + i * CELL_M, z + j * CELL_M)) ?? []) {
            // The other way along, and beside it, not ahead.
            if (other.id === way.id || other.along.x * along.x + other.along.z * along.z > -0.9 || Math.abs((other.x - x) * along.x + (other.z - z) * along.z) > SAMPLE_M / 4) continue;
            gap = Math.min(gap, Math.abs((other.x - x) * along.z - (other.z - z) * along.x) - (way.lanes + other.widthM) / 2);
          }
        }
        gaps.push(gap);
      }
    }
    const middle = gaps.sort((a, b) => a - b)[gaps.length >> 1];
    return middle > 0 && middle < LEAST_M ? { ...way, lanes: way.lanes + middle + 0.4 } : way;
  });
}
