/**
 * Bakes a circuit's city into GLB. Everything reads one height field, so terrain,
 * buildings, water and the track agree on where the ground is.
 */

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { isNightRace } from "../../src/data/night-races";
import { DIORAMA_COLORS } from "../../src/lib/env/diorama-palette";
import { ENVIRONMENT_ATTRIBUTION } from "../../src/lib/env/environment-types";
import {
  BELT_BUDGET,
  BELT_CELL_M,
  BELT_ORDER,
  BELT_RADIUS_M,
  beltAtDistance,
  type Belt,
} from "./belts";
import { DEFAULT_TRACK_HALF_WIDTH_M, type HeightField } from "./heightfield";
import { createMesh, isEmpty, triangleCount, type Mesh } from "./mesh";
import type { ScenePlane } from "./plane";
import {
  applyAlbedo,
  keepLights,
  applyAmbientOcclusion,
  buildGroundShade,
  clearShade,
  ringDistance,
  buildOccluders,
  paintGround,
} from "./ao";
import { PIT_LANES } from "../../src/data/pit-lanes";
import { BANK } from "../../src/lib/track/pit-lane";
import { surveyBarriers } from "./barriers";
import { buildBays, rowInScene } from "./bays";
import { rowsOfBays } from "./bay-rows";
import { packLamps, paintLampLight, streetLamps } from "./street-lamps";
import { closeMedians } from "./medians";
import { asInTown, type StreetWay } from "./overpass";
import { outskirtsOf } from "./outskirts";
import { PAST_RIM } from "../../src/lib/env/past-rim";
import { laneMarks, throughRoads, trafficLanes } from "./traffic-lanes";
import { packBoxes, yardBoxes } from "./yards";
import type { SurveyedBarrier } from "../../src/lib/track/surveyed-barriers";
import { loadCityColors } from "./city-colors";
import { bakeBeyond } from "./beyond";
import { bakeGroundMap, FOOTWAYS, groundPaintFor, outskirtsSurvey, surveyedBays, surveyedLots, surveyedRings, surveyedTrees } from "./ground-map";
import { findTrees, guessCanopy, GUESS_SPACING_M, packTrees, pitGround, woodFloor } from "./canopy";
import { buildGreenery, groundTop, plantTrees, type GreeneryResult } from "./greenery";
import { buildSurfaceIndex } from "./baked-scene";
import { buildTownBenches, NO_BENCHES } from "./benches";
import { buildVergeRoom } from "./verge-room";
import type { TrackCamber } from "../../src/lib/track/track-camber";
import type { VergeRoom } from "../../src/lib/track/track-reach-limit";
import { buildBreaklines } from "./breaklines";
import { buildRibbon } from "./ribbon";
import { buildGround } from "./ground";
import { buildStreetGround } from "./streets";
import { chooseKitHouses, repaintKitHouse, KIT_BUDGET_SHARE, type KitResult } from "./kit";
import { measureBuildingHeights, type HeightStats } from "./building-heights";
import { buildPiers, type PierResult } from "./piers";
import { berthYachts, buildProps, type PropResult } from "./props";
import type { GroundMap } from "../../src/lib/env/city-loader";
import { buildCoastline, type CoastlineStats } from "./coastline";
import { buildShoreDistance } from "./shore-distance";
import { applyBuildingOverrides, overrideShoreWays, type OverrideStats } from "./overrides";
import type { TunnelMask } from "./tunnels";
import { buildStreetMouths } from "./street-mouths";
import { buildUnderpasses } from "./underpass";
import { buildLandmarks, lampHeads } from "./landmarks";
import { circuitLengthM } from "./circuit";
import { bakeGallery, galleryHollow, type VaultedRuns } from "./gallery";
import { latticeOf, type MeshKind, writeGlb } from "./glb";
import {
  bakeBuildings,
  bakeKitPlinths,
  type BuildingResult,
  buildRoadIndex,
  emptyBuildingResult,
  fromOverpass,
  prepareBuildings,
  TRACK_CLEARANCE_M,
} from "./buildings";
import {
  bakePierDecks,
  bakeTerrain,
  bakeWater,
  buildLandAt,
  modelRim,
  roadLevel,
  type TerrainResult,
} from "./terrain";
import { bakeRoadside } from "./roadside";
import { camberOver } from "./lap-camber";
import { buriedSpans, trackElevations } from "./lap-profile";
import { buildCircuitGround, loadBakeInputs, type BakeInputs } from "./bake-inputs";

const REPO_ROOT = new URL("../..", import.meta.url).pathname;

const OUTPUT_ROOT = join(REPO_ROOT, "public", "environments");

/**
 * Wider than the corridor: a tree's canopy reaches past its trunk, and Monaco's
 * street trees are mapped right at the kerb.
 */
const TREE_CLEARANCE_M = 11;
/** The viewer's banks beside the lap carry no shade: they reach this far from its middle. */
const LAP_BANKS_M = 18;
/** Past them the ground takes this far to get back its full shade. */
const SHADE_EASE_M = 12;
/** Lamps, palms and traffic go on this far past the block's rim. Int16 decimetres end soon after. */
const TOWN_PAST_M = 890;
/** The ground ends this much inside the block's square, at worst. */
const RIM_M = 15;

/** The palette's building hue, luminance divided out, that merged models are pulled toward. */
const MODEL_TONE: [number, number, number] = (() => {
  const hex = DIORAMA_COLORS.building.replace("#", "");
  const rgb = [0, 2, 4].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255);
  const luminance = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  return [rgb[0] / luminance, rgb[1] / luminance, rgb[2] / luminance];
})();

export interface BakeReport {
  /** Off the surface model, or guessed off the satellite's woods; the map's own are props. */
  trees: number;
  circuitId: string;
  /** Whose heights the ground is. */
  elevation: string;
  belts: Record<Belt, { bytes: number; triangles: number; drawCalls: number }>;
  buildings: BuildingResult;
  cellsByBelt: Record<Belt, number>;
  conform: TerrainResult["conform"];
  holesFilled: number;
  inletsFilled: number;
  isletsDrowned: number;
  trackVertices: number;
  galleryTriangles: number;
  barrierTriangles: number;
  piers: PierResult;
  coast: CoastlineStats;
  heights: HeightStats;
  tunnels: TunnelMask;
  vaults: VaultedRuns["stats"];
  props: PropResult["stats"];
  greenery: GreeneryResult["stats"];
  kit: KitResult["stats"] & { plinths: number };
  slopeShaded: number;
  overrides: OverrideStats;
}

export async function bakeCircuit(circuitId: string, refresh = false): Promise<BakeReport> {
  return bakeFrom(await loadBakeInputs(circuitId, refresh));
}

export interface BakeOptions {
  /** Where the GLBs and the manifest land. Defaults to `public/environments/<id>`. */
  outDir?: string;
  /** Leaves out the country round the block, which is read off the network. */
  blockOnly?: boolean;
}

/** The pipeline itself, over inputs somebody else read. */
export async function bakeFrom(inputs: BakeInputs, options: BakeOptions = {}): Promise<BakeReport> {
  const { circuitId, camber, buildingWays, breaklineWays, streetWays, mnh, kitHouses, kitBoats, kitTrees } =
    inputs;
  const { coords, plane, field, hill, corridor, tunnels, vaults, overrides, overrideStats } =
    buildCircuitGround(inputs);
  const shoreWays = overrideShoreWays(inputs.shoreWays, overrides, overrideStats);
  const greenWays = inputs.greenWays.filter(({ id }) => !overrides?.greens?.remove.includes(id));
  const coast = buildCoastline(shoreWays, field, plane);
  const piers = buildPiers(shoreWays, field, plane);
  const pierDecks = bakePierDecks(piers);

  const elevations = trackElevations(field, coords, plane);
  const gallery = bakeGallery(vaults, hill, plane, overrides?.tunnels?.gallery);
  const roadsideBarrier = bakeRoadside(field, plane, tunnels, DEFAULT_TRACK_HALF_WIDTH_M, (x, z) => corridor.distance(x, z));
  // The surveyed lines the belts' filter may not average across: cliffs and
  // retaining walls from their own query, quays and breakwaters from the shore.
  const breaklines = buildBreaklines(field, breaklineWays, shoreWays);
  // Where there is land at all: a walkway along a pontoon is not ground whose
  // level the town sets, and laying one serrated the quays.
  const shoreDistance = buildShoreDistance(field);
  const landAt = (x: number, z: number): number => {
    const surveyed = coast.signedDistance(x, z);
    return Number.isNaN(surveyed) ? shoreDistance.at(plane.lon(x), plane.lat(z)) : surveyed;
  };
  // The town's own levels, from the street network the audit reads too.
  const isPark = overrides?.terrain?.isPark;
  const streets = buildStreetGround(
    isPark ? [] : streetWays,
    isPark ? [] : coords,
    field,
    plane,
    breaklines,
    landAt,
  );
  const terrainLand = buildLandAt(field, plane, coast, piers);
  const isWater = (x: number, z: number) => terrainLand(x, z) <= 0;
  const camberAt = camberOver(camber, field.trackProfile.coords, plane);
  const benches = groundPaintFor(circuitId)
    ? buildTownBenches(streetWays, inputs.surfaceWays, field, plane, corridor, vaults.under, terrainLand, camberAt)
    : NO_BENCHES;
  const ground = buildGround(
    field, plane, breaklines, streets,
    roadLevel(corridor, field, plane, (x, z) => vaults.under(plane.lon(x), plane.lat(z)), benches, camberAt),
    terrainLand,
  );
  const hollow = galleryHollow(vaults, hill, plane, overrides?.tunnels?.gallery);
  // The road as the viewer draws it, so the ground meets the ribbon at its edge.
  const lapLengthM = (await circuitLengthM(circuitId))
    ?? coords.slice(1).reduce((sum, [lon, lat], i) =>
      sum + Math.hypot(plane.x(lon) - plane.x(coords[i][0]), plane.z(lat) - plane.z(coords[i][1])), 0);
  const ribbon = buildRibbon(coords, elevations, plane, lapLengthM, (x, z) =>
    vaults.under(plane.lon(x), plane.lat(z)), camber);
  const mouths = buildStreetMouths(groundPaintFor(circuitId) ? streetWays : [], inputs.surfaceWays, field, (x, z) => ground.at(x, z, "core"), plane, benches, corridor, overrides?.underpasses);
  const underpass = buildUnderpasses(overrides?.underpasses ?? [], plane, (x, z) => ground.at(x, z, "core"));
  const terrain = bakeTerrain(
    field, ground, plane, corridor, terrainLand, coast.corners, hollow, breaklines, ribbon, underpass.cuts, benches,
  );
  // Under a town that stands high over the sea it would show as a sheet hung below the block.
  const water = terrain.floorM < 0 ? bakeWater(field, plane) : createMesh();

  const buildingsFile = applyBuildingOverrides(
    fromOverpass(buildingWays),
    overrides,
    overrideStats,
  );
  const heightStats = { value: { measured: 0, fellBack: 0, medianDeltaM: 0, tallest: 0 } };
  const measured = measureBuildingHeights(buildingsFile.buildings, mnh, heightStats);
  const buildings = emptyBuildingResult();
  // The drawn surface is the one truth: walls ask for the triangle they will stand on.
  const drawnGround = buildSurfaceIndex(BELT_ORDER.map((belt) => [terrain.meshes[belt]]));
  // The seabed is drawn but is no ground: nothing is built or planted on it.
  const standOn = (x: number, z: number): number => {
    const y = drawnGround.at(x, z);
    return y < 0 ? Number.NaN : y;
  };
  const surveyed = surveyBarriers(inputs.barrierWays, overrides, field.trackProfile.coords, plane, tunnels, standOn, PIT_LANES[circuitId]);
  const barriers = surveyed ? createMesh() : roadsideBarrier;
  // Only where the road is actually drawn: a building over a tunnel is a
  // building over a tunnel, and cutting a slot through it would open the hill.
  const roadIndex = buildRoadIndex(
    field.trackProfile.coords
      .filter(([lon, lat]) => !vaults.covers(lon, lat))
      .map(([lon, lat]) => ({ x: plane.x(lon), z: plane.z(lat) })),
  );
  // After the terrain, because these lie on the ground that is drawn rather
  // than on the field the belts filtered.
  const greenery = buildGreenery(greenWays, standOn, plane, (x, z) => corridor.distance(x, z) >= TRACK_CLEARANCE_M);
  const greeneryStats = { ...greenery.stats };

  const prepared = prepareBuildings(
    buildingsFile, standOn, plane, corridor, hollow, roadIndex, measured, overrides?.buildings?.top ?? {}, buildings, piers.decks, modelRim(field, plane),
  );

  // The kit runs before the props are merged, because its houses are props: it
  // decides which footprints it can do better than an extrusion, and the rest
  // are extruded as they always were.
  const kit = chooseKitHouses(
    prepared.map((building) => ({
      id: building.id,
      ring: building.ring,
      // The floor an extrusion would have used. What the downhill side stands
      // on is the plinth `bakeBuildings` walls up to it.
      groundY: building.base,
      heightM: building.heightM,
      centreX: building.centreX,
      centreZ: building.centreZ,
    })),
    kitHouses,
    corridor,
    plane,
    (distanceM) => {
      const belt = beltAtDistance(distanceM);
      return belt === "far" ? null : belt;
    },
    Math.round(BELT_BUDGET.city.triangles * KIT_BUDGET_SHARE),
  );
  const kitHousePaths = new Set(kitHouses.map((model) => model.path));
  const tags = new Map(buildingWays.map(({ id, tags }) => [id, tags.building ?? "yes"]));
  bakeBuildings(prepared, buildings, kit.taken, await loadCityColors(circuitId), (id) => tags.get(id) ?? "yes");
  const kitPlinths = bakeKitPlinths(kit, buildings.meshes, standOn, corridor);

  // Berthed from the harbour survey, the kit's houses, then whatever the
  // overrides add by hand.
  const overrideProps = overrides?.props ?? [];
  overrideStats.props = overrideProps.length;
  const props = await buildProps(
    [
      ...berthYachts(piers, overrides?.quays ?? [], isWater, plane, kitBoats),
      ...plantTrees(greenWays, kitTrees, plane, (x, z) => corridor.distance(x, z) >= TREE_CLEARANCE_M),
      ...kit.placements,
      ...overrideProps,
    ],
    standOn,
    plane,
    REPO_ROOT,
    // The kit's houses take this scene's paint; its trees and its boats keep
    // their own, because a green tree and a white hull are already the colours
    // the thing is.
    (path, mesh) => {
      if (kitHousePaths.has(path)) repaintKitHouse(mesh);
    },
  );
  props.stats.berthed = (props.stats.byKind.yacht ?? 0) + (props.stats.byKind.sailboat ?? 0);
  props.stats.fromOverrides = overrideProps.length;

  const landmarks = buildLandmarks(overrides?.landmarks ?? [], plane, standOn);

  // Occlusion last: everything that casts it has to exist first.
  const standing = [
    landmarks,
    buildings.meshes.core,
    buildings.meshes.city,
    buildings.meshes.far,
    // A kit house in a row of kit houses shades the one beside it, and a hull
    // shades the hull it is moored against. Props are built before this for
    // exactly that reason.
    props.dark,
    props.light,
    props.models,
  ];
  // Barriers occlude nothing worth the trouble and, being thin and at ground
  // level in a street canyon, they come back from the AO pass nearly black.
  const occluders = buildOccluders(field, plane, standing, (x, z) => ground.at(x, z, "core"));
  for (const mesh of [
    ...standing,
    pierDecks,
    props.dark,
    props.light,
    props.models,
  ]) {
    applyAmbientOcclusion(mesh, occluders);
  }
  // AO writes `colors` from nothing, so a model's palette is multiplied in after it.
  if (groundPaintFor(circuitId)) applyAlbedo(props.models, [1, 1, 1], 1);
  else applyAlbedo(props.models, MODEL_TONE);
  applyAlbedo(landmarks, [1, 1, 1], 1);
  keepLights(landmarks);
  // The walls' own bands, over the occlusion that shares the array.
  for (const belt of BELT_ORDER) applyAlbedo(buildings.meshes[belt], [1, 1, 1], 1);
  // One reading of how steep the ground is, for every belt alike: the drawn
  // surface over a stride of eight metres. Read off the raw field, a cliff's
  // spikes shaded the smoothed face as a field of flames.
  const SLOPE_STRIDE_M = 8;
  const slopeDegAt = (x: number, z: number): number => {
    const east = ground.at(x + SLOPE_STRIDE_M, z, "core");
    const west = ground.at(x - SLOPE_STRIDE_M, z, "core");
    const south = ground.at(x, z + SLOPE_STRIDE_M, "core");
    const north = ground.at(x, z - SLOPE_STRIDE_M, "core");
    if ([east, west, south, north].some(Number.isNaN)) return 0;
    const run = Math.hypot(
      (east - west) / (2 * SLOPE_STRIDE_M),
      (south - north) / (2 * SLOPE_STRIDE_M),
    );
    return (Math.atan(run) * 180) / Math.PI;
  };
  const paint = groundPaintFor(circuitId);
  // The ground's shade once, on the finest surface, and every belt reads it.
  const groundShade = buildGroundShade(
    occluders,
    {
      minX: plane.x(field.bbox.minLon),
      maxX: plane.x(field.bbox.maxLon),
      minZ: plane.z(field.bbox.maxLat),
      maxZ: plane.z(field.bbox.minLat),
    },
    (x, z) => ground.at(x, z, "core"),
    slopeDegAt,
  );
  const offPits = ringDistance(pitGround(circuitId, inputs.coords));
  const seenShade = paint
    ? clearShade(groundShade, (x, z) => Math.min(corridor.distance(x, z) - LAP_BANKS_M, offPits(x, z) - BANK.widthM), SHADE_EASE_M)
    : groundShade;
  for (const belt of BELT_ORDER) {
    paintGround(terrain.meshes[belt], seenShade, occluders, slopeDegAt, terrain.blocks.coarsestCellAt);
  }
  const slopeShaded = groundShade.sloped;

  const outDir = options.outDir ?? join(OUTPUT_ROOT, circuitId);
  await mkdir(outDir, { recursive: true });

  // Masts and lorries read as trees too, on a quay or a car park.
  const tarmac = (overrides?.masks ?? [])
    .filter(({ kind }) => kind === "tarmac")
    .map(({ polygon }) => polygon.map(([lon, lat]) => ({ x: plane.x(lon), z: plane.z(lat) })));
  const canopy = mnh ?? (paint && !paint.trees.length ? await guessCanopy(greenWays, inputs.bbox, plane) : null);
  // A guess knows nothing of what was cleared beside the lap.
  const cleared = canopy === mnh
    ? (overrides?.greens?.cleared ?? []).map((ring) => ring.map(([lon, lat]) => ({ x: plane.x(lon), z: plane.z(lat) })))
    : await surveyedRings(circuitId, plane);
  const inScene = (points: [number, number][]) => points.map(([lon, lat]) => ({ x: plane.x(lon), z: plane.z(lat) }));
  const lapDistance = (x: number, z: number) => corridor.distance(x, z);
  const surveyedRows = paint ? (await surveyedBays(circuitId)).map((row) => rowInScene(row, plane)) : [];
  const houses = prepared.map(({ ring }) => ring);
  const carParks = inputs.surfaceWays.filter(({ kind }) => kind === "paved").map(({ points }) => inScene(points));
  const [aisleIds, oneWays, blockIds] = [new Set(inputs.aisles.map(({ id }) => id)), new Set(inputs.oneWays), new Set(streetWays.map(({ id }) => id))];
  // A town's street is as wide on either side of the rim, so the widths are worked out once for both.
  const townsOwn = paint?.town ? closeMedians([...streetWays, ...asInTown(inputs.countryWays.filter(({ id }) => !blockIds.has(id)), oneWays)], oneWays, inScene) : [];
  const widthOf = new Map(townsOwn.map(({ id, lanes }) => [id, lanes]));
  const [townWays, outerWays] = [streetWays, inputs.countryWays].map((ways) => ways.map((way) => ({ ...way, lanes: widthOf.get(way.id) ?? way.lanes })));
  const drivenOf = (ways: StreetWay[]) => ways
    .filter(({ id, offGround, area, highway }) => !offGround && !area && !aisleIds.has(id) && !FOOTWAYS.has(highway) && highway !== "pedestrian")
    .map(({ id, points, highway, lanes }) => ({ points: inScene(points), highway, widthM: lanes, isOneWay: oneWays.has(id) }));
  const drivenStreets = drivenOf(townWays);
  const outerStreets = paint?.town ? drivenOf(outerWays.filter(({ id }) => !blockIds.has(id))) : [];
  const edge = { west: plane.x(inputs.bbox.minLon), east: plane.x(inputs.bbox.maxLon), north: plane.z(inputs.bbox.maxLat), south: plane.z(inputs.bbox.minLat) };
  const pastRim = (x: number, z: number) => Math.max(edge.west - x, x - edge.east, edge.north - z, z - edge.south);
  const isNearRim = (x: number, z: number) => pastRim(x, z) < TOWN_PAST_M;
  /** Where a thing stands: on the block, or on what only the viewer knows the height of. */
  const footAt = (x: number, z: number) => {
    const top = groundTop(standOn, x, z);
    return Number.isNaN(top) && paint?.town && pastRim(x, z) > -RIM_M ? PAST_RIM / 10 : top;
  };
  const marked = (kind: "trees" | "palms") => (paint ? surveyedTrees(kind, circuitId, plane, footAt, lapDistance) : []);
  const [single, palms] = [await marked("trees"), await marked("palms")];
  const found = paint && canopy
    ? await findTrees(
        canopy, plane, [...prepared.map(({ ring }) => ring), pitGround(circuitId, inputs.coords), ...tarmac, ...cleared], streetWays,
        occupied([landmarks, props.models]), standOn, (x, z) => corridor.distance(x, z), TREE_CLEARANCE_M,
        canopy === mnh ? paint.farTreesM : GUESS_SPACING_M, paint.spruces,
      )
    : [];
  const spruces = found.filter(({ heightM }) => heightM >= (paint?.spruces?.fromM ?? Infinity));
  const trees = [...single, ...found.filter((tree) => !spruces.includes(tree))];
  const bays = buildBays(
    paint?.town ? rowsOfBays({ aisles: inputs.aisles.map(({ points }) => inScene(points)), streets: drivenStreets, carParks, houses, lapDistance }, surveyedRows) : surveyedRows,
    standOn,
    laneMarks(paint?.town ? throughRoads(drivenStreets) : [], lapDistance),
  );
  const groundMap = paint
    ? await bakeGroundMap(outDir, circuitId, paint, inputs.bbox, plane, inputs.coords, {
        green: greenWays,
        shore: shoreWays,
        streets: townWays,
        surfaces: inputs.surfaceWays,
        houses: buildingWays.filter(({ id }) => !overrides?.buildings?.remove?.includes(id)),
        woods: woodFloor(found),
        masks: overrides?.masks ?? [],
      })
    : undefined;
  const lamps = lampHeads(overrides?.landmarks ?? [], plane, standOn);
  if (groundMap && lamps.length) groundMap.lamps = lamps;
  for (const [kind, all] of [["trees", trees], ["palms", palms], ["spruces", spruces]] as const) {
    if (!groundMap || !all.length) continue;
    groundMap[kind] = `${kind}.bin`;
    await writeFile(join(outDir, groundMap[kind]), new Uint8Array(packTrees(all).buffer));
  }
  if (paint?.town && groundMap) {
    const lots = [...carParks, ...[...(await surveyedLots(circuitId)), ...(await outskirtsSurvey(circuitId)).paved].map(inScene)];
    const lamps = streetLamps({ streets: [...drivenStreets, ...outerStreets], carParks: lots, houses, lapDistance, footAt });
    const nearestFirst = <T extends { x: number; z: number }>(all: T[]) => all.map((one) => ({ one, lapM: lapDistance(one.x, one.z) })).sort((a, b) => a.lapM - b.lapM).map(({ one }) => one);
    const throughTown = throughRoads([...drivenStreets, ...outerStreets.filter(({ highway }) => highway !== "residential")]);
    Object.assign(groundMap, { lanes: "lanes.json", streetLamps: "street-lamps.bin", lampLight: "lamp-light.webp", boxes: "boxes.bin" });
    await Promise.all([
      writeFile(join(outDir, "boxes.bin"), new Uint8Array(packBoxes(nearestFirst(yardBoxes({ houses: prepared, streets: drivenStreets, lapDistance, standOn }))).buffer)),
      writeFile(join(outDir, "lanes.json"), JSON.stringify(trafficLanes(throughTown, (x, z) => (isNearRim(x, z) ? footAt(x, z) : Number.NaN), lapDistance))),
      writeFile(join(outDir, "street-lamps.bin"), new Uint8Array(packLamps(nearestFirst(lamps), isNearRim).buffer)),
      // As far as the plots go: past the rim there is a light to every street too.
      paintLampLight(join(outDir, "lamp-light.webp"), lamps, outskirtsOf(groundMap)),
    ]);
  }
  if (paint && groundMap && !options.blockOnly) {
    groundMap.beyond = await bakeBeyond(outDir, plane, paint.beyond, groundMap, outerWays, inputs.countryHouses, (x, z) => Number.isNaN(standOn(x, z)), found.length > 0, isNightRace(circuitId), overrides?.terrain?.waterLevelM, paint.town && (await outskirtsSurvey(circuitId)));
  }

  const layout: Record<Belt, { kind: MeshKind; mesh: Mesh }[]> = {
    core: [
      { kind: "terrain", mesh: terrain.meshes.core },
      { kind: "building", mesh: buildings.meshes.core },
      { kind: "gallery", mesh: gallery.shell },
      { kind: "lamp", mesh: gallery.lamps },
      { kind: "tunnel", mesh: underpass.bore },
      { kind: "boreRoad", mesh: underpass.road },
      { kind: "portal", mesh: underpass.walls },
      { kind: "tunnel", mesh: mouths.dark },
      { kind: "portal", mesh: mouths.frame },
      { kind: "barrier", mesh: barriers },
      // Flat, ground-level and near the road, so they belong with the core.
      { kind: "pool", mesh: greenery.pools },
      { kind: "pond", mesh: greenery.ponds },
      { kind: "pitch", mesh: greenery.pitches },
    ],
    city: [
      { kind: "terrain", mesh: terrain.meshes.city },
      { kind: "building", mesh: buildings.meshes.city },
      // The harbour is one thing, so its decks ship whole rather than split
      // across belts by distance, which would cut a pontoon in half.
      { kind: "pier", mesh: pierDecks },
      // The boats belong to the harbour they are tied to, so they ship with it.
      { kind: "propDark", mesh: props.dark },
      { kind: "prop", mesh: props.light },
      { kind: "model", mesh: props.models },
      { kind: "model", mesh: landmarks },
      { kind: "bays", mesh: bays },
      // Parks are ground cover and reach well past the core's 150 m, so they
      // ship with the belt that covers the city rather than with the track.
      // On painted ground the picture already has them.
      ...(groundMap ? [] : [{ kind: "park" as const, mesh: greenery.parks }]),
    ],
    far: [
      { kind: "terrain", mesh: terrain.meshes.far },
      { kind: "building", mesh: buildings.meshes.far },
      { kind: "water", mesh: water },
      // The block the whole thing is cut from: it arrives with the belt that
      // owns the rim, so a wide shot never shows the model without its body.
      { kind: "plinth", mesh: terrain.plinth },
    ],
  };

  const belts = {} as BakeReport["belts"];
  const lattice = latticeOf([...BELT_ORDER.map((belt) => terrain.meshes[belt]), terrain.plinth]);
  for (const belt of BELT_ORDER) {
    const parts = layout[belt].filter((part) => !isEmpty(part.mesh));
    const bytes = await writeGlb(join(outDir, `${belt}.glb`), parts, lattice);
    belts[belt] = {
      bytes,
      triangles: parts.reduce((sum, part) => sum + triangleCount(part.mesh), 0),
      drawCalls: parts.length,
    };
  }

  const report: BakeReport = {
    circuitId,
    elevation: inputs.dtm.header.provider,
    trees: trees.length,
    belts,
    buildings,
    cellsByBelt: terrain.cellsByBelt,
    conform: terrain.conform,
    holesFilled: terrain.holesFilled,
    inletsFilled: terrain.inletsFilled,
    isletsDrowned: terrain.isletsDrowned,
    trackVertices: elevations.length,
    galleryTriangles: triangleCount(gallery.shell) + triangleCount(gallery.lamps),
    barrierTriangles: triangleCount(barriers),
    piers,
    coast: coast.stats,
    heights: heightStats.value,
    tunnels,
    vaults: vaults.stats,
    props: props.stats,
    greenery: greeneryStats,
    kit: { ...kit.stats, plinths: kitPlinths },
    slopeShaded,
    overrides: overrideStats,
  };
  // Painted ground has a verge laid over it; elsewhere there is none to hold back.
  const stopsAt = [...prepared.flatMap(({ ring, onRoof }) => (onRoof ? [] : [ring])), ...underpass.cuts];
  const verge = groundMap
    ? buildVergeRoom(ribbon, standOn, isWater, stopsAt, (x, z) => vaults.under(plane.lon(x), plane.lat(z)))
    : undefined;
  await writeManifest(outDir, circuitId, field, plane, report, elevations, buriedSpans(plane, field, vaults), verge, camber, groundMap, surveyed);
  return report;
}

/** Whether something already stands within a few metres of a point. */
function occupied(meshes: Mesh[]): (x: number, z: number) => boolean {
  const CELL_M = 3;
  const cells = new Set<string>();
  const key = (x: number, z: number) => `${Math.floor(x / CELL_M)},${Math.floor(z / CELL_M)}`;
  for (const { positions } of meshes) {
    for (let i = 0; i < positions.length; i += 9) {
      const [ax, , az, bx, , bz, cx, , cz] = positions.slice(i, i + 9);
      const steps = Math.ceil(Math.max(Math.hypot(bx - ax, bz - az), Math.hypot(cx - ax, cz - az), 1) / CELL_M) + 1;
      for (let u = 0; u <= steps; u++) {
        for (let v = 0; u + v <= steps; v++) {
          cells.add(key(ax + ((bx - ax) * u + (cx - ax) * v) / steps, az + ((bz - az) * u + (cz - az) * v) / steps));
        }
      }
    }
  }
  return (x, z) => [-1, 0, 1].some((dx) => [-1, 0, 1].some((dz) => cells.has(key(x + dx * CELL_M, z + dz * CELL_M))));
}

async function writeManifest(
  outDir: string,
  circuitId: string,
  field: HeightField,
  plane: ScenePlane,
  report: BakeReport,
  trackElevationProfile: number[],
  buried: [number, number][],
  verge: VergeRoom | undefined,
  camber: TrackCamber | null,
  ground: GroundMap | undefined,
  barriers: SurveyedBarrier[] | undefined,
): Promise<void> {
  const manifest = {
    schemaVersion: 2,
    circuitId,
    style: "city",
    datum: "msl",
    origin: { lon: plane.centerLon, lat: plane.centerLat },
    bbox: field.bbox,
    belts: Object.fromEntries(
      BELT_ORDER.map((belt) => [
        belt,
        {
          file: `${belt}.glb`,
          bytes: report.belts[belt].bytes,
          triangles: report.belts[belt].triangles,
          drawCalls: report.belts[belt].drawCalls,
          radiusM: belt === "far" ? null : BELT_RADIUS_M[belt],
          cellM: BELT_CELL_M[belt],
        },
      ]),
    ),
    counts: {
      buildings: report.buildings.built,
      triangles: BELT_ORDER.reduce((sum, belt) => sum + report.belts[belt].triangles, 0),
      drawCalls: BELT_ORDER.reduce((sum, belt) => sum + report.belts[belt].drawCalls, 0),
    },
    track: {
      /** One height per centreline vertex, closing duplicate dropped. */
      elevations: trackElevationProfile,
      halfWidthM: DEFAULT_TRACK_HALF_WIDTH_M,
      /** Fractions of lap length where the road runs under the ground. */
      buried,
      verge,
      ...(camber && { camber }),
    },
    ground,
    barriers,
    sources: {
      elevation: report.elevation,
      buildings: "openstreetmap",
      centreline: "bacinger/f1-circuits",
    },
    attribution: ENVIRONMENT_ATTRIBUTION,
    generatedAt: new Date().toISOString().slice(0, 10),
  };
  await writeFile(join(outDir, "city-manifest.json"), JSON.stringify(manifest, null, 2));
}

const USAGE = `Usage:
  bun scripts/env/bake.ts <circuitId> [--refresh]

Builds far.glb, city.glb and core.glb into public/environments/<circuitId>/.`;

async function main() {
  const argv = process.argv.slice(2);
  const circuitId = argv.find((a) => !a.startsWith("--"));
  if (!circuitId || argv.includes("--help")) {
    console.log(USAGE);
    return;
  }

  const report = await bakeCircuit(circuitId, argv.includes("--refresh"));
  const b = report.buildings;
  console.log(`bake — ${report.circuitId}`);
  for (const belt of BELT_ORDER) {
    const entry = report.belts[belt];
    console.log(
      `  ${belt.padEnd(5)} ${(entry.bytes / 1_000_000).toFixed(2).padStart(6)} MB  ` +
        `${String(entry.triangles).padStart(7)} tris  ${entry.drawCalls} draw calls  ` +
        `(${report.cellsByBelt[belt]} terrain cells)`,
    );
  }
  const total = BELT_ORDER.reduce((sum, belt) => sum + report.belts[belt].bytes, 0);
  console.log(`  total ${(total / 1_000_000).toFixed(2)} MB`);
  console.log(
    `  buildings ${b.built} built, ${b.pushedOffTrack} pushed off the track, ` +
      `dropped: ${b.droppedOnTrack} on track, ${b.droppedOverWater} over water, ${b.droppedOffEdge} off the edge, ` +
      `${b.droppedTooLow} too low`
      + (b.terraced ? `, ${b.terraced} terraces split along the fall line` : "")
      + `, ${b.cliffHeights} on a cliff at their tagged height`,
  );
  console.log(`  track profile ${report.trackVertices} vertices`);
  const h = report.heights;
  console.log(
    `  heights ${h.measured} measured from MNH, ${h.fellBack} on OSM tags, ` +
      `median move ${h.medianDeltaM.toFixed(1)} m, tallest ${h.tallest.toFixed(1)} m`,
  );
  console.log(`  gallery ${report.galleryTriangles} tris`);
  console.log(`  barriers ${report.barrierTriangles} tris`);
  console.log(
    `  coast ${report.coast.oriented} of ${report.coast.ways} ways cut the terrain ` +
      `(${report.coast.segments} segments), ${report.coast.unoriented} without a land side, ` +
      `${report.coast.segmentsDropped} segments the raster does not confirm`,
  );
  console.log(
    `  belt seams ${report.conform.nodes} nodes conformed to the coarser chord, ` +
      `worst ${report.conform.worstM.toFixed(2)} m, mean ${report.conform.meanM.toFixed(2)} m, ` +
      `${report.conform.over1M} over 1 m, ${report.conform.over2M} over 2 m`,
  );
  console.log(
    `  enclosed water ${report.holesFilled} cells filled as holes, ${report.inletsFilled} in inlets too narrow to draw, ${report.isletsDrowned} of islets drowned`,
  );
  console.log(
    `  piers ${report.piers.decks.length} decks, ` +
      `${report.piers.skippedOpen} mapped as a line, ` +
      `${report.piers.skippedSmall} too small, ` +
      `${report.piers.skippedSolid} already solid ground`,
  );
  console.log(
    `  surfaces ${report.greenery.pools} pools, ${report.greenery.pitches} pitches, `
      + `${report.greenery.parks} parks`
      + `; ${report.slopeShaded} ground nodes shaded by slope`,
  );
  console.log(
    `  kit ${report.kit.models} houses modelled (${report.kit.triangles.toLocaleString()} tris) — `
      + `${report.kit.eligible} footprints fit the shape, `
      + `${report.kit.noModelFits} had no model at their proportion, `
      + `${report.kit.onTheTrack} on the track, ${report.kit.overBudget} over budget, `
      + `${report.kit.plinths} on a plinth`,
  );
  console.log(
    `  trees ${report.trees} where the survey saw them\n  props ${report.props.placed} placed — ${report.props.berthed} boats berthed along the pontoons`
      + `, ${report.props.fromOverrides} from overrides, ${report.props.fromModels} from models`
      + (report.props.skippedAground ? `, ${report.props.skippedAground} with no ground under them` : ""),
  );
  if (report.tunnels.runs.length) {
    console.log(`  tunnels ${report.tunnels.runs.length} run(s), ${report.tunnels.buriedLengthM} m buried`);
    console.log(
      `  vaults ${report.vaults.vaultedSamples} of ${report.vaults.taggedSamples} tunnel samples`
        + ` have a hill over them, ${report.vaults.cutM} m cut open at the mouths`,
    );
    for (const run of report.tunnels.runs) {
      console.log(`    ${run.name ?? run.wayId} — ${run.lengthM} m`);
    }
  } else {
    console.log("  tunnels none on the racing line");
  }
  const o = report.overrides;
  const applied =
    o.buildingsRemoved + o.buildingsRetimed + o.buildingsAdded + o.buildingsMasked +
    o.terrainPoints + o.waterMasks + o.tunnelMasks + o.ignoredTunnelWays + o.shoreSplines;
  console.log(
    applied
      ? `  overrides ${applied} applied — ${o.buildingsRemoved} removed, ${o.buildingsRetimed} re-heighted, ` +
          `${o.buildingsAdded} added, ${o.buildingsMasked} masked, ${o.terrainPoints} terrain points, ` +
          `${o.waterMasks} water masks, ${o.tunnelMasks} tunnel masks, ${o.ignoredTunnelWays} tunnel ways ignored, ` +
          `${o.shoreSplines} shore splines`
      : "  overrides none",
  );
}

if (import.meta.main) {
  main().catch((err) => {
    console.error(String(err));
    process.exitCode = 1;
  });
}
