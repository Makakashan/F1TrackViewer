"use client";

import { useMemo, useEffect, useCallback, useRef, useState } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  buildTrackCurveWithY,
  buildTrackCurve,
  computeBounds,
  densifyCoords,
  lonLatToXZ,
  sceneRadiusFromBounds,
  stripClosingDuplicate,
  xzToLonLat,
  REAL_ELEVATION_SCALE,
} from "@/lib/geo-utils";
import { smoothTerrainTrackProfile } from "@/lib/track/elevation";
import {
  addTopDownUv,
  buildExtrudedTrack,
  buildTrackOutline,
  buildSectorMesh,
  buildSectorSplitLineGeometry,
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
import { PIT_ORDER } from "@/lib/race/f1-teams";
import { buildStartGridGeometry, startGridSlots } from "@/lib/race/start-grid";
import StartGridCars from "@/components/three/start-grid-cars";
import RaceCameraRig from "@/components/three/race-camera-rig";
import RoadHoarding from "@/components/three/road-hoarding";
import type { GridEntry } from "@/lib/race/f1-teams";
import {
  bannerPlace,
  buildStartFinishGantryGeometry,
  buildStartFinishGeometry,
  buildStartLineGeometry,
  findNearestCurveS,
  resolveStartFinishPlacement,
  type StartFinishPlacement,
} from "@/lib/track/start-finish";
import { buildStartLightsGeometry, lightColumns } from "@/lib/race/start-lights";
import { paintBanner } from "@/lib/track/gantry-parts";
import { buildSpeedProfile } from "@/lib/race/speed-profile";
import { buildRacingLine } from "@/lib/track/racing-line";
import { buildRubberGeometry } from "@/lib/track/track-rubber";
import { buildSurveyedBarriers } from "@/lib/track/surveyed-barriers";
import { besideRunOff, buildBarrierGeometry, buildRunOffFloor, buildRunOffPaint } from "@/lib/track/track-barriers";
import { besidePitLane, buildPitLaneGeometry, leavesFor, opensToPitLane, paintTeamBoards } from "@/lib/track/pit-lane";
import { PIT_LANES } from "@/data/pit-lanes";
import { TRAFFIC } from "@/data/traffic";
import { HOARDINGS } from "@/data/hoardings";
import { RUN_OFFS } from "@/data/run-offs";
import { WALLED_CIRCUITS } from "@/data/walled-circuits";
import { BAKED_MESH_COLORS } from "@/lib/env/diorama-palette";
import { limitHalfWidth, sampleReachLimit, withVergeRoom } from "@/lib/track/track-reach-limit";
import { ASPHALT_TILE_M, ASPHALT_TILE_TONE, surfaceTextures } from "@/lib/track/surface-textures";
import { useLookLab } from "@/lib/look-lab";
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
  MARKER_COLORS,
  type TrackMarkers,
  type TrackViewMode,
} from "@/lib/track/track-markers";
import type { EnvironmentBundle } from "@/lib/env/environment-types";
import { buildTerrainSampler } from "@/lib/env/terrain-sampler";
import EnvironmentLayer from "@/components/three/environment-layer";
import { drapeUv, paintGround, type GroundTextures } from "@/lib/env/ground-paint";
import CityLayer from "@/components/three/city-layer";
import CameraGroundClamp from "@/components/three/camera-ground-clamp";
import SeaTraffic from "@/components/three/sea-traffic";
import type { CityManifest } from "@/lib/env/city-loader";
import StudioStage from "@/components/three/studio-stage";
import type { CameraPreset } from "@/components/track/track-viewer";
import {
  TRACK_APRON_RENDER_ORDER,
  TRACK_SURFACE_RAISE,
  TRACK_PAINT_RAISE,
  TRACK_OVERLAY_RAISE,
  TRACK_RENDER_ORDER,
  TRACK_OVERLAY_RENDER_ORDER,
  TRACK_PROP_RENDER_ORDER,
  TERRAIN_TRACK_OFFSET,
  TERRAIN_TRACK_MAX_SEGMENT_M,
  TERRAIN_TRACK_SMOOTH_RADIUS_M,
  TERRAIN_TRACK_WALL_DIG_M,
  TERRAIN_TRACK_MIN_WALL_M,
  disposeGeometry,
  getSceneColors,
} from "@/lib/scene-config";

/** The map view's markings lie on the sector band, not under it, or they showed through it in shards. */
const MAP_PAINT_RAISE = TRACK_OVERLAY_RAISE + 0.02;
const RUN_OFF_PAINT_COLOR = "#e9e6df";
/** Asphalt in race view. Warm-neutral rather than pure grey, which reads blue. */
const ASPHALT_COLOR = "#3a3a3d";

/** An unlit start lamp — a dark lens against the black panel, not a hole in it. */
const LAMP_OFF_COLOR = "#4a1c20";
/** Lit: brighter than any red in the scene, so it reads as a light source. */
const LAMP_ON_COLOR = "#ff2318";

/** Lit asphalt under the look spike's sun; the texture carries the variation. */
const PIT_TEAMS = PIT_ORDER.map(({ name, livery }) => ({ name, ...livery }));

const LOOK_ASPHALT_COLOR = "#5c5c60";
/** Pale paving round a track with no city, so the spike is judged against ground rather than a void. */
const LOOK_GROUND_COLOR = "#cbc5ba";

const UP = new THREE.Vector3(0, 1, 0);
/** Placing twenty cars sixty times a second is not worth forty vectors a frame. */
const poseTangent = new THREE.Vector3();
const poseAcross = new THREE.Vector3();

/** Paint on the road: unlit as it always was, or lit so the look spike's shadows land on it. */
/** What a vertex colour has to be for `color` to come out of a material painted `material`. */
function perUnit(color: string, material: string): THREE.Color {
  const [wanted, given] = [new THREE.Color(color), new THREE.Color(material)];
  return new THREE.Color(wanted.r / given.r, wanted.g / given.g, wanted.b / given.b);
}

function RoadMaterial({
  lit,
  color,
  vertexColors,
  map,
}: {
  lit: boolean;
  color?: THREE.ColorRepresentation;
  vertexColors?: boolean;
  map?: THREE.Texture | null;
}) {
  return lit ? (
    <meshStandardMaterial
      key={map ? "lit-mapped" : "lit"}
      color={color}
      vertexColors={vertexColors}
      map={map ?? null}
      roughness={0.9}
      metalness={0}
      side={THREE.DoubleSide}
      // The ribbon's baked normals point down under its winding; the surface's own slope faces the camera.
      flatShading
    />
  ) : (
    <meshBasicMaterial
      key="unlit"
      color={color}
      vertexColors={vertexColors}
      side={THREE.DoubleSide}
      depthTest
      depthWrite
      toneMapped={false}
    />
  );
}

export interface TrackMeshProps {
  geojson: CircuitGeoJSON;
  trackWidth: number;
  elevations?: number[] | null;
  resolvedTheme: "light" | "dark";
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
  // Each belt that lands is more ground for the camera clamp to read.
  const [beltsLoaded, setBeltsLoaded] = useState(0);
  const ground = cityManifest?.ground;
  const [groundTextures, setGroundTextures] = useState<GroundTextures | null>(null);
  const onBeltLoaded = useCallback(() => setBeltsLoaded((count) => count + 1), []);
  const hasEnvironment = cityActive || !!environmentBundle;

  // Race view is the "what it actually looks like" mode.
  const raceView = viewMode === "realistic";
  // On painted ground the map view is a model of the circuit too, so its road is a road.
  const paved = raceView || (viewMode === "normal" && !!cityManifest?.ground);
  // Corrections are made to the road; the schematic ribbon keeps the width it was asked for.
  const overrides = paved ? givenOverrides : null;

  // The scene-look spike, switched from the look lab.
  const lookEnabled = useLookLab((s) => s.enabled);
  const lookAsphalt = useLookLab((s) => s.asphalt);
  const lookRubber = useLookLab((s) => s.rubber);
  const lookBarriers = useLookLab((s) => s.barriers);
  const lookFences = useLookLab((s) => s.fences);
  const lookGround = useLookLab((s) => s.ground);
  const newLook = raceView && lookEnabled;

  const realWidthActive = (raceView || !!realWidthEnabled) && !!widthProfile;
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

  const terrainSampler = useMemo(() => {
    if (cityActive) return null; // the baked field already decided the ground
    if (!environmentBundle || !environmentTerrain || environmentBundle.terrain.gridSize < 2) {
      return null;
    }
    return buildTerrainSampler(environmentBundle.terrain, environmentBundle.manifest);
  }, [cityActive, environmentBundle, environmentTerrain]);

  const trackTerrainHeightNear = useCallback(
    (lon: number, lat: number): number => terrainSampler?.heightAt(lon, lat) ?? 0,
    [terrainSampler],
  );

  /** Closes the ribbon's side wall in the ground rather than at a fixed depth. */
  const trackSkirtBottom = useMemo(() => {
    if (!terrainSampler) return undefined;
    const { centerLon, centerLat } = bounds;
    return (x: number, z: number, topY: number) => {
      const [lon, lat] = xzToLonLat(x, z, centerLon, centerLat);
      const ground = terrainSampler.heightAt(lon, lat) - TERRAIN_TRACK_WALL_DIG_M;
      return Math.min(ground, topY - TERRAIN_TRACK_MIN_WALL_M);
    };
  }, [terrainSampler, bounds]);

  const { curve: surveyed, peakY, minY } = useMemo(() => {
    // The bake burned the track into the ground it shipped, so its own profile
    // is the only Y that lands on it. No offset: the field is the road surface.
    if (cityManifest?.track?.elevations?.length) {
      const cityY = cityManifest.track.elevations;
      let min = Infinity;
      let max = -Infinity;
      const c = buildTrackCurveWithY(coords, bounds, (_lon, _lat, i) => {
        const y = cityY[i] ?? cityY[cityY.length - 1] ?? 0;
        if (y < min) min = y;
        if (y > max) max = y;
        return y;
      });
      return {
        curve: c,
        peakY: Math.max(Math.abs(min), Math.abs(max)),
        minY: Number.isFinite(min) ? min : 0,
      };
    }

    if (terrainSampler) {
      let min = Infinity;
      let max = -Infinity;
      const denseCoords = densifyCoords(coords, TERRAIN_TRACK_MAX_SEGMENT_M);
      // Smooth the raw per-vertex terrain heights before they become curve Y.
      const profileCoords = stripClosingDuplicate(denseCoords);
      const rawY = profileCoords.map(([lon, lat]) =>
        trackTerrainHeightNear(lon, lat),
      );
      const smoothedY = smoothTerrainTrackProfile(
        rawY,
        profileCoords,
        TERRAIN_TRACK_SMOOTH_RADIUS_M,
      );
      const c = buildTrackCurveWithY(denseCoords, bounds, (_lon, _lat, i) => {
        const y = smoothedY[i] + TERRAIN_TRACK_OFFSET;
        if (y < min) min = y;
        if (y > max) max = y;
        return y;
      });
      return {
        curve: c,
        peakY: Math.max(Math.abs(min), Math.abs(max)),
        minY: Number.isFinite(min) ? min : 0,
      };
    }

    const renderedElevations = hasEnvironment
      ? undefined
      : (elevations ?? undefined);
    const c = buildTrackCurve(coords, bounds, renderedElevations, REAL_ELEVATION_SCALE);
    let peak = 0;
    let minCurveY = 0;
    if (renderedElevations && renderedElevations.length) {
      let min = Infinity,
        max = -Infinity,
        sum = 0;
      for (const e of renderedElevations) {
        if (e < min) min = e;
        if (e > max) max = e;
        sum += e;
      }
      const mean = sum / renderedElevations.length;
      peak = Math.max(Math.abs(min - mean), Math.abs(max - mean));
      minCurveY = min - mean;
    }
    return { curve: c, peakY: peak, minY: minCurveY };
  }, [
    bounds,
    cityManifest,
    coords,
    elevations,
    hasEnvironment,
    trackTerrainHeightNear,
    terrainSampler,
  ]);

  // The editor's smoothing works on the line every edge is built from.
  const curve = useMemo(
    () => withCentrelineOverrides(surveyed, overrides),
    [surveyed, overrides],
  );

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
    if (raceView || !realWidthActive || !widthProfile) return undefined;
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
  }, [raceView, realWidthActive, widthProfile]);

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
    );
    return addTopDownUv(geometry, ASPHALT_TILE_M);
  }, [curve, halfWidth, groundY, samples, trackSkirtBottom, widthColorAt, ground]);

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
  const pitLane = paved ? PIT_LANES[feature.properties.id] : undefined;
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
    return pitLane
      ? { ...room, plus: room.plus.map((share, i) => (leavesFor(pitLane, i / room.plus.length, curve.getLength()) ? 0 : share)) }
      : room;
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
    return geometry && (ground ? drapeUv(geometry, ground) : addTopDownUv(geometry, ASPHALT_TILE_M));
  }, [curve, halfWidth, samples, apronRoom, hiddenAt, ground]);

  // Kerbs sit a couple of centimetres above the surface and are drawn after it.
  const kerbGeometry = useMemo(
    () =>
      buildKerbGeometry(
        curve,
        halfWidth,
        TRACK_SURFACE_RAISE + 0.02,
        samples,
        {
          room: apronRoom,
          automatic: overrides?.kerbs !== "surveyed",
          ...(overrides?.kerbBlockM && { stripeMeters: overrides.kerbBlockM / 2, blockMeters: overrides.kerbBlockM }),
          override: kerbOverrides(overrides, curve.getLength()),
        },
      ),
    [curve, halfWidth, samples, apronRoom, overrides],
  );

  const pitGeometry = useMemo(
    () => (pitLane ? buildPitLaneGeometry(pitLane, curve, halfWidth, TRACK_SURFACE_RAISE, PIT_TEAMS) : null),
    [pitLane, curve, halfWidth],
  );
  useEffect(() => {
    return () => {
      pitGeometry?.surface.dispose();
      pitGeometry?.solids.dispose();
      pitGeometry?.boards.dispose();
    };
  }, [pitGeometry]);
  const gl = useThree((state) => state.gl);
  const teamBoards = useMemo(() => {
    if (!pitLane) return null;
    const texture = paintTeamBoards(PIT_TEAMS);
    texture.anisotropy = gl.capabilities.getMaxAnisotropy();
    return texture;
  }, [pitLane, gl]);
  useEffect(() => () => teamBoards?.dispose(), [teamBoards]);

  const edgeLineGeometry = useMemo(() => {
    const lapLengthM = curve.getLength();
    return buildTrackEdgeLineGeometry(
      curve,
      halfWidth,
      TRACK_SURFACE_RAISE + 0.02,
      // A thin bright line shows every corner of a coarse bend.
      samples * 3,
      undefined,
      (s, sign) => sign > 0 && !!pitLane && opensToPitLane(pitLane, s, lapLengthM),
    );
  }, [curve, halfWidth, samples, pitLane]);

  // What the look spike adds along the track; nothing is built while it is off.
  const surveyedBarriers = paved ? cityManifest?.barriers : undefined;
  const lookTextures = useMemo(
    () => (newLook || surveyedBarriers ? surfaceTextures(gl.capabilities.getMaxAnisotropy()) : null),
    [newLook, surveyedBarriers, gl],
  );

  const walled = WALLED_CIRCUITS.has(feature.properties.id);
  const runOffs = RUN_OFFS[feature.properties.id];
  const barrierGeometry = useMemo(
    () => {
      if (surveyedBarriers) return buildSurveyedBarriers(surveyedBarriers);
      if (!walled || !newLook || !(lookBarriers || lookFences)) return null;
      return buildBarrierGeometry(
        curve,
        halfWidth,
        TRACK_SURFACE_RAISE,
        samples,
        apronRoom,
        {
          hiddenAt: (s, sign) => sign > 0 && !!pitLane && besidePitLane(pitLane, s, curve.getLength()),
          reach: vergeLimit,
          roofedAt: hiddenAt,
          runOffs,
        },
      );
    },
    [
      surveyedBarriers,
      walled,
      newLook,
      lookBarriers,
      lookFences,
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
    () => (paved && runOffs ? buildRunOffPaint(curve, runOffs, TRACK_SURFACE_RAISE) : null),
    [paved, runOffs, curve],
  );
  useEffect(() => () => runOffPaint?.dispose(), [runOffPaint]);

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
        !!hiddenAt?.(s) || (sign > 0 && !!pitLane && besidePitLane(pitLane, s, curve.getLength())),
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
    return ground ? drapeUv(geometry, ground) : geometry;
  }, [banked, curve, halfWidth, samples, apronRoom, vergeLimit, hiddenAt, pitLane, ground, runOffs, raceView]);
  useEffect(() => () => bankGeometry?.dispose(), [bankGeometry]);

  const rubberGeometry = useMemo(() => {
    if (!newLook || !lookRubber) return null;
    const line = buildRacingLine(curve, samples, halfWidth);
    if (!line) return null;
    return buildRubberGeometry(
      curve,
      samples,
      line,
      TRACK_SURFACE_RAISE + 0.03,
      markers?.directionSign ?? 1,
    );
  }, [newLook, lookRubber, curve, samples, halfWidth, markers?.directionSign]);

  useEffect(() => {
    return () => {
      barrierGeometry?.wall.dispose();
      barrierGeometry?.frame.dispose();
      barrierGeometry?.wire.dispose();
      barrierGeometry?.tyres?.dispose();
    };
  }, [barrierGeometry]);

  useEffect(() => {
    return () => rubberGeometry?.dispose();
  }, [rubberGeometry]);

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

  useEffect(() => {
    onStartFinishResolved?.(startFinishPlacement.s);
    onStartFinishPlacement?.(startFinishPlacement);
  }, [onStartFinishPlacement, onStartFinishResolved, startFinishPlacement]);

  // A paved road gets the line the way it exists on the circuit; the map gets a symbol.
  const startFinishGeometry = useMemo(
    () =>
      paved
        ? buildStartLineGeometry(
            curve,
            startFinishPlacement.s,
            halfWidth,
            raceView ? TRACK_PAINT_RAISE : MAP_PAINT_RAISE,
          )
        : buildStartFinishGeometry(
            curve,
            startFinishPlacement.s,
            markerHalfWidth,
            MAP_PAINT_RAISE,
          ),
    [paved, raceView, curve, startFinishPlacement.s, halfWidth, markerHalfWidth],
  );

  const startGridGeometry = useMemo(
    () =>
      buildStartGridGeometry(
        curve,
        startFinishPlacement.s,
        halfWidth,
        raceView ? TRACK_PAINT_RAISE : MAP_PAINT_RAISE,
        markers?.directionSign ?? 1,
        pitLane?.grid,
      ),
    [raceView, curve, startFinishPlacement.s, halfWidth, markers?.directionSign, pitLane],
  );

  // One source for the cars and for the camera that follows them.
  const gridSlots = useMemo(
    () =>
      raceView
        ? startGridSlots(
            curve,
            startFinishPlacement.s,
            halfWidth,
            markers?.directionSign ?? 1,
            pitLane?.grid,
          )
        : [],
    [raceView, curve, startFinishPlacement.s, halfWidth, markers?.directionSign, pitLane],
  );

  // `raceEnabled` rather than the simulation object itself.
  const raceEnabled = !!raceSim;

  // Hand the simulation the track it runs on.
  const raceSetup = useMemo(() => {
    if (!raceView || !raceEnabled || gridSlots.length === 0) return null;
    const speedProfile = buildSpeedProfile(curve, samples);
    const racingLine = buildRacingLine(curve, samples, halfWidth);
    if (!speedProfile || !racingLine) return null;
    return {
      slots: gridSlots,
      speedProfile,
      racingLine,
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
      const tangent = curve.getTangentAt(wrapped, poseTangent).multiplyScalar(markers?.directionSign ?? 1);
      curve.getPointAt(wrapped, position).addScaledVector(poseAcross.crossVectors(tangent, UP).normalize(), lateral);
      quaternion.setFromAxisAngle(UP, Math.atan2(tangent.x, tangent.z) - heading);
    },
    [curve, markers?.directionSign],
  );

  // Most circuits hang the lights over the line itself, as far as we know.
  const gantryS = pitLane ? pitLane.gantry.atM / curve.getLength() : startFinishPlacement.s;

  const startLights = useMemo(
    () =>
      // The map's flag is a symbol; a gantry that is really there has its lights on it.
      raceView || (paved && pitLane)
        ? buildStartLightsGeometry(
            curve,
            gantryS,
            halfWidth,
            TRACK_OVERLAY_RAISE,
            markers?.directionSign ?? 1,
            pitLane?.gantry,
          )
        : null,
    [raceView, paved, curve, gantryS, halfWidth, markers?.directionSign, pitLane],
  );

  const gantryBanner = useMemo(() => {
    const place = pitLane && bannerPlace(pitLane.gantry);
    return place && pitLane.gantry.banner ? paintBanner(pitLane.gantry.banner, place) : null;
  }, [pitLane]);
  useEffect(() => () => gantryBanner?.dispose(), [gantryBanner]);

  const startFinishGantryGeometry = useMemo(
    () =>
      buildStartFinishGantryGeometry(
        curve,
        gantryS,
        // The real structure takes the width the asphalt actually has under it.
        paved ? halfWidth : markerHalfWidth,
        TRACK_OVERLAY_RAISE,
        paved ? "plain" : "checkered",
        pitLane?.gantry,
      ),
    [curve, gantryS, halfWidth, markerHalfWidth, paved, pitLane],
  );

  const showSectors = viewMode === "sectors" && markers?.sectors?.length;

  const sectorGeometries = useMemo(() => {
    if (!showSectors || !markers) return [];
    return markers.sectors.map((sector) =>
      buildSectorMesh(
        curve,
        sector,
        markers,
        halfWidth,
        TRACK_SURFACE_RAISE,
        groundY,
        samples,
        trackSkirtBottom,
      ),
    );
  }, [showSectors, curve, markers, halfWidth, groundY, samples, trackSkirtBottom]);

  const splitLineGeometries = useMemo(() => {
    if (!showSectors || !markers) return [];
    return markers.sectors
      .slice(0, -1)
      .map((sector) =>
        buildSectorSplitLineGeometry(
          curve,
          sector.toDistance,
          markers,
          markerHalfWidth,
          0.5,
        ),
      );
  }, [showSectors, curve, markers, markerHalfWidth]);

  useEffect(() => {
    return () => {
      trackGeometry.dispose();
      outlineGeometry.dispose();
      // Built beside the kerb and rebuilt on the same inputs, but never freed with it.
      apronGeometry?.dispose();
      kerbGeometry?.dispose();
      edgeLineGeometry.dispose();
      startFinishGeometry.dispose();
      startGridGeometry?.dispose();
      startLights?.panel.dispose();
      startLights?.lamps.dispose();
      disposeGeometry(startFinishGantryGeometry.posts);
      disposeGeometry(startFinishGantryGeometry.beam);
    };
  }, [
    trackGeometry,
    outlineGeometry,
    apronGeometry,
    kerbGeometry,
    edgeLineGeometry,
    startFinishGeometry,
    startGridGeometry,
    startLights,
    startFinishGantryGeometry,
  ]);

  useEffect(() => {
    return () => {
      sectorGeometries.forEach((g) => g.dispose());
      splitLineGeometries.forEach((g) => g.dispose());
    };
  }, [sectorGeometries, splitLineGeometries]);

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

  useEffect(() => {
    if (startLights) lightColumns(startLights, startLightsLit);
    invalidate();
  }, [startLights, startLightsLit, invalidate]);

  const isDark = resolvedTheme === "dark";
  // On painted ground the road and the strip beside it go on into the paint,
  // so they are lit as the ground is and take the same dimming.
  const asGround = (color: string) =>
    new THREE.Color(color).multiply(new THREE.Color(BAKED_MESH_COLORS[resolvedTheme].model));
  // The paint runs up to the white line, over the strip that joins the road to the land.
  const vergeMaterial = useMemo(() => {
    if (!ground) return null;
    const color = new THREE.Color(BAKED_MESH_COLORS[resolvedTheme].model);
    if (!groundTextures) color.multiply(new THREE.Color(ground.base));
    const material = new THREE.MeshStandardMaterial({ roughness: 1, color });
    if (groundTextures) paintGround(material, ground, groundTextures);
    return material;
  }, [ground, groundTextures, resolvedTheme]);
  useEffect(() => () => vergeMaterial?.dispose(), [vergeMaterial]);
  const colors = getSceneColors(isDark);
  const { camera, controls } = useThree();

  const cameraFraming = useCallback(
    (currentPeakY: number) => {
      const envMultiplier = hasEnvironment ? 2.6 : 2.4;
      return {
        baseDistance: radius * envMultiplier,
        yOffset: Math.max(radius * 0.3, currentPeakY * 1.2),
      };
    },
    [radius, hasEnvironment],
  );

  // Deliberately excludes `peakY` from the deps.
  const peakYRef = useRef(peakY);
  useEffect(() => {
    peakYRef.current = peakY;
  });
  useEffect(() => {
    // Race view frames the grid, not the circuit — RaceCameraRig owns the camera there.
    if (raceView) return;
    const currentPeakY = peakYRef.current;
    const verticalFudge = 1 + Math.min(1, currentPeakY / Math.max(radius, 1));
    const { baseDistance, yOffset } = cameraFraming(currentPeakY);
    const distance = baseDistance * verticalFudge;
    camera.position.set(distance, distance * 0.6 + yOffset, distance);
    camera.lookAt(0, 0, 0);
    if (controls && "target" in controls) {
      (controls as any).target.set(0, 0, 0);
      (controls as any).update?.();
    }
  }, [raceView, camera, controls, radius, cameraFraming]);

  // Excludes `peakY` from the deps for the same reason as above.
  useEffect(() => {
    if (!cameraPreset) return;
    const { baseDistance: distance, yOffset } = cameraFraming(peakYRef.current);

    switch (cameraPreset) {
      case "top":
        camera.position.set(0, distance * 2, 0);
        break;
      case "iso":
        camera.position.set(distance, distance * 0.6 + yOffset, distance);
        break;
      case "side":
        camera.position.set(distance * 1.5, yOffset * 0.5, 0);
        break;
      case "reset":
        camera.position.set(distance, distance * 0.6 + yOffset, distance);
        break;
    }
    camera.lookAt(0, 0, 0);
    if (controls && "target" in controls) {
      (controls as any).target.set(0, 0, 0);
      (controls as any).update?.();
    }
  }, [cameraPreset, camera, controls, cameraFraming]);

  return (
    <group>
      {!hasEnvironment && (
        <StudioStage
          radius={radius}
          floorY={stageFloorY}
          hasEnvironment={hasEnvironment}
          resolvedTheme={resolvedTheme}
        />
      )}

      {newLook && lookGround && !hasEnvironment && peakY < 0.5 && (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, TRACK_SURFACE_RAISE - 0.06, 0]}
          receiveShadow
        >
          <planeGeometry args={[radius * 6, radius * 6]} />
          <meshStandardMaterial color={LOOK_GROUND_COLOR} roughness={1} />
        </mesh>
      )}

      {cityActive && (
        <>
          <CityLayer
            manifest={cityManifest!}
            resolvedTheme={resolvedTheme}
            onBeltLoaded={onBeltLoaded}
            onGroundLoaded={setGroundTextures}
            // A paved road buries the baked barrier, bar the odd stretch of its top coming through.
            hideBarrier={raceView ? !walled || (newLook && lookBarriers) : paved}
            terrainOnly={terrainOnly}
          />
          {traffic && !terrainOnly && <SeaTraffic traffic={traffic} isStill={!!lowDetail} />}
          <CameraGroundClamp version={beltsLoaded} isFollowing={raceView && !!cameraFollow} />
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
        <>
          {markers!.sectors.map((sector, i) => (
            <mesh
              key={`sector-${sector.id}`}
              geometry={sectorGeometries[i]}
              renderOrder={TRACK_RENDER_ORDER}
              onPointerDown={calibrateOnPointerDown}
            >
              <meshStandardMaterial
                vertexColors
                color={sector.color}
                emissive={sector.color}
                emissiveIntensity={colors.sectorEmissiveIntensity}
                roughness={0.5}
                metalness={0.05}
                side={THREE.DoubleSide}
                depthTest
                depthWrite
              />
            </mesh>
          ))}

          {splitLineGeometries.map((geo, i) => (
            <mesh
              key={`split-${i}`}
              geometry={geo}
              renderOrder={TRACK_OVERLAY_RENDER_ORDER}
            >
              <meshBasicMaterial
                color={colors.splitLineColor}
                side={THREE.DoubleSide}
                depthTest
                depthWrite
              />
            </mesh>
          ))}
        </>
      ) : (
        <>
          <mesh
            geometry={trackGeometry}
            renderOrder={TRACK_RENDER_ORDER}
            onPointerDown={calibrateOnPointerDown}
            onClick={pickOnClick}
            receiveShadow={newLook}
          >
            {newLook ? (
              <RoadMaterial
                lit
                vertexColors
                // One asphalt with the run-off and the pit lane, which have no tile over them.
                color={
                  ground
                    ? asGround(ground.asphalt).multiplyScalar(lookAsphalt ? 1 / ASPHALT_TILE_TONE : 1)
                    : LOOK_ASPHALT_COLOR
                }
                map={lookAsphalt ? lookTextures?.asphalt : null}
              />
            ) : ground && paved && !widthColorAt ? (
              <RoadMaterial lit vertexColors color={asGround(ground.asphalt)} />
            ) : (
              <meshBasicMaterial
                key={widthColorAt ? "real-width-colors" : "solid-track"}
                vertexColors
                color={
                  widthColorAt
                    ? "#ffffff"
                    : paved
                      ? ASPHALT_COLOR
                      : colors.trackColor
                }
                side={THREE.DoubleSide}
                depthTest
                depthWrite
                toneMapped={false}
              />
            )}
          </mesh>
        </>
      )}

      {/* Under the sector band the lines only showed through it in slivers. */}
      {!showSectors && (
        <mesh
          geometry={edgeLineGeometry}
          renderOrder={TRACK_OVERLAY_RENDER_ORDER}
          receiveShadow={newLook}
        >
          <RoadMaterial lit={newLook} color="#f2f4f7" />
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
          receiveShadow={newLook}
          onClick={pickOnClick}
          {...(vergeMaterial && { material: vergeMaterial })}
        >
          {!vergeMaterial && (
            <RoadMaterial
              lit={newLook}
              color={newLook ? LOOK_ASPHALT_COLOR : ASPHALT_COLOR}
              map={newLook && lookAsphalt ? lookTextures?.asphalt : null}
            />
          )}
        </mesh>
      )}

      {bankGeometry && (
        <mesh
          geometry={bankGeometry}
          renderOrder={TRACK_APRON_RENDER_ORDER}
          receiveShadow={newLook}
          {...(vergeMaterial && { material: vergeMaterial })}
        >
          {!vergeMaterial && <meshStandardMaterial color={BAKED_MESH_COLORS[resolvedTheme].terrain} roughness={1} />}
        </mesh>
      )}

      {runOffPaint && (
        <mesh geometry={runOffPaint} renderOrder={TRACK_OVERLAY_RENDER_ORDER} receiveShadow={newLook}>
          <RoadMaterial lit={newLook || !!ground} color={asGround(RUN_OFF_PAINT_COLOR)} vertexColors />
        </mesh>
      )}

      {pitGeometry && (
        <>
          <mesh
            geometry={pitGeometry.surface}
            renderOrder={TRACK_RENDER_ORDER}
            receiveShadow={newLook}
          >
            <RoadMaterial lit={newLook || !!ground} vertexColors color={asGround("#ffffff")} />
          </mesh>
          <mesh
            geometry={pitGeometry.solids}
            renderOrder={TRACK_PROP_RENDER_ORDER}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial
              vertexColors
              color={asGround("#ffffff")}
              roughness={0.8}
              metalness={0.05}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh geometry={pitGeometry.boards} renderOrder={TRACK_PROP_RENDER_ORDER}>
            <meshStandardMaterial map={teamBoards} color={asGround("#ffffff")} roughness={0.7} />
          </mesh>
        </>
      )}

      {paved && kerbGeometry && (
        <mesh
          geometry={kerbGeometry}
          renderOrder={TRACK_OVERLAY_RENDER_ORDER}
          receiveShadow={newLook}
        >
          <RoadMaterial lit={newLook} vertexColors />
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

      {rubberGeometry && (
        <mesh geometry={rubberGeometry} renderOrder={TRACK_RENDER_ORDER}>
          <meshBasicMaterial
            vertexColors
            transparent
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-2}
            toneMapped={false}
          />
        </mesh>
      )}

      {barrierGeometry && lookBarriers && (
        <mesh
          geometry={barrierGeometry.wall}
          renderOrder={TRACK_PROP_RENDER_ORDER}
          castShadow
          receiveShadow
        >
          {surveyedBarriers ? (
            <meshMatcapMaterial
              vertexColors
              matcap={lookTextures?.daylight ?? null}
              color={BAKED_MESH_COLORS[resolvedTheme].model}
              side={THREE.DoubleSide}
            />
          ) : (
            <meshStandardMaterial
              vertexColors
              roughness={0.7}
              metalness={0.05}
              side={THREE.DoubleSide}
            />
          )}
        </mesh>
      )}

      {barrierGeometry?.tyres && lookBarriers && (
        <mesh geometry={barrierGeometry.tyres} renderOrder={TRACK_PROP_RENDER_ORDER} castShadow>
          <meshMatcapMaterial
            map={lookTextures?.tyres ?? null}
            matcap={lookTextures?.daylight ?? null}
            color={BAKED_MESH_COLORS[resolvedTheme].model}
          />
        </mesh>
      )}

      {barrierGeometry && lookFences && (
        <>
          <mesh
            geometry={barrierGeometry.frame}
            renderOrder={TRACK_PROP_RENDER_ORDER}
            castShadow
          >
            <meshStandardMaterial
              color="#3a3e44"
              roughness={0.6}
              metalness={0.3}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh geometry={barrierGeometry.wire} renderOrder={TRACK_PROP_RENDER_ORDER}>
            <meshStandardMaterial
              map={lookTextures?.fence ?? null}
              transparent
              depthWrite={false}
              roughness={0.6}
              side={THREE.DoubleSide}
            />
          </mesh>
        </>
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

      <mesh geometry={startFinishGeometry} renderOrder={TRACK_OVERLAY_RENDER_ORDER}>
        <meshBasicMaterial
          key={paved ? "start-line" : "start-finish-checkered"}
          vertexColors={!paved}
          color={paved ? "#f2f4f7" : "#ffffff"}
          side={THREE.DoubleSide}
          depthTest
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {startGridGeometry && (
        <mesh
          geometry={startGridGeometry}
          renderOrder={TRACK_OVERLAY_RENDER_ORDER}
        >
          <meshBasicMaterial
            vertexColors
            side={THREE.DoubleSide}
            depthTest
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      )}

      {raceView && (
        <>
          <StartGridCars
            slots={gridSlots}
            surfaceRaise={TRACK_SURFACE_RAISE}
            entries={gridEntries}
            raceSim={raceSim ?? null}
            poseAt={poseAt}
          />
          <RaceCameraRig
            circuitId={String(feature.properties.id ?? "")}
            slots={gridSlots}
            focusIndex={focusIndex}
            raceSim={raceSim ?? null}
            poseAt={poseAt}
            follow={cameraFollow}
            onDetach={onCameraDetach}
          />
        </>
      )}

      {startLights && (
        <>
          <mesh geometry={startLights.panel} renderOrder={TRACK_PROP_RENDER_ORDER}>
            <meshStandardMaterial
              color="#0a0a0c"
              roughness={0.55}
              metalness={0.15}
            />
          </mesh>
          <mesh geometry={startLights.lamps} renderOrder={TRACK_PROP_RENDER_ORDER}>
            {[LAMP_ON_COLOR, LAMP_OFF_COLOR].map((color, index) => (
              <meshBasicMaterial
                key={color}
                attach={`material-${index}`}
                color={color}
                side={THREE.DoubleSide}
                toneMapped={false}
              />
            ))}
          </mesh>
        </>
      )}

      <mesh
        geometry={startFinishGantryGeometry.posts}
        renderOrder={TRACK_PROP_RENDER_ORDER}
        castShadow
      >
        <meshStandardMaterial
          color={pitLane?.gantry.color ?? "#050507"}
          emissive="#000000"
          emissiveIntensity={0}
          roughness={0.48}
          metalness={0.2}
        />
      </mesh>
      <mesh
        geometry={startFinishGantryGeometry.beam}
        renderOrder={TRACK_PROP_RENDER_ORDER}
        castShadow
      >
        <meshStandardMaterial
          key={gantryBanner ? "banner" : "beam"}
          map={gantryBanner}
          vertexColors={!gantryBanner}
          roughness={0.42}
          metalness={0.12}
        />
      </mesh>

      {paved &&
        HOARDINGS[feature.properties.id]?.map((hoarding) => (
          <RoadHoarding key={hoarding.atM} curve={curve} halfWidth={halfWidth} hoarding={hoarding} />
        ))}
    </group>
  );
}
