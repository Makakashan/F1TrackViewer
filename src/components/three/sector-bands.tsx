"use client";

import { useEffect, useMemo } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import {
  buildSectorMesh,
  buildSectorSplitLineGeometry,
  type HalfWidth,
  type TrackBottomYAt,
} from "@/lib/track/track-geometry";
import type { CamberLay } from "@/lib/track/track-camber";
import type { TrackMarkers } from "@/lib/track/track-markers";
import {
  TRACK_OVERLAY_RENDER_ORDER,
  TRACK_RENDER_ORDER,
  TRACK_SURFACE_RAISE,
  getSceneColors,
} from "@/lib/scene-config";

/** The lap as its timing sectors: a band each in its colour, and a line where one hands over to the next. */
export default function SectorBands({
  curve,
  markers,
  halfWidth,
  markerHalfWidth,
  groundY,
  samples,
  skirtBottom,
  isDark,
  onPointerDown,
  lay,
  lanes,
}: {
  curve: THREE.CatmullRomCurve3;
  markers: TrackMarkers;
  halfWidth: HalfWidth;
  markerHalfWidth: number;
  groundY: number;
  samples: number;
  skirtBottom?: TrackBottomYAt;
  isDark: boolean;
  onPointerDown?: (event: ThreeEvent<PointerEvent>) => void;
  lay: CamberLay | null;
  lanes: number;
}) {
  const colors = getSceneColors(isDark);

  const sectorGeometries = useMemo(() => {
    return markers.sectors.map((sector) => {
      const geometry = buildSectorMesh(
        curve,
        sector,
        markers,
        halfWidth,
        TRACK_SURFACE_RAISE,
        groundY,
        samples,
        skirtBottom,
        lanes,
      );
      lay?.(geometry);
      return geometry;
    });
  }, [curve, markers, halfWidth, groundY, samples, skirtBottom, lay, lanes]);

  const splitLineGeometries = useMemo(() => {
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
  }, [curve, markers, markerHalfWidth]);

  useEffect(() => () => sectorGeometries.forEach((geometry) => geometry.dispose()), [sectorGeometries]);
  useEffect(() => () => splitLineGeometries.forEach((geometry) => geometry.dispose()), [splitLineGeometries]);

  return (
    <>
      {markers.sectors.map((sector, i) => (
        <mesh
          key={`sector-${sector.id}`}
          geometry={sectorGeometries[i]}
          renderOrder={TRACK_RENDER_ORDER}
          onPointerDown={onPointerDown}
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
  );
}
