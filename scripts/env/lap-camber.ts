/** The road's height across itself, `scripts/lap-camber/<circuitId>.json`: read off a ground model fine enough to see it. */

import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { buildLapIndex, riseAt, type TrackCamber } from "@/lib/track/track-camber";
import type { ScenePlane } from "./plane";

const CAMBER_DIR = join(new URL("../..", import.meta.url).pathname, "scripts", "lap-camber");

export async function loadLapCamber(circuitId: string): Promise<TrackCamber | null> {
  try {
    const { fromM, stepM, rises } = JSON.parse(await readFile(join(CAMBER_DIR, `${circuitId}.json`), "utf8")) as TrackCamber;
    return { fromM, stepM, rises };
  } catch {
    return null;
  }
}

/** Over the nearest point of the centreline, how high the road lies here. */
export function camberOver(camber: TrackCamber | null, lap: [number, number][], plane: ScenePlane): (x: number, z: number) => number {
  if (!camber) return () => 0;
  const placeOf = buildLapIndex(lap.slice(0, -1).map(([lon, lat]) => [plane.x(lon), plane.z(lat)]));
  return (x, z) => {
    const place = placeOf(x, z);
    return place ? riseAt(camber, place.s, place.offsetM) : 0;
  };
}
