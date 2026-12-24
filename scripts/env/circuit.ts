/** Circuit centreline and bbox for the city generator. */

import { readCircuitGeoJson } from "../circuit-geojson";
import type { RasterBBox } from "./raster";

/** Matches the padding the existing environments were generated with. */
export const DEFAULT_PADDING_M = 1_000;

const METERS_PER_DEG_LAT = 111_320;

/** Centreline in lon/lat, as the circuit is drawn: a closed loop. */
export async function loadCircuitCoords(circuitId: string): Promise<[number, number][]> {
  const line = (await readCircuitGeoJson(circuitId))?.features[0];
  if (!line) throw new Error(`circuit ${circuitId}: not in public/circuits, run circuits:generate`);
  return line.geometry.coordinates;
}

/** The lap length the viewer uses for ribbon sampling. Null for a fixture. */
export async function circuitLengthM(circuitId: string): Promise<number | null> {
  const length = (await readCircuitGeoJson(circuitId))?.features[0]?.properties.length;
  return length && length > 0 ? length : null;
}

export function circuitBBox(
  coords: [number, number][],
  paddingM = DEFAULT_PADDING_M,
): RasterBBox {
  let minLon = Infinity;
  let minLat = Infinity;
  let maxLon = -Infinity;
  let maxLat = -Infinity;
  for (const [lon, lat] of coords) {
    if (lon < minLon) minLon = lon;
    if (lat < minLat) minLat = lat;
    if (lon > maxLon) maxLon = lon;
    if (lat > maxLat) maxLat = lat;
  }
  const centerLat = (minLat + maxLat) / 2;
  const dLat = paddingM / METERS_PER_DEG_LAT;
  const dLon = paddingM / (METERS_PER_DEG_LAT * Math.cos((centerLat * Math.PI) / 180));
  return {
    minLon: minLon - dLon,
    minLat: minLat - dLat,
    maxLon: maxLon + dLon,
    maxLat: maxLat + dLat,
  };
}
