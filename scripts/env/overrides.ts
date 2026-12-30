/** Hand corrections in `overrides.json`, read by the bake and counted in its report. */

import { readFile } from "node:fs/promises";
import { join } from "node:path";

import type { BuildingFeature, BuildingsFile } from "../../src/lib/env/environment-types";
import type { BarrierKind } from "../../src/lib/track/surveyed-barriers";
import type { GallerySurvey } from "./gallery";
import type { HeightField } from "./heightfield";
import type { Landmark } from "./landmarks";
import type { ShoreWay } from "./overpass";
import type { ScenePlane } from "./plane";
import type { PropPlacement, Quay } from "./props";
import type { Raster } from "./raster";
import type { Underpass } from "./underpass";

const REPO_ROOT = new URL("../..", import.meta.url).pathname;

/** `bare` is pale ground no garden is guessed on. */
export type MaskKind = "water" | "no-build" | "tunnel" | "paved" | "tarmac" | "bare";

interface MadeGround {
  polygon: [number, number][];
  spots: [lon: number, lat: number, elevation: number][];
  /** Laid before the road is burned in, where the lap itself runs over it. */
  underLap?: boolean;
  note?: string;
}

export interface CityOverrides {
  schemaVersion: 1;
  circuitId: string;
  /** Why these exist. Read by people, not by code. */
  note?: string;
  buildings?: {
    remove?: string[];
    /** Metres, by building id. */
    height?: Record<string, number>;
    /** Metres over the sea to the roof, by building id: for a block on ground the survey has as its own deck. */
    top?: Record<string, number>;
    add?: BuildingFeature[];
  };
  /** Lawns and courts of the map that are not there, by way id. */
  greens?: {
    remove: string[];
    /** Ground cleared since the survey flew: no tree of it is taken here. */
    cleared?: [number, number][][];
  };
  terrain?: {
    /** Height of the open water over the sea, where it is a river or a lake: the scene counts its heights from there. */
    waterLevelM?: number;
    /** No town: the mounds and hollows between its streets are the real ones, and stay. */
    isPark?: true;
    /** Pulls the ground to `elevation` within `radiusM`, easing out to the edge. */
    points?: { lon: number; lat: number; elevation: number; radiusM: number }[];
    /** Land won from the sea after the raster was flown: its outline, and heights between which the ground eases. */
    made?: MadeGround[];
  };
  masks?: { kind: MaskKind; polygon: [number, number][]; note?: string }[];
  barriers?: {
    /** What the map's tags stand for here, where they are known to be loose. */
    kinds?: Partial<Record<BarrierKind, BarrierKind>>;
    /** `add` is all there is: the map's own are left out. */
    isWhole?: true;
    /** Barriers the map lacks. */
    add?: { kind: BarrierKind; fence?: boolean; rows?: number; color?: string; second?: string; blockM?: number; points: [number, number][]; note?: string }[];
  };
  tunnels?: {
    /** Ways the matcher found that are not tunnels the circuit drives through. */
    ignoreWays?: string[];
    gallery?: GallerySurvey;
  };
  /** Buildings drawn as themselves; the boxes they replace are listed in `buildings.remove`. */
  landmarks?: Landmark[];
  /** Roads that dive under the lap in ramps of their own. */
  underpasses?: Underpass[];
  splines?: {
    kind: "quay" | "breakwater";
    points: [number, number][];
    note?: string;
  }[];
  /**
   * Hand-placed props: a parametric `kind` or a `.glb` under the repo root. Yachts
   * come from the harbour survey instead.
   */
  props?: PropPlacement[];
  /** Quays with boats along them, where the map has no pontoon. */
  quays?: Quay[];
}

export interface OverrideStats {
  buildingsRemoved: number;
  buildingsRetimed: number;
  buildingsAdded: number;
  buildingsMasked: number;
  terrainPoints: number;
  waterMasks: number;
  tunnelMasks: number;
  ignoredTunnelWays: number;
  shoreSplines: number;
  props: number;
}

export function emptyOverrideStats(): OverrideStats {
  return {
    buildingsRemoved: 0,
    buildingsRetimed: 0,
    buildingsAdded: 0,
    buildingsMasked: 0,
    terrainPoints: 0,
    waterMasks: 0,
    tunnelMasks: 0,
    ignoredTunnelWays: 0,
    shoreSplines: 0,
    props: 0,
  };
}

export async function loadOverrides(circuitId: string): Promise<CityOverrides | null> {
  try {
    const raw = await readFile(
      join(REPO_ROOT, "public", "environments", circuitId, "overrides.json"),
      "utf8",
    );
    const overrides = JSON.parse(raw) as CityOverrides;
    if (overrides.schemaVersion !== 1) return null;
    return overrides;
  } catch {
    return null;
  }
}

// geometry
export function pointInPolygon(lon: number, lat: number, polygon: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    const intersects =
      yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

// application
interface Grid {
  bbox: HeightField["bbox"];
  width: number;
  height: number;
  data: Float32Array;
}

/** Made ground over a grid: each cell inside takes the heights of the spots, the near ones first. */
function layMadeGround({ bbox, width, height, data }: Grid, { polygon, spots }: MadeGround, plane: ScenePlane): void {
  const placed = spots.map(([lon, lat, y]) => ({ x: plane.x(lon), z: plane.z(lat), y }));
  for (let row = 0; row < height; row++) {
    const lat = bbox.maxLat - ((bbox.maxLat - bbox.minLat) * row) / (height - 1);
    for (let col = 0; col < width; col++) {
      const lon = bbox.minLon + ((bbox.maxLon - bbox.minLon) * col) / (width - 1);
      if (!pointInPolygon(lon, lat, polygon)) continue;
      const [x, z] = [plane.x(lon), plane.z(lat)];
      let total = 0;
      let sum = 0;
      for (const spot of placed) {
        const weight = 1 / (1 + Math.hypot(x - spot.x, z - spot.z)) ** 3;
        total += weight;
        sum += weight * spot.y;
      }
      data[row * width + col] = sum / total;
    }
  }
}

/** Dry land stays this far over the sheet of water. */
const DRY_M = 0.3;

/** Heights counted from the water; what lies lower than that somewhere else is held just clear of it. */
export function overWater(dtm: Raster, waterLevelM = 0): Raster {
  if (!waterLevelM) return dtm;
  return { ...dtm, data: dtm.data.map((height) => (Number.isNaN(height) ? height : Math.max(DRY_M, height - waterLevelM))) };
}

/** The raster with the made ground that lies under the lap, so the road is burned into it. */
export function withGroundUnderLap(dtm: Raster, overrides: CityOverrides | null, plane: ScenePlane, stats: OverrideStats): Raster {
  const made = (overrides?.terrain?.made ?? []).filter(({ underLap }) => underLap);
  if (made.length === 0) return dtm;
  const data = new Float32Array(dtm.data);
  for (const ground of made) layMadeGround({ ...dtm.header, data }, ground, plane);
  stats.terrainPoints += made.length;
  return { ...dtm, data };
}

/** Terrain edits applied after the track burn; a hand-set height wins over both. */
export function applyTerrainOverrides(
  field: HeightField,
  overrides: CityOverrides | null,
  plane: ScenePlane,
  stats: OverrideStats,
): void {
  if (!overrides) return;

  for (const point of overrides.terrain?.points ?? []) {
    const px = plane.x(point.lon);
    const pz = plane.z(point.lat);
    for (let row = 0; row < field.height; row++) {
      for (let col = 0; col < field.width; col++) {
        const lon =
          field.bbox.minLon +
          ((field.bbox.maxLon - field.bbox.minLon) * col) / (field.width - 1);
        const lat =
          field.bbox.maxLat -
          ((field.bbox.maxLat - field.bbox.minLat) * row) / (field.height - 1);
        const distance = Math.hypot(plane.x(lon) - px, plane.z(lat) - pz);
        if (distance > point.radiusM) continue;
        const weight = 1 - distance / point.radiusM;
        const index = row * field.width + col;
        const current = field.data[index];
        field.data[index] = Number.isNaN(current)
          ? point.elevation
          : current + (point.elevation - current) * weight;
      }
    }
    stats.terrainPoints++;
  }

  for (const ground of overrides.terrain?.made ?? []) {
    if (ground.underLap) continue;
    layMadeGround(field, ground, plane);
    stats.terrainPoints++;
  }

  for (const mask of overrides.masks ?? []) {
    if (mask.kind !== "water") continue;
    for (let row = 0; row < field.height; row++) {
      for (let col = 0; col < field.width; col++) {
        const lon =
          field.bbox.minLon +
          ((field.bbox.maxLon - field.bbox.minLon) * col) / (field.width - 1);
        const lat =
          field.bbox.maxLat -
          ((field.bbox.maxLat - field.bbox.minLat) * row) / (field.height - 1);
        if (!pointInPolygon(lon, lat, mask.polygon)) continue;
        field.data[row * field.width + col] = Number.NaN;
      }
    }
    stats.waterMasks++;
  }
}

/** Buildings the data got wrong: removed, re-heighted, added, or masked out. */
export function applyBuildingOverrides(
  buildings: BuildingsFile,
  overrides: CityOverrides | null,
  stats: OverrideStats,
): BuildingsFile {
  if (!overrides) return buildings;

  const removed = new Set(overrides.buildings?.remove ?? []);
  const heights = overrides.buildings?.height ?? {};
  const noBuild = (overrides.masks ?? []).filter((mask) => mask.kind === "no-build");

  const kept: BuildingFeature[] = [];
  for (const building of buildings.buildings) {
    if (removed.has(building.id)) {
      stats.buildingsRemoved++;
      continue;
    }
    let centroidLon = 0;
    let centroidLat = 0;
    for (const [lon, lat] of building.footprint) {
      centroidLon += lon;
      centroidLat += lat;
    }
    centroidLon /= building.footprint.length;
    centroidLat /= building.footprint.length;
    if (noBuild.some((mask) => pointInPolygon(centroidLon, centroidLat, mask.polygon))) {
      stats.buildingsMasked++;
      continue;
    }
    const height = heights[building.id];
    if (height !== undefined) {
      stats.buildingsRetimed++;
      kept.push({ ...building, height });
      continue;
    }
    kept.push(building);
  }

  for (const added of overrides.buildings?.add ?? []) {
    kept.push(added);
    stats.buildingsAdded++;
  }

  return { ...buildings, buildings: kept };
}

/** Extra shoreline the map does not carry, drawn by hand. */
export function overrideShoreWays(
  ways: ShoreWay[],
  overrides: CityOverrides | null,
  stats: OverrideStats,
): ShoreWay[] {
  if (!overrides?.splines?.length) return ways;
  const extra: ShoreWay[] = overrides.splines.map((spline, index) => ({
    id: `override/${index}`,
    points: spline.points,
    kind: spline.kind,
  }));
  stats.shoreSplines += extra.length;
  return [...ways, ...extra];
}
