/** A circuit's race as the app sets it up, on a road of one width: the real widths are fetched at runtime. */
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { readCircuitGeoJson } from "./circuit-geojson";
import { PIT_LANES } from "../src/data/pit-lanes";
import { buildTrackCurve, computeBounds } from "../src/lib/geo-utils";
import { buildPitRoute, pitLimitFor } from "../src/lib/race/pit-route";
import type { RaceSimSetup } from "../src/lib/race/race-sim";
import { raceField, raceGridOrder, raceLapCount } from "../src/lib/race/race-session";
import { buildSpeedProfile } from "../src/lib/race/speed-profile";
import { startGridSlots } from "../src/lib/race/start-grid";
import { tyreStress } from "../src/lib/race/tyres";
import { plainPitLane } from "../src/lib/track/plain-pit-lane";
import { buildRacingLine } from "../src/lib/track/racing-line";

export const HALF_WIDTH_M = 7;

export async function circuitIds(only?: string): Promise<string[]> {
  if (only) return [only];
  const index = JSON.parse(await readFile("public/circuits-index.json", "utf8")) as { circuits: { id: string }[] };
  return index.circuits.map(({ id }) => id);
}

export async function raceSetup(id: string, laps?: number, nonce = 0): Promise<RaceSimSetup | null> {
  const feature = (await readCircuitGeoJson(id))?.features[0];
  if (!feature) return null;
  const coords = feature.geometry.coordinates as [number, number][];
  const curve = buildTrackCurve(coords, computeBounds(coords));
  const lapLengthMeters = curve.getLength();
  const samples = Math.max(400, Math.min(2000, Math.round(lapLengthMeters / 4)));
  const path = `public/track-markers/${id}.json`;
  const markers = existsSync(path) ? JSON.parse(await readFile(path, "utf8")) : null;
  const startS = markers?.startFinish?.s ?? 0;
  const speedProfile = buildSpeedProfile(curve, samples);
  const racingLine = buildRacingLine(curve, samples, HALF_WIDTH_M);
  if (!speedProfile || !racingLine) return null;
  return {
    slots: startGridSlots(curve, startS, HALF_WIDTH_M, markers?.directionSign ?? 1, PIT_LANES[id]?.grid),
    field: raceField(raceGridOrder(id, nonce)),
    speedProfile,
    racingLine,
    pits: buildPitRoute({
      pit: PIT_LANES[id] ?? plainPitLane(id, curve, HALF_WIDTH_M, startS),
      curve, halfWidth: HALF_WIDTH_M, startS, limitMs: pitLimitFor(id), raise: 0,
    }),
    tyreStress: tyreStress(id),
    halfWidthAtS: () => HALF_WIDTH_M,
    lapLengthMeters,
    seed: `${id}:${nonce}`,
    laps: laps ?? raceLapCount(id, lapLengthMeters),
  };
}
