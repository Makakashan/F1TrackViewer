/** Browser-side loader for the baked city. */

import type { TrackCamber } from "@/lib/track/track-camber";
import type { VergeRoom } from "@/lib/track/track-reach-limit";
import type { SurveyedBarrier } from "@/lib/track/surveyed-barriers";

export type CityBelt = "far" | "city" | "core";

export const CITY_BELTS: CityBelt[] = ["far", "city", "core"];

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

/** Real relief and cover round the block, square and centred on the scene's origin. */
export interface BeyondMap {
  /** Int16 decimetres, row by row from the north-west; the sea's bed is below nought, but for a strip beside the shore. */
  heights: string;
  /** Its colour from above; the sea is what it does not show. */
  paint: string;
  /** Where it is lit after dark, for a night race: its roads in red, its houses in green. */
  lamps?: string;
  /** In open country it shows the block's unmapped land too: fields run on under the rim. */
  hasFields?: true;
  /** Metres from the centre to the edge. */
  reachM: number;
  cellM: number;
  outskirts: Outskirts;
}

/** The town past the block, over this much of the scene, in the block's own manner. */
export interface Outskirts {
  minX: number;
  minZ: number;
  widthM: number;
  depthM: number;
  /** As the ground's layers: distances to an edge, of what is green and what is land. Then how shallow the sea is. */
  rangeM: number;
  paint: string;
  /** Of what is road, one channel and finer. */
  roads: string;
  /** In a town, as the block's lower layer: what is paved, pale and green, plot by plot. */
  plots?: string;
  /** Int16, seven to a house; see `buildOutskirts`. */
  houses: string;
  /** As the block's own trees, but for their height, which is over the ground there. */
  trees?: string;
  roofs: string[];
  walls: string[];
}

export interface Sky {
  /** What the land dissolves into, and the sky down to the horizon. */
  haze: string;
  zenith: string;
}

/** The light of a place known by its light, in place of the scene's own. */
export interface Daylight {
  sky: string;
  /** What pale ground and walls throw back up. */
  bounce: string;
  sun: string;
  sea: string;
  /** The sea over a shallow bed. */
  shoal: string;
  /** Lakes and ponds, where they are darker than elsewhere. */
  lake?: string;
  /** How much fuller the sky's fill is than elsewhere. */
  fill: number;
  exposure: number;
}

/** The ground's paint from above, and the rectangle of the scene it covers. */
export interface GroundMap {
  minX: number;
  minZ: number;
  widthM: number;
  depthM: number;
  /** The files hold distances to an edge: a full channel is this far inside, half is the edge. */
  rangeM: number;
  /** Bare land. */
  base: string;
  /** The country past the rectangle; without it the block ends at its cut face. */
  beyond?: BeyondMap;
  /** Int16, five to a tree, the ones by the lap first; see `buildTrees`. */
  trees?: string;
  palms?: string;
  /** Where these are, the woods past the block are spruce too. */
  spruces?: string;
  /** By day and after sunset. */
  sky: Record<"light" | "dark", Sky>;
  daylight: Daylight;
  /** How wide a town's pavements are, in the colour of the light ground. */
  walkM?: number;
  /** The lanes the town's traffic drives; see `TownTraffic`. */
  lanes?: string;
  /** Int16, four to a street lamp; see `buildStreetLamps`. */
  streetLamps?: string;
  /** The light they throw on the ground, over all of the outskirts: the streets' in red, the car parks' in green. */
  lampLight?: string;
  /** Int16, eight to a box; see `buildTownBoxes`. */
  boxes?: string;
  /** Floodlights' heads: x, y, z each. */
  lamps?: number[][];
  /** Racing tarmac, the road's own colour where the run-off is the same. */
  asphalt: string;
  /** One kind to a colour channel, painted in this order. */
  layers: [GroundLayer, GroundLayer];
  /** What is painted on the light ground beside the lap, in colour, over this much of the scene. Without it that ground is plain. */
  art?: {
    file: string;
    minX: number;
    minZ: number;
    widthM: number;
    depthM: number;
    /** The fine layer's paint cuts its outline; else it lies over all of the light ground. */
    isCut?: true;
  };
  /** Marks painted on the ground here and there: one see-through picture, the places stacked in it from the bottom up. */
  detail?: { file: string; widthM: number; depthM: number; places: { minX: number; minZ: number }[] };
  /**
   * The layers again beside the lap, on a finer grid: square tiles with one texel of their neighbours all round,
   * `perRow` to a row of the picture. `cells` says which square of the map each is, counted along its rows of `cols`.
   */
  near?: { files: { file: string }[]; tileM: number; texelM: number; rangeM: number; perRow: number; cols: number; cells: number[] };
}

export interface CityManifest {
  schemaVersion: 2;
  circuitId: string;
  style: "city";
  /** Heights are metres above the sea, or above the river or lake that lies in its place. */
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
    /** How far the verge may reach before a house or a drop, where there is a verge. */
    verge?: VergeRoom;
    /** How the road lies across itself, where it was measured; level without it. */
    camber?: TrackCamber;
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
  const url = ({ file }: { file: string }) => `${cityBaseUrl(circuitId)}/${file}`;
  return { layers: ground.layers.map(url), art: ground.art && url(ground.art), detail: ground.detail && url(ground.detail), near: ground.near?.files.map(url) ?? [], lampLight: ground.lampLight && url({ file: ground.lampLight }) };
}

export function cityFileUrl(circuitId: string, file: string): string {
  return `${cityBaseUrl(circuitId)}/${file}`;
}

export function beyondUrls(circuitId: string, { heights, paint, lamps, outskirts }: BeyondMap) {
  const url = (file: string) => `${cityBaseUrl(circuitId)}/${file}`;
  return { heights: url(heights), paint: url(paint), lamps: lamps && url(lamps), nearPaint: url(outskirts.paint), nearRoads: url(outskirts.roads), plots: outskirts.plots && url(outskirts.plots), houses: url(outskirts.houses), trees: outskirts.trees && url(outskirts.trees) };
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
