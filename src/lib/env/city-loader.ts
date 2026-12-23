/** Browser-side loader for the baked city. */

import type { SurveyedBarrier } from "@/lib/track/surveyed-barriers";

export type CityBelt = "far" | "city" | "core";

/** Far first, so the scene is never empty while the detail arrives. */
export const CITY_BELT_ORDER: CityBelt[] = ["far", "city", "core"];

export interface CityBeltInfo {
  file: string;
  bytes: number;
  triangles: number;
  drawCalls: number;
  radiusM: number | null;
  cellM: number;
}

export interface GroundLayer {
  file: string;
  colors: [string, string, string];
}

/** The ground's paint from above, and the rectangle of the scene it covers. */
export interface GroundMap {
  minX: number;
  minZ: number;
  widthM: number;
  depthM: number;
  /** The files hold distances to an edge: a full channel is this far inside, half is the edge. */
  rangeM: number;
  /** Paint fades out over this much of the rectangle's own edge. */
  fadeM: number;
  /** Bare land. */
  base: string;
  /** The land past the rectangle. */
  beyond: string;
  /** Racing tarmac, the road's own colour where the run-off is the same. */
  asphalt: string;
  /** One kind to a colour channel, painted in this order. */
  layers: [GroundLayer, GroundLayer];
  /** What is painted on the light ground beside the lap, in colour, over this much of the scene. */
  art: { file: string; minX: number; minZ: number; widthM: number; depthM: number };
}

export interface CityManifest {
  schemaVersion: 2;
  circuitId: string;
  style: "city";
  /** Heights are metres above sea level, so the scene's Y is the real Y. */
  datum: "msl";
  origin: { lon: number; lat: number };
  bbox: { minLon: number; minLat: number; maxLon: number; maxLat: number };
  belts: Record<CityBelt, CityBeltInfo>;
  counts: { buildings: number; triangles: number; drawCalls: number };
  track: {
    /** One height per centreline vertex, closing duplicate dropped. */
    elevations: number[];
    halfWidthM: number;
    /** Fractions of lap length where the road runs under the ground. */
    buried?: [number, number][];
  };
  /** Where the ground is painted; without one it is plain. */
  ground?: GroundMap;
  /** What stands beside the lap, where it was surveyed; without it a wall follows the road. */
  barriers?: SurveyedBarrier[];
  attribution: string;
  generatedAt: string;
}

function cityBaseUrl(circuitId: string): string {
  return `/environments/${encodeURIComponent(circuitId)}`;
}

export function cityBeltUrl(circuitId: string, belt: CityBelt): string {
  return `${cityBaseUrl(circuitId)}/${belt}.glb`;
}

export function groundUrls(circuitId: string, ground: GroundMap) {
  return [...ground.layers, ground.art].map(({ file }) => `${cityBaseUrl(circuitId)}/${file}`);
}

/** A circuit with a manifest takes the baked path; without one, the runtime diorama. */
export async function fetchCityManifest(circuitId: string): Promise<CityManifest | null> {
  try {
    const res = await fetch(`${cityBaseUrl(circuitId)}/city-manifest.json`, {
      cache: "no-cache",
    });
    if (!res.ok) return null;
    const manifest = (await res.json()) as CityManifest;
    if (manifest?.schemaVersion !== 2) return null;
    return manifest;
  } catch {
    return null;
  }
}
