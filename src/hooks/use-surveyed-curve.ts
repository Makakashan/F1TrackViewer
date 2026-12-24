import { useCallback, useMemo } from "react";
import {
  buildTrackCurve,
  buildTrackCurveWithY,
  densifyCoords,
  stripClosingDuplicate,
  xzToLonLat,
  REAL_ELEVATION_SCALE,
  type computeBounds,
} from "@/lib/geo-utils";
import type { CityManifest } from "@/lib/env/city-loader";
import type { EnvironmentBundle } from "@/lib/env/environment-types";
import { buildTerrainSampler } from "@/lib/env/terrain-sampler";
import {
  TERRAIN_TRACK_MAX_SEGMENT_M,
  TERRAIN_TRACK_MIN_WALL_M,
  TERRAIN_TRACK_OFFSET,
  TERRAIN_TRACK_SMOOTH_RADIUS_M,
  TERRAIN_TRACK_WALL_DIG_M,
} from "@/lib/scene-config";
import { smoothTerrainTrackProfile } from "@/lib/track/elevation";

interface Ground {
  coords: [number, number][];
  bounds: ReturnType<typeof computeBounds>;
  /** Heights from the elevation service, for a circuit with no ground of its own. */
  elevations?: number[] | null;
  cityManifest?: CityManifest | null;
  environmentBundle?: EnvironmentBundle | null;
  showTerrain?: boolean;
}

/** The circuit's centreline at the height of whatever ground it lies on: a baked city, a diorama's terrain, or the plain stage. */
export function useSurveyedCurve({ coords, bounds, elevations, cityManifest, environmentBundle, showTerrain }: Ground) {
  const cityActive = !!cityManifest;
  const hasEnvironment = cityActive || !!environmentBundle;

  const terrainSampler = useMemo(() => {
    if (cityActive) return null; // the baked field already decided the ground
    if (!environmentBundle || !showTerrain || environmentBundle.terrain.gridSize < 2) {
      return null;
    }
    return buildTerrainSampler(environmentBundle.terrain, environmentBundle.manifest);
  }, [cityActive, environmentBundle, showTerrain]);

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

  const { curve, peakY, minY } = useMemo(() => {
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

  return { curve, peakY, minY, terrainSampler, trackSkirtBottom };
}
