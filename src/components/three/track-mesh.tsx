"use client";

import { useMemo, useEffect, useCallback, useState } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  computeBounds,
  lonLatToXZ,
  sceneRadiusFromBounds,
  xzToLonLat,
} from "@/lib/geo-utils";
import {
  addTopDownUv,
  buildExtrudedTrack,
  buildTrackOutline,
  type HalfWidth,
} from "@/lib/track/track-geometry";
import { sampleWidthAt, type TrackWidthProfile } from "@/lib/track/track-width";
import {
  buildKerbGeometry,
  buildTrackEdgeLineGeometry,
} from "@/lib/track/track-kerbs";
import {
  APRON_GROUND_TOLERANCE_M,
  buildBankGeometry,
  buildTrackApronGeometry,
  buildFootprintIndex,
  sampleApronRoom,
  type ApronClearance,
} from "@/lib/track/track-apron";
import { startGridSlots } from "@/lib/race/start-grid";
import StartGridCars, { type PlaceCar, type StandCar } from "@/components/three/start-grid-cars";
import RaceCameraRig from "@/components/three/race-camera-rig";
import RoadHoarding from "@/components/three/road-hoarding";
import type { GridEntry } from "@/lib/race/f1-teams";
import {
  findNearestCurveS,
  resolveStartFinishPlacement,
  type StartFinishPlacement,
} from "@/lib/track/start-finish";
import { buildSpeedProfile } from "@/lib/race/speed-profile";
import { buildRacingLine } from "@/lib/track/racing-line";
import { buildCamberLay, riseAt } from "@/lib/track/track-camber";
import { buildSurveyedBarriers, partBarriers } from "@/lib/track/surveyed-barriers";
import { besideRunOff, buildBarrierGeometry, buildRunOffFloor, buildRunOffPaint } from "@/lib/track/track-barriers";
import { besidePitLane, buildPitLaneGeometry, leavesFor, opensToPitLane, pitSide } from "@/lib/track/pit-lane";
import { PIT_LANES } from "@/data/pit-lanes";
import { HeightGrid, heightsOf, meetAt, sinkUnder } from "@/lib/track/height-grid";
import { plainPitLane } from "@/lib/track/plain-pit-lane";
import { buildPitRoute, pitLimitFor, turn } from "@/lib/race/pit-route";
import { interpolateCarPose, interpolatePitPose } from "@/lib/race/race-sim";
import type { RaceEntry } from "@/lib/race/race-session";
import { tyreStress } from "@/lib/race/tyres";
import { TRAFFIC } from "@/data/traffic";
import { HOARDINGS } from "@/data/hoardings";
import { RUN_OFFS } from "@/data/run-offs";
import { WALLED_CIRCUITS } from "@/data/walled-circuits";
import { asGround, BAKED_MESH_COLORS } from "@/lib/env/diorama-palette";
import { limitHalfWidth, sampleReachLimit, withVergeRoom } from "@/lib/track/track-reach-limit";
import { ASPHALT_TILE_M, ASPHALT_TILE_TONE, surfaceTextures } from "@/lib/track/surface-textures";
import {
  kerbOverrides,
  withBarrierOverrides,
  withCentrelineOverrides,
  withWidthOverrides,
  type TrackOverrides,
} from "@/lib/track/track-overrides";
import TrackEditorMarkers from "@/components/three/track-editor-markers";
import { halfWidthAt } from "@/lib/track/track-geometry";
import type { RaceController } from "@/hooks/use-race-simulation";
import type { CircuitGeoJSON } from "@/lib/f1-circuits";
import {
  type TrackMarkers,
  type TrackViewMode,
} from "@/lib/track/track-markers";
import type { EnvironmentBundle } from "@/lib/env/environment-types";
import EnvironmentLayer from "@/components/three/environment-layer";
import MapCamera from "@/components/three/map-camera";
import RoadMaterial from "@/components/three/road-material";
import SectorBands from "@/components/three/sector-bands";
import PitLaneMesh, { PIT_TEAMS } from "@/components/three/pit-lane-mesh";
import BarrierMeshes from "@/components/three/barrier-meshes";
import StartLine from "@/components/three/start-line";
import { useSurveyedCurve } from "@/hooks/use-surveyed-curve";
import { useDisposed } from "@/hooks/use-disposed";
import { drapeUv, paintGround, type GroundTextures } from "@/lib/env/ground-paint";
import CityLayer from "@/components/three/city-layer";
import CameraGroundClamp from "@/components/three/camera-ground-clamp";
import SeaTraffic from "@/components/three/sea-traffic";
import TownTraffic from "@/components/three/town-traffic";
import type { GroundAt } from "@/lib/env/past-rim";
import { cityFileUrl, type CityManifest } from "@/lib/env/city-loader";
import StudioStage from "@/components/three/studio-stage";
import type { CameraPreset } from "@/components/track/track-viewer";
import {
  TRACK_APRON_RENDER_ORDER,
  TRACK_SURFACE_RAISE,
  TRACK_OVERLAY_RAISE,
  TRACK_RENDER_ORDER,
  TRACK_OVERLAY_RENDER_ORDER,
  getSceneColors,
} from "@/lib/scene-config";

/** How far past the pit lane's edges what was baked stays under it, whose triangles are about as long, and the verges, which hang on the lap. */
const PIT_FLOOR = { cellM: 0.5, reachM: 4, besideM: 0.5, lapM: 2, clearM: 0.05, underLapM: 0.08 };
const RUN_OFF_PAINT_COLOR = "#e9e6df";
/** Lit asphalt where no ground map says what colour it is; the texture carries the variation. */
const ASPHALT_COLOR = "#5c5c60";
/** Pale paving round a track with no city, so a race is not run over a void. */
const PLAIN_GROUND_COLOR = "#cbc5ba";

const UP = new THREE.Vector3(0, 1, 0);
/** Strips a cambered road is cut into lengthwise: a banked corner is a bowl, not a plane. */
const CAMBER_LANES = 8;
/** Placing twenty cars sixty times a second is not worth forty vectors a frame. */
const poseTangent = new THREE.Vector3();
const poseAcross = new THREE.Vector3();
const poseUp = new THREE.Vector3();
const poseTilt = new THREE.Quaternion();
/** Between a car's middle and its wheels. */
const HALF_CAR_M = 0.8;

/** What a vertex colour has to be for `color` to come out of a material painted `material`. */
function perUnit(color: string, material: string): THREE.Color {
  const [wanted, given] = [new THREE.Color(color), new THREE.Color(material)];
  return new THREE.Color(wanted.r / given.r, wanted.g / given.g, wanted.b / given.b);
}

export interface TrackMeshProps {
  geojson: CircuitGeoJSON;
  trackWidth: number;
  elevations?: number[] | null;
  resolvedTheme: "light" | "dark";
  isNight?: boolean;
  cameraPreset?: CameraPreset | null;
  calibratedStartFinishS?: number | null;
  onStartFinishResolved?: (s: number) => void;
  calibrationEnabled?: boolean;
  onCalibrateStartFinish?: (s: number) => void;
  onStartFinishPlacement?: (placement: StartFinishPlacement) => void;
  viewMode: TrackViewMode;
  markers?: TrackMarkers | null;
  environmentBundle?: EnvironmentBundle | null;
  environmentTerrain?: boolean;
  /** A baked city replaces the runtime diorama for this circuit. */
  cityManifest?: CityManifest | null;
  widthProfile?: TrackWidthProfile | null;
  realWidthEnabled?: boolean;
  /** Reduces environment diorama detail (building count) for weaker devices. */
  lowDetail?: boolean;
  /** Race view only: which grid slot the camera sits on. */
  focusIndex?: number;
  /** Race view only: how many start light columns are lit, 0–5. */
  startLightsLit?: number;
  /** Race view only: livery per grid slot, in running order. */
  gridEntries?: GridEntry[];
  /** Race view only: the running simulation, if there is one. */
  raceSim?: RaceController | null;
  /** Seeds the race. */
  raceSeed?: string;
  raceField?: RaceEntry[];
  /** Race view only: race distance in laps. */
  raceLaps?: number;
  /** Race view only: chase camera on, or free camera. */
  cameraFollow?: boolean;
  /** Race view only: the user took the camera. */
  onCameraDetach?: () => void;
  /** Hand corrections from the track editor, laid over the automatic track. */
  overrides?: TrackOverrides | null;
  /** Admin only: the baked ground with nothing standing on it. */
  terrainOnly?: boolean;
  /** Track editor only: a click on the road, as an arc position and the lap it sits on. */
  onTrackPick?: (s: number, lapLengthM: number) => void;
  /** Track editor only: draw its markers. */
  editing?: boolean;
}

export default function TrackMesh({
  geojson,
  trackWidth,
  elevations,
  resolvedTheme,
  isNight,
  cameraPreset,
  calibratedStartFinishS,
  onStartFinishResolved,
  calibrationEnabled,
  onCalibrateStartFinish,
  onStartFinishPlacement,
  viewMode,
  markers,
  environmentBundle,
  environmentTerrain,
  cityManifest,
  widthProfile,
  realWidthEnabled,
  lowDetail,
  focusIndex = 0,
  startLightsLit = 0,
  gridEntries,
  raceSim,
  raceSeed,
  raceField,
  raceLaps = 1,
  cameraFollow,
  onCameraDetach,
  overrides: givenOverrides,
  onTrackPick,
  editing,
  terrainOnly = false,
}: TrackMeshProps) {
  const feature = geojson.features[0];
  const coords = feature.geometry.coordinates;
  // A baked city and the runtime diorama are the same job; only one may run.
  const cityActive = !!cityManifest;
  // Each city that lands is new ground for the camera clamp to read.
  const [citiesLoaded, setCitiesLoaded] = useState(0);
  const ground = cityManifest?.ground;
  const [groundTextures, setGroundTextures] = useState<GroundTextures | null>(null);
  const [groundPastRim, setGroundPastRim] = useState<GroundAt | null>(null);
  // Told a function, the setter would call it.
  const keepGroundPastRim = useCallback((groundAt: GroundAt | null) => setGroundPastRim(() => groundAt), []);
  const onCityLoaded = useCallback(() => setCitiesLoaded((count) => count + 1), []);
  const hasEnvironment = cityActive || !!environmentBundle;

  // Race view is the "what it actually looks like" mode.
  const raceView = viewMode === "realistic";
  // On painted ground the map view is a model of the circuit too, so its road is a road, whatever colours lie on it.
  const paved = raceView || !!cityManifest?.ground;
  // Corrections are made to the road; the schematic ribbon keeps the width it was asked for.
  const overrides = paved ? givenOverrides : null;

  // Kerbs, walls and ground were measured against the road's real edges.
  const realWidthActive = (paved || !!realWidthEnabled) && !!widthProfile;
  const directionSign = markers?.directionSign ?? 1;
  const requestedHalfWidth = useMemo<HalfWidth>(() => {
    if (realWidthActive && widthProfile) {
      return (s: number) => sampleWidthAt(widthProfile, s) / 2;
    }
    return trackWidth;
  }, [realWidthActive, widthProfile, trackWidth]);
  const markerHalfWidth =
    realWidthActive && widthProfile
      ? widthProfile.meanWidthMeters / 2
      : trackWidth;

  const bounds = useMemo(() => computeBounds(coords), [coords]);
  const radius = useMemo(() => sceneRadiusFromBounds(bounds), [bounds]);

  const { curve: surveyed, peakY, minY, terrainSampler, trackSkirtBottom } = useSurveyedCurve({
    coords,
    bounds,
    elevations,
    cityManifest,
    environmentBundle,
    showTerrain: environmentTerrain,
  });

  // The editor's smoothing works on the line every edge is built from.
  const curve = useMemo(
    () => withCentrelineOverrides(surveyed, overrides),
    [surveyed, overrides],
  );

  // Everything on the road is built level across it and laid onto its camber.
  const camber = cityManifest?.track.camber;
  const lay = useMemo(() => (camber ? buildCamberLay(curve, camber) : null), [curve, camber]);
  const lanes = camber ? CAMBER_LANES : 1;

  const groundY = useMemo(
    () => (hasEnvironment ? minY - 1 : -peakY - trackWidth * 2 - 1),
    [hasEnvironment, minY, peakY, trackWidth],
  );
  // In terrain mode the terrain bottom sits at baseY=0. A baked city brings its
  // own sea at y=0, so the stage floor goes just under it.
  const stageFloorY = hasEnvironment
    ? terrainSampler || cityActive
      ? -1
      : groundY - 2
    : groundY - 0.5;

  const samples = useMemo(() => {
    const length = feature.properties.length;
    return Math.max(400, Math.min(2000, Math.round(length / 4)));
  }, [feature.properties.length]);

  // Through a hairpin, or beside another leg, everything is pinched to fit, the ribbon first.
  const reachLimit = useMemo(() => sampleReachLimit(curve, samples), [curve, samples]);
  const halfWidth = useMemo(
    () =>
      limitHalfWidth(
        withWidthOverrides(requestedHalfWidth, overrides, curve.getLength()),
        reachLimit,
      ),
    [requestedHalfWidth, overrides, curve, reachLimit],
  );

  // The narrow/wide gradient is a diagnostic overlay, not part of the scene.
  const widthColorAt = useMemo(() => {
    if (raceView || !realWidthEnabled || !widthProfile) return undefined;
    const narrow = new THREE.Color("#F59E0B");
    const wide = new THREE.Color("#22D3EE");
    const span = Math.max(
      0.01,
      widthProfile.maxWidthMeters - widthProfile.minWidthMeters,
    );
    return (s: number, target: THREE.Color) => {
      const normalized = THREE.MathUtils.clamp(
        (sampleWidthAt(widthProfile, s) - widthProfile.minWidthMeters) / span,
        0,
        1,
      );
      target.copy(narrow).lerp(wide, normalized);
    };
  }, [raceView, realWidthEnabled, widthProfile]);

  // The verge and its bank wear the ground's paint, and a tunnel has neither.
  const hiddenAt = useMemo(() => {
    // Fractions of lap length, matching how the curve is sampled.
    const spans = cityManifest?.track?.buried;
    if (!spans?.length) return undefined;
    return (s: number) => spans.some(([from, to]) => s >= from && s <= to);
  }, [cityManifest]);

  const trackGeometry = useMemo(() => {
    const geometry = buildExtrudedTrack(
      curve,
      halfWidth,
      TRACK_SURFACE_RAISE,
      groundY,
      samples,
      trackSkirtBottom,
      widthColorAt,
      // On painted ground what shows below the road's edge is the quay it runs on.
      ground && !widthColorAt ? perUnit(ground.base, ground.asphalt) : undefined,
      lanes,
    );
    lay?.(geometry);
    return addTopDownUv(geometry, ASPHALT_TILE_M);
  }, [curve, halfWidth, groundY, samples, trackSkirtBottom, widthColorAt, ground, lay, lanes]);

  const outlineGeometry = useMemo(
    () => buildTrackOutline(curve, halfWidth, TRACK_OVERLAY_RAISE, samples),
    [curve, halfWidth, samples],
  );

  // Where the paved verge may go.
  const apronClearance = useMemo<ApronClearance | null>(() => {
    if (!environmentBundle) return null;
    const { centerLon, centerLat } = bounds;
    const footprints = environmentBundle.buildings.buildings
      .map((building) =>
        building.footprint.map(([lon, lat]) => {
          const p = lonLatToXZ(lon, lat, centerLon, centerLat);
          return [p.x, p.z] as [number, number];
        }),
      )
      .filter((ring) => ring.length >= 3);
    const index = buildFootprintIndex(footprints);
    return (point, centre) => {
      if (index(point.x, point.z)) return false;
      if (!terrainSampler) return true;
      // Ground against ground: the rendered surface sits well clear of the terrain.
      const [lon, lat] = xzToLonLat(point.x, point.z, centerLon, centerLat);
      const [centreLon, centreLat] = xzToLonLat(
        centre.x,
        centre.z,
        centerLon,
        centerLat,
      );
      const here = terrainSampler.heightAt(lon, lat);
      const road = terrainSampler.heightAt(centreLon, centreLat);
      return Math.abs(here - road) <= APRON_GROUND_TOLERANCE_M;
    };
  }, [bounds, environmentBundle, terrainSampler]);

  // The verge stops at a house and at a drop, where the bake found one.
  const vergeLimit = useMemo(
    () => withVergeRoom(reachLimit, cityManifest?.track.verge),
    [reachLimit, cityManifest],
  );

  const traffic = TRAFFIC[feature.properties.id];
  const startFinishPlacement = useMemo(
    () =>
      resolveStartFinishPlacement(
        feature.properties.id,
        curve,
        samples,
        calibratedStartFinishS,
      ),
    [feature.properties.id, curve, samples, calibratedStartFinishS],
  );

  const measuredPits = paved ? PIT_LANES[feature.properties.id] : undefined;
  // A race needs somewhere to stop, measured or not.
  const pitLane = useMemo(
    () => measuredPits ?? (raceView && paved ? plainPitLane(feature.properties.id, curve, halfWidth, startFinishPlacement.s) : undefined),
    [measuredPits, raceView, paved, feature.properties.id, curve, halfWidth, startFinishPlacement.s],
  );
  const pitGeometry = useMemo(() => {
    if (!pitLane) return null;
    const built = buildPitLaneGeometry(pitLane, curve, halfWidth, TRACK_SURFACE_RAISE, PIT_TEAMS);
    if (lay) [built.surface, built.solids, built.banks, built.boards].forEach(lay);
    // Its roads in and out come up to the lap's edge and go on under it. A car goes on over it.
    const meetLap = (clearM: number) => meetAt(built.surface, trackGeometry, PIT_FLOOR.cellM, clearM, built.laneVertices);
    const [layRoads, layRoute] = [meetLap(-PIT_FLOOR.underLapM), meetLap(0)];
    layRoads(built.surface);
    return { ...built, layRoute };
  }, [pitLane, curve, halfWidth, lay, trackGeometry]);
  // The bake knows nothing of the pits: what it, and the verges, have under them is brought down.
  const [pitFloor, pitVerge] = useMemo(() => {
    if (!pitGeometry) return [null, null];
    const [floor, verge] = [PIT_FLOOR.reachM, PIT_FLOOR.besideM].map((reachM) => heightsOf(pitGeometry.surface, PIT_FLOOR.cellM, Math.min).widen(reachM));
    if (pitGeometry.banks) sinkUnder(verge, pitGeometry.banks, PIT_FLOOR.clearM);
    return [floor, verge];
  }, [pitGeometry]);
  // A plain town's ground met a road of one width, and comes up through the real one here and there.
  const lapTop = useMemo(
    () => (cityActive && paved && !ground ? heightsOf(trackGeometry, PIT_FLOOR.cellM, Math.max) : null),
    [cityActive, paved, ground, trackGeometry],
  );
  const cityFloor = useMemo(() => {
    if (!lapTop) return pitFloor;
    const floor = new HeightGrid(PIT_FLOOR.cellM).join(lapTop, Math.max).widen(PIT_FLOOR.lapM);
    return pitFloor ? floor.join(pitFloor, Math.min) : floor;
  }, [lapTop, pitFloor]);
  // Kerbs and lines lie right beside it as well: only what it covers goes under.
  const pitCover = useMemo(() => pitGeometry && heightsOf(pitGeometry.surface, PIT_FLOOR.cellM, Math.min, { vertices: pitGeometry.laneVertices }), [pitGeometry]);
  // Always sampled, even with nothing to bump into. The editor's barriers move its edge.
  const apronRoom = useMemo(() => {
    const room = withBarrierOverrides(
      sampleApronRoom(curve, halfWidth, samples, apronClearance, undefined, undefined, vergeLimit),
      overrides,
      curve.getLength(),
      halfWidth,
      vergeLimit,
    );
    // Neither verge nor kerb lies across the road into the pits.
    if (!pitLane) return room;
    const side = pitLane.isLeft ? "minus" : "plus";
    return { ...room, [side]: room[side].map((share, i, all) => (leavesFor(pitLane, i / all.length, curve.getLength()) ? 0 : share)) };
  }, [apronClearance, curve, halfWidth, samples, overrides, vergeLimit, pitLane]);

  // Asphalt beyond the white line, so the kerb has something to lie on.
  const apronGeometry = useMemo(() => {
    const geometry = buildTrackApronGeometry(
      curve,
      halfWidth,
      TRACK_SURFACE_RAISE - 0.02,
      samples,
      apronRoom,
      hiddenAt,
    );
    lay?.(geometry);
    if (pitVerge && geometry) sinkUnder(pitVerge, geometry, PIT_FLOOR.clearM);
    return geometry && (ground ? drapeUv(geometry, ground) : addTopDownUv(geometry, ASPHALT_TILE_M));
  }, [curve, halfWidth, samples, apronRoom, hiddenAt, ground, lay, pitVerge]);

  // Kerbs sit a couple of centimetres above the surface and are drawn after it.
  const kerbGeometry = useMemo(
    () => {
      const geometry = buildKerbGeometry(
        curve,
        halfWidth,
        TRACK_SURFACE_RAISE + 0.02,
        samples,
        {
          room: apronRoom,
          automatic: overrides?.kerbs !== "surveyed",
          ...(overrides?.kerbBlockM && { stripeMeters: overrides.kerbBlockM / 2, blockMeters: overrides.kerbBlockM }),
          override: kerbOverrides(overrides, curve.getLength()),
          paint: overrides?.kerbPaint,
        },
      );
      lay?.(geometry);
      if (pitCover && geometry) sinkUnder(pitCover, geometry, PIT_FLOOR.clearM);
      return geometry;
    },
    [curve, halfWidth, samples, apronRoom, overrides, lay, pitCover],
  );

  const edgeLineGeometry = useMemo(() => {
    const lapLengthM = curve.getLength();
    const geometry = buildTrackEdgeLineGeometry(
      curve,
      halfWidth,
      TRACK_SURFACE_RAISE + 0.02,
      // A thin bright line shows every corner of a coarse bend.
      samples * 3,
      undefined,
      (s, sign) => !!pitLane && sign === pitSide(pitLane) && opensToPitLane(pitLane, s, lapLengthM),
    );
    lay?.(geometry);
    if (pitCover && geometry) sinkUnder(pitCover, geometry, PIT_FLOOR.clearM);
    return geometry;
  }, [curve, halfWidth, samples, pitLane, lay, pitCover]);

  const gl = useThree((state) => state.gl);
  const surveyedBarriers = paved ? cityManifest?.barriers : undefined;
  const surfaces = useMemo(
    () => (raceView || surveyedBarriers ? surfaceTextures(gl.capabilities.getMaxAnisotropy()) : null),
    [raceView, surveyedBarriers, gl],
  );

  const walled = WALLED_CIRCUITS.has(feature.properties.id);
  const runOffs = RUN_OFFS[feature.properties.id];
  const barrierGeometry = useMemo(
    () => {
      // A plain pit lane lies where nobody cleared the walls away for it.
      if (surveyedBarriers) return buildSurveyedBarriers(!measuredPits && pitVerge ? partBarriers(surveyedBarriers, pitVerge) : surveyedBarriers);
      if (!walled || !raceView) return null;
      return buildBarrierGeometry(
        curve,
        halfWidth,
        TRACK_SURFACE_RAISE,
        samples,
        apronRoom,
        {
          hiddenAt: (s, sign) => !!pitLane && sign === pitSide(pitLane) && besidePitLane(pitLane, s, curve.getLength()),
          reach: vergeLimit,
          roofedAt: hiddenAt,
          runOffs,
        },
      );
    },
    [
      surveyedBarriers,
      measuredPits,
      pitVerge,
      walled,
      raceView,
      curve,
      halfWidth,
      samples,
      apronRoom,
      pitLane,
      vergeLimit,
      hiddenAt,
      runOffs,
    ],
  );

  const runOffPaint = useMemo(
    () => {
      const geometry = paved && runOffs ? buildRunOffPaint(curve, runOffs, TRACK_SURFACE_RAISE) : null;
      lay?.(geometry);
      if (pitVerge && geometry) sinkUnder(pitVerge, geometry, PIT_FLOOR.clearM);
      return geometry;
    },
    [paved, runOffs, curve, lay, pitVerge],
  );

  const banked = cityActive && paved && (!walled || !!ground);
  const bankGeometry = useMemo(() => {
    if (!banked) return null;
    const bank = buildBankGeometry(
      curve,
      halfWidth,
      TRACK_SURFACE_RAISE - 0.03,
      samples,
      apronRoom,
      vergeLimit,
      (s, sign) =>
        !!hiddenAt?.(s) || (!!pitLane && sign === pitSide(pitLane) && besidePitLane(pitLane, s, curve.getLength())),
      // A run-off has a floor of its own, and the bank would come out behind its wall, which stands on race day.
      (s, sign) => raceView && !!runOffs && besideRunOff(runOffs, s, sign, curve.getLength()),
    );
    // On the bank's mesh and under its paint.
    const geometry = runOffs
      ? mergeGeometries([
          bank,
          buildRunOffFloor(curve, halfWidth, TRACK_SURFACE_RAISE - 0.05, apronRoom, vergeLimit, runOffs),
        ])
      : bank;
    lay?.(geometry);
    // Where a lap crosses itself, one leg's bank would cover the other.
    if (lapTop && geometry) sinkUnder(lapTop, geometry, PIT_FLOOR.clearM);
    if (pitVerge && geometry) sinkUnder(pitVerge, geometry, PIT_FLOOR.clearM);
    return ground ? drapeUv(geometry, ground) : geometry;
  }, [banked, curve, halfWidth, samples, apronRoom, vergeLimit, hiddenAt, pitLane, ground, runOffs, raceView, lay, pitVerge, lapTop]);

  useEffect(() => {
    onStartFinishResolved?.(startFinishPlacement.s);
    onStartFinishPlacement?.(startFinishPlacement);
  }, [onStartFinishPlacement, onStartFinishResolved, startFinishPlacement]);

  // One source for the cars and for the camera that follows them.
  const gridSlots = useMemo(
    () =>
      raceView
        ? startGridSlots(
            curve,
            startFinishPlacement.s,
            halfWidth,
            directionSign,
            measuredPits?.grid,
          )
        : [],
    [raceView, curve, startFinishPlacement.s, halfWidth, directionSign, measuredPits],
  );

  // `raceEnabled` rather than the simulation object itself.
  const raceEnabled = !!raceSim;

  const pitRoute = useMemo(
    () =>
      raceView && pitLane
        ? buildPitRoute({
            pit: pitLane, curve, halfWidth, startS: startFinishPlacement.s,
            limitMs: pitLimitFor(feature.properties.id), raise: 0,
            lay: (geometry) => {
              lay?.(geometry);
              if (geometry) pitGeometry?.layRoute(geometry);
            },
          })
        : null,
    [raceView, pitLane, curve, halfWidth, startFinishPlacement.s, feature.properties.id, lay, pitGeometry],
  );

  // Hand the simulation the track it runs on.
  const raceSetup = useMemo(() => {
    if (!raceView || !raceEnabled || !raceField || gridSlots.length === 0) return null;
    const speedProfile = buildSpeedProfile(curve, samples);
    const racingLine = buildRacingLine(curve, samples, halfWidth);
    if (!speedProfile || !racingLine) return null;
    return {
      slots: gridSlots,
      field: raceField,
      speedProfile,
      racingLine,
      pits: pitRoute,
      tyreStress: tyreStress(feature.properties.id),
      halfWidthAtS: (s: number) => halfWidthAt(halfWidth, s),
      lapLengthMeters: curve.getLength(),
      seed: raceSeed ?? String(feature.properties.id ?? "circuit"),
      laps: Math.max(1, raceLaps),
    };
  }, [
    raceLaps,
    raceView,
    raceEnabled,
    gridSlots,
    curve,
    samples,
    halfWidth,
    feature,
    raceSeed,
    raceField,
    pitRoute,
  ]);

  const attachRace = raceSim?.attach;
  useEffect(() => {
    attachRace?.(raceSetup);
  }, [attachRace, raceSetup]);

  /** Where a car sits and which way it points, given how far round it is and how far off the centerline. */
  const poseAt = useCallback(
    (
      s: number,
      lateral: number,
      position: THREE.Vector3,
      quaternion: THREE.Quaternion,
      heading = 0,
    ) => {
      const wrapped = ((s % 1) + 1) % 1;
      const tangent = curve.getTangentAt(wrapped, poseTangent).multiplyScalar(directionSign);
      curve.getPointAt(wrapped, position).addScaledVector(poseAcross.crossVectors(tangent, UP).normalize(), lateral);
      quaternion.setFromAxisAngle(UP, Math.atan2(tangent.x, tangent.z) - heading);
      // All four wheels on the road: uphill, and across it where it is banked.
      poseUp.set(-tangent.x, 0, -tangent.z).multiplyScalar(tangent.y / (tangent.x ** 2 + tangent.z ** 2)).add(UP);
      if (camber) {
        // The camber knows right of the line, the car right of its way.
        const [left, right] = [lateral - HALF_CAR_M, lateral + HALF_CAR_M].map((m) => riseAt(camber, wrapped, m * directionSign));
        position.y += (left + right) / 2;
        poseUp.addScaledVector(poseAcross, (left - right) / (2 * HALF_CAR_M));
      }
      quaternion.premultiply(poseTilt.setFromUnitVectors(UP, poseUp.normalize()));
    },
    [curve, directionSign, camber],
  );

  /** Where a car of the race is drawn, on the lap or in the pits. */
  const placeCar = useCallback<PlaceCar>(
    (car, alpha, position, quaternion) => {
      if (!car.pit || !pitRoute) {
        const { s, lateral, heading } = interpolateCarPose(car, alpha);
        poseAt(s, lateral, position, quaternion, heading);
        return;
      }
      const { u, shift, heading } = interpolatePitPose(car.pit, alpha);
      const { points, ups, yaw } = pitRoute;
      const last = yaw.length - 1;
      const i = Math.min(last - 1, Math.max(0, Math.floor(u)));
      position.fromArray(points, i * 3).lerp(poseAcross.fromArray(points, (i + 1) * 3), u - i);
      const bearing = yaw[i] + turn(yaw[i], yaw[i + 1]) * Math.min(1, Math.max(0, u - i));
      const [x, z] = [Math.sin(bearing), Math.cos(bearing)];
      // From axle to axle.
      const [rear, front] = [Math.max(0, i - 2), Math.min(last, i + 2)];
      const ahead = (points[front * 3 + 1] - points[rear * 3 + 1]) / (front - rear);
      poseUp.fromArray(ups, i * 3);
      poseUp.set(poseUp.x / poseUp.y - x * ahead, 1, poseUp.z / poseUp.y - z * ahead);
      // Right of the way it points, and as high as the lane is there.
      position.x -= z * shift;
      position.z += x * shift;
      position.y += (poseUp.x * z - poseUp.z * x) * shift;
      quaternion.setFromAxisAngle(UP, bearing - heading);
      quaternion.premultiply(poseTilt.setFromUnitVectors(UP, poseUp.normalize()));
    },
    [poseAt, pitRoute],
  );

  /** The same for one waiting in its grid box. */
  const standCar = useCallback<StandCar>(
    (slot, position, quaternion) => poseAt(slot.s, slot.lateralOffset, position, quaternion),
    [poseAt],
  );

  const showSectors = viewMode === "sectors" && markers?.sectors?.length;

  useDisposed(trackGeometry);
  useDisposed(outlineGeometry);
  useDisposed(apronGeometry);
  useDisposed(kerbGeometry);
  useDisposed(edgeLineGeometry);
  useDisposed(runOffPaint);
  useDisposed(bankGeometry);

  /** Undefined unless the calibration tool is open. */
  const calibrateOnPointerDown = useMemo(() => {
    if (!calibrationEnabled) return undefined;
    return (event: { stopPropagation: () => void; point: THREE.Vector3 }) => {
      event.stopPropagation();
      onCalibrateStartFinish?.(findNearestCurveS(curve, event.point, samples));
    };
  }, [calibrationEnabled, curve, samples, onCalibrateStartFinish]);

  // A click, not a drag: orbiting the camera must not drop points on the road.
  const pickOnClick = useMemo(() => {
    if (!onTrackPick) return undefined;
    return (event: { stopPropagation: () => void; point: THREE.Vector3; delta: number }) => {
      if (event.delta > 4) return;
      event.stopPropagation();
      onTrackPick(findNearestCurveS(curve, event.point, samples), curve.getLength());
    };
  }, [onTrackPick, curve, samples]);

  // An edit in the panel changes the scene outside a frame; on demand, nothing would draw it.
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    invalidate();
  }, [overrides, editing, invalidate]);

  const isDark = resolvedTheme === "dark";
  // The paint runs up to the white line, over the strip that joins the road to the land.
  const vergeMaterial = useMemo(() => {
    if (!ground) return null;
    const color = new THREE.Color(BAKED_MESH_COLORS[resolvedTheme].model);
    if (!groundTextures) color.multiply(new THREE.Color(ground.base));
    const material = new THREE.MeshStandardMaterial({ roughness: 1, color });
    if (groundTextures) paintGround(material, ground, groundTextures);
    return material;
  }, [ground, groundTextures, resolvedTheme]);
  useDisposed(vergeMaterial);
  const colors = getSceneColors(isDark);
  return (
    <group>
      {!raceView && (
        <MapCamera circuitId={feature.properties.id} curve={curve} preset={cameraPreset} />
      )}

      {!hasEnvironment && (
        <StudioStage
          radius={radius}
          floorY={stageFloorY}
          hasEnvironment={hasEnvironment}
          resolvedTheme={resolvedTheme}
        />
      )}

      {raceView && !hasEnvironment && peakY < 0.5 && (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, TRACK_SURFACE_RAISE - 0.06, 0]}
          receiveShadow
        >
          <planeGeometry args={[radius * 6, radius * 6]} />
          <meshStandardMaterial color={PLAIN_GROUND_COLOR} roughness={1} />
        </mesh>
      )}

      {cityActive && (
        <>
          <CityLayer
            manifest={cityManifest!}
            resolvedTheme={resolvedTheme}
            isNight={isNight}
            onLoaded={onCityLoaded}
            onGroundLoaded={setGroundTextures}
            onPastRim={keepGroundPastRim}
            // A paved road buries the baked barrier, bar the odd stretch of its top coming through.
            hideBarrier={paved}
            roadFloor={cityFloor}
            terrainOnly={terrainOnly}
            lowDetail={lowDetail}
            shadows={!raceView ? "none" : lowDetail ? "takes" : "casts"}
          />
          {cityManifest!.ground?.lanes && groundPastRim && !terrainOnly && <TownTraffic groundAt={groundPastRim} url={cityFileUrl(feature.properties.id, cityManifest!.ground.lanes)} isLight={!!lowDetail} />}
          {traffic && !terrainOnly && <SeaTraffic traffic={traffic} isStill={!!lowDetail} />}
          <CameraGroundClamp version={citiesLoaded} isFollowing={raceView && !!cameraFollow} />
        </>
      )}

      {hasEnvironment && !cityActive && (
        <EnvironmentLayer
          bundle={environmentBundle!}
          trackCoordinates={coords}
          originLon={bounds.centerLon}
          originLat={bounds.centerLat}
          baseY={terrainSampler ? 0 : groundY}
          showTerrain={environmentTerrain}
          resolvedTheme={resolvedTheme}
          lowDetail={lowDetail}
          trackHalfWidthM={markerHalfWidth}
        />
      )}

      <group>
      {showSectors ? (
        <SectorBands
          curve={curve}
          markers={markers!}
          halfWidth={halfWidth}
          markerHalfWidth={markerHalfWidth}
          groundY={groundY}
          samples={samples}
          skirtBottom={trackSkirtBottom}
          lay={lay}
          lanes={lanes}
          isDark={isDark}
          onPointerDown={calibrateOnPointerDown}
        />
      ) : (
          <mesh
            geometry={trackGeometry}
            renderOrder={TRACK_RENDER_ORDER}
            onPointerDown={calibrateOnPointerDown}
            onClick={pickOnClick}
            receiveShadow={raceView}
          >
            {raceView ? (
              <RoadMaterial
                lit
                vertexColors
                // One asphalt with the run-off and the pit lane, which have no tile over them.
                color={
                  ground
                    ? asGround(ground.asphalt, resolvedTheme).multiplyScalar(1 / ASPHALT_TILE_TONE)
                    : ASPHALT_COLOR
                }
                map={surfaces?.asphalt}
              />
            ) : ground && paved && !widthColorAt ? (
              <RoadMaterial lit vertexColors color={asGround(ground.asphalt, resolvedTheme)} />
            ) : (
              <meshBasicMaterial
                key={widthColorAt ? "real-width-colors" : "solid-track"}
                vertexColors
                color={widthColorAt ? "#ffffff" : colors.trackColor}
                side={THREE.DoubleSide}
                depthTest
                depthWrite
                toneMapped={false}
              />
            )}
          </mesh>
      )}

      {/* Under the sector band the lines only showed through it in slivers. */}
      {!showSectors && (
        <mesh
          geometry={edgeLineGeometry}
          renderOrder={TRACK_OVERLAY_RENDER_ORDER}
          receiveShadow={raceView}
        >
          <RoadMaterial lit={raceView} color="#f2f4f7" />
        </mesh>
      )}

      {/* Paved verge and kerbs belong to the paved road. The plain map view is a
          schematic — there the ribbon is the circuit's shape, and a second
          strip traced around it in the sector colour reads as an outline
          somebody forgot to turn off. */}
      {paved && apronGeometry && (
        <mesh
          geometry={apronGeometry}
          renderOrder={TRACK_APRON_RENDER_ORDER}
          receiveShadow={raceView}
          onClick={pickOnClick}
          {...(vergeMaterial && { material: vergeMaterial })}
        >
          {!vergeMaterial && (
            <RoadMaterial lit={raceView} color={ASPHALT_COLOR} map={surfaces?.asphalt} />
          )}
        </mesh>
      )}

      {bankGeometry && (
        <mesh
          geometry={bankGeometry}
          renderOrder={TRACK_APRON_RENDER_ORDER}
          receiveShadow={raceView}
          {...(vergeMaterial && { material: vergeMaterial })}
        >
          {!vergeMaterial && <meshStandardMaterial color={BAKED_MESH_COLORS[resolvedTheme].terrain} roughness={1} />}
        </mesh>
      )}

      {runOffPaint && (
        <mesh geometry={runOffPaint} renderOrder={TRACK_OVERLAY_RENDER_ORDER} receiveShadow={raceView}>
          <RoadMaterial lit={raceView || !!ground} color={asGround(RUN_OFF_PAINT_COLOR, resolvedTheme)} vertexColors />
        </mesh>
      )}

      {pitGeometry && (
        <PitLaneMesh geometry={pitGeometry} isPlain={!measuredPits} theme={resolvedTheme} raceView={raceView} ground={ground} groundMaterial={vergeMaterial} />
      )}

      {paved && kerbGeometry && (
        <mesh
          geometry={kerbGeometry}
          renderOrder={TRACK_OVERLAY_RENDER_ORDER}
          receiveShadow={raceView}
        >
          <RoadMaterial lit={raceView} vertexColors />
        </mesh>
      )}

      {editing && overrides && (
        <TrackEditorMarkers
          curve={curve}
          halfWidth={halfWidth}
          raise={TRACK_OVERLAY_RAISE}
          points={overrides.points}
        />
      )}

      {barrierGeometry && (
        <BarrierMeshes
          geometry={barrierGeometry}
          textures={surfaces}
          theme={resolvedTheme}
          isSurveyed={!!surveyedBarriers}
        />
      )}

      {/* A schematic outline of the map. On asphalt with kerbs it reads as a
          stray white thread along the edge, so a paved road drops it. */}
      {!paved && (
        <lineSegments
          geometry={outlineGeometry}
          renderOrder={TRACK_OVERLAY_RENDER_ORDER}
        >
          <lineBasicMaterial
            color={colors.outlineColor}
            depthTest
            depthWrite={false}
          />
        </lineSegments>
      )}
      </group>

      {raceView && (
        <>
          <StartGridCars
            slots={gridSlots}
            surfaceRaise={TRACK_SURFACE_RAISE}
            entries={gridEntries}
            raceSim={raceSim ?? null}
            placeCar={placeCar}
            standCar={standCar}
          />
          <RaceCameraRig
            circuitId={String(feature.properties.id ?? "")}
            slots={gridSlots}
            focusIndex={focusIndex}
            raceSim={raceSim ?? null}
            placeCar={placeCar}
            follow={cameraFollow}
            onDetach={onCameraDetach}
          />
        </>
      )}

      <StartLine
        curve={curve}
        atS={startFinishPlacement.s}
        halfWidth={halfWidth}
        markerHalfWidth={markerHalfWidth}
        directionSign={directionSign}
        pitLane={measuredPits}
        isPaved={paved}
        isRace={raceView}
        lit={startLightsLit}
        lay={lay}
        lanes={lanes}
      />

      {paved &&
        HOARDINGS[feature.properties.id]?.map((hoarding) => (
          <RoadHoarding key={hoarding.atM} curve={curve} halfWidth={halfWidth} hoarding={hoarding} />
        ))}
    </group>
  );
}
