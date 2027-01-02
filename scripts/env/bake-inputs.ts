/** What a bake starts from: every read from outside, and the ground both the bake and the audit stand on. */

import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { buildCorridor } from "./belts";
import { buildHeightField, DEFAULT_TRACK_HALF_WIDTH_M, type HeightField } from "./heightfield";
import { scenePlaneFor, type ScenePlane } from "./plane";
import {
  fetchAisles,
  fetchBarrierWays,
  fetchBuildingWays,
  fetchStreetWays,
  fetchGreenWays,
  fetchBreaklineWays,
  fetchShoreWays,
  fetchCountryWays,
  fetchOneWays,
  fetchSurfaceWays,
  fetchStructureWays,
  type BarrierWay,
  type BreaklineWay,
  type BuildingWay,
  type StreetWay,
  type GreenWay,
  type ShoreWay,
  type StructureWay,
  type SurfaceWay,
} from "./overpass";
import { BARRIER_REACH_M } from "./barriers";
import { ringAreaM2 } from "./buildings";
import { beyondBox } from "./beyond";
import { HOUSES_M, untaggedHeight, type OutskirtsPaint } from "./outskirts";
import { groundPaintFor } from "./ground-map";
import type { TrackCamber } from "@/lib/track/track-camber";
import { loadLapCamber } from "./lap-camber";
import { loadLapHeights, settleOnLap } from "./lap-heights";
import { buildBreaklines } from "./breaklines";
import { loadKitHouses, loadKitPaths, type KitModel } from "./kit";
import {
  fetchElevationRaster,
  providerFor,
  sampleRaster,
  type Raster,
  type RasterBBox,
} from "./raster";
import {
  applyTerrainOverrides,
  emptyOverrideStats,
  loadOverrides,
  overWater,
  pointInPolygon,
  withGroundUnderLap,
  type CityOverrides,
  type OverrideStats,
} from "./overrides";
import { fetchTracedHouses, unmapped } from "./traced-houses";
import { buildTunnelMask, type TunnelMask } from "./tunnels";
import { DEFAULT_PADDING_M, circuitBBox, loadCircuitCoords } from "./circuit";
import { type VaultedRuns, vaultedRuns } from "./gallery";

const REPO_ROOT = new URL("../..", import.meta.url).pathname;

/**
 * Everything the bake reads from outside. Nothing below fetches, so the same pipeline
 * runs on a circuit and on a committed fixture.
 */
export interface BakeInputs {
  circuitId: string;
  /** Centreline in lon/lat, the closed loop as the circuit is drawn. */
  coords: [number, number][];
  /** The window baked. A circuit's is its own padded bbox; a fixture's is smaller. */
  bbox: RasterBBox;
  dtm: Raster;
  /** How the lap lies across itself, where it was measured. */
  camber: TrackCamber | null;
  /** Surface model, where a provider has one. Building heights come off it. */
  mnh: Raster | null;
  structures: StructureWay[];
  shoreWays: ShoreWay[];
  buildingWays: BuildingWay[];
  greenWays: GreenWay[];
  breaklineWays: BreaklineWay[];
  /** The street network: what the town's ground is built to. */
  streetWays: StreetWay[];
  overrides: CityOverrides | null;
  kitHouses: KitModel[];
  /** Boat model paths, as the props pass wants them. */
  kitBoats: string[];
  /** Sand, car parks and other racing tarmac, for circuits whose ground is painted. */
  surfaceWays: SurfaceWay[];
  /** The lanes of car parks, and the ids of streets driven one way, for the same circuits. */
  aisles: { id: string; points: [number, number][] }[];
  oneWays: string[];
  /** Roads and airfields for kilometres round, for the same circuits. */
  countryWays: StreetWay[];
  /** The town's houses past the block, for the same circuits. */
  countryHouses: BuildingWay[];
  /** Walls, rails and fences as mapped, near the lap. */
  barrierWays: BarrierWay[];
  /** Kit trees, planted at the survey's own tree nodes. */
  kitTrees: string[];
}

/** Open country keeps its ponds: a seaside town's water layer is its pools and its harbour, drawn already. */
async function loadPonds(circuitId: string): Promise<GreenWay[]> {
  const file = join(REPO_ROOT, "public/environments", circuitId, "water.json");
  const { polygons } = JSON.parse(await readFile(file, "utf8")) as { polygons: { id: string; points: [number, number][] }[] };
  return polygons.map(({ id, points }) => ({ id, kind: "pond", points }));
}

/** Under this it is a kiosk or a lorry, and as low as one. */
const HUT_M2 = 90;
const HUT_M = 3.4;

/** Those of the houses that lie in the box, with the heights their kind has in this town. */
function withHeights(houses: BuildingWay[], bbox: RasterBBox, paint: OutskirtsPaint, plane: ScenePlane): BuildingWay[] {
  const isInside = ([lon, lat]: [number, number]) => lon > bbox.minLon && lon < bbox.maxLon && lat > bbox.minLat && lat < bbox.maxLat;
  return houses.filter(({ footprint }) => footprint.every(isInside)).map((house, n) => {
    const area = ringAreaM2(house.footprint.map(([lon, lat]) => ({ x: plane.x(lon), z: plane.z(lat) })));
    return { ...house, tags: { height: (area < HUT_M2 ? HUT_M : untaggedHeight(paint, area, n)).toFixed(1) } };
  });
}

/** The reads, all of them, in one place. */
export async function loadBakeInputs(circuitId: string, refresh = false): Promise<BakeInputs> {
  const coords = await loadCircuitCoords(circuitId);
  const bbox = circuitBBox(coords);
  const overrides = await loadOverrides(circuitId);
  const raster = overWater(await fetchElevationRaster({ kind: "dtm", bbox, refresh }), overrides?.terrain?.waterLevelM);
  const lapHeights = await loadLapHeights(circuitId);
  const dtm = lapHeights ? settleOnLap(raster, coords, scenePlaneFor(coords), lapHeights) : raster;
  // Use a surface model only if the raster came back with data; providers claim boxes
  // they hold nothing for.
  const provider = providerFor(bbox);
  const surface = provider?.layerFor("mnh")
    ? await fetchElevationRaster({ kind: "mnh", bbox, refresh })
    : null;

  const paint = groundPaintFor(circuitId);
  const countryBox = circuitBBox(coords, DEFAULT_PADDING_M + HOUSES_M);
  const mapped = paint ? await fetchBuildingWays(`${circuitId}-country`, countryBox, refresh) : [];
  const { tracedIn } = paint?.beyond.houses ?? {};
  const traced = tracedIn ? unmapped(await fetchTracedHouses(circuitId, tracedIn, countryBox, refresh), mapped) : [];

  return {
    circuitId,
    coords,
    bbox,
    dtm,
    camber: await loadLapCamber(circuitId),
    mnh: surface && surface.header.validCount > 0 ? surface : null,
    structures: await fetchStructureWays(circuitId, bbox, refresh),
    // Where the heights know the sea, the mapped line is only another day's tide; where the open water is drawn by hand,
    // the map's areas of it would cut the same shore twice.
    shoreWays: (await fetchShoreWays(circuitId, bbox, refresh)).filter(
      ({ kind }) => !(provider?.knowsWater && kind === "coastline") && !(overrides?.terrain?.waterLevelM && kind === "water"),
    ),
    buildingWays: [...(await fetchBuildingWays(circuitId, bbox, refresh)), ...(paint ? withHeights(traced, bbox, paint.beyond.houses, scenePlaneFor(coords)) : [])],
    greenWays: [...(await fetchGreenWays(circuitId, bbox, refresh)), ...(paint?.beyond.hasFields ? await loadPonds(circuitId) : [])],
    breaklineWays: await fetchBreaklineWays(circuitId, bbox, refresh),
    streetWays: await fetchStreetWays(circuitId, bbox, refresh),
    surfaceWays: paint ? await fetchSurfaceWays(circuitId, bbox, refresh) : [],
    aisles: paint ? await fetchAisles(circuitId, bbox, refresh) : [],
    oneWays: paint ? await fetchOneWays(circuitId, beyondBox(scenePlaneFor(coords)), refresh) : [],
    countryWays: paint ? await fetchCountryWays(circuitId, beyondBox(scenePlaneFor(coords)), refresh) : [],
    countryHouses: [...mapped, ...traced],
    barrierWays: await fetchBarrierWays(circuitId, circuitBBox(coords, BARRIER_REACH_M), refresh),
    overrides,
    // Kit house packs, switched off: a stretched model reads as a different city. The
    // list is the switch.
    kitHouses: await loadKitHouses(REPO_ROOT, []),
    kitTrees: paint
      ? paint.trees
      : await loadKitPaths(REPO_ROOT, "assets/models/kenney-city-suburban", ["tree-"]),
    // Switched off for the same reason: a kit's painted speedboat among the
    // harbour's white yachts was a toy in somebody else's colours. The short
    // berths take the parametric yacht at their own length instead.
    kitBoats: await loadKitPaths(REPO_ROOT, "assets/models/kenney-watercraft", []),
  };
}

/**
 * Everything the bake and the audit both need, built once from one recipe so they
 * cannot disagree.
 */
export interface CircuitGround {
  circuitId: string;
  overrides: CityOverrides | null;
  overrideStats: OverrideStats;
  coords: [number, number][];
  bbox: ReturnType<typeof circuitBBox>;
  plane: ScenePlane;
  field: HeightField;
  /** The ground before cuttings were burned in. The tunnel's roof is measured against this. */
  hill: HeightField;
  corridor: ReturnType<typeof buildCorridor>;
  tunnels: TunnelMask;
  vaults: VaultedRuns;
}

export function buildCircuitGround(inputs: BakeInputs): CircuitGround {
  const { circuitId, coords, bbox, structures, overrides } = inputs;
  const plane = scenePlaneFor(coords);
  const overrideStats = emptyOverrideStats();
  const dtm = withGroundUnderLap(inputs.dtm, overrides, plane, overrideStats);
  // The surveyed lines, indexed on the raster so the burn can stop at them.
  const lines = buildBreaklines(dtm.header, inputs.breaklineWays, inputs.shoreWays);

  const found = buildTunnelMask(coords, structures, plane, {
    ignoreWays: overrides?.tunnels?.ignoreWays,
    groundAt: (lon, lat) => sampleRaster(dtm, lon, lat),
  });
  overrideStats.ignoredTunnelWays = overrides?.tunnels?.ignoreWays?.length ?? 0;

  const tunnelMasks = (overrides?.masks ?? []).filter((mask) => mask.kind === "tunnel");
  overrideStats.tunnelMasks = tunnelMasks.length;
  const tunnels: TunnelMask = tunnelMasks.length
    ? {
        ...found,
        buried: (lon, lat) =>
          found.buried(lon, lat) ||
          tunnelMasks.some((mask) => pointInPolygon(lon, lat, mask.polygon)),
      }
    : found;

  // Two passes: the first keeps the whole tagged tunnel unburned to measure the hill,
  // the second burns in the approaches as cuttings.
  const survey = buildHeightField({
    dtm,
    track: {
      coords,
      halfWidthM: DEFAULT_TRACK_HALF_WIDTH_M,
      buried: tunnels.buried,
      camber: inputs.camber ?? undefined,
    },
  });
  const vaults = vaultedRuns(survey, plane, tunnels, overrides?.tunnels?.gallery);
  const field = buildHeightField({
    dtm,
    track: {
      coords,
      halfWidthM: DEFAULT_TRACK_HALF_WIDTH_M,
      buried: tunnels.buried,
      vaulted: vaults.covers,
      walls: lines.crossesLonLat,
      camber: inputs.camber ?? undefined,
    },
  });
  // Applied after the burn-in: a hand-set height is the last word, over both
  // the raster and the road.
  applyTerrainOverrides(field, overrides, plane, overrideStats);

  return {
    circuitId,
    overrides,
    overrideStats,
    coords,
    bbox,
    plane,
    field,
    hill: survey,
    corridor: buildCorridor(coords, plane),
    tunnels,
    vaults,
  };
}
