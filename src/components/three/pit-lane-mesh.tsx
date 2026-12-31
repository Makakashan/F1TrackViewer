"use client";

import { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import RoadMaterial from "@/components/three/road-material";
import { useDisposed } from "@/hooks/use-disposed";
import { asGround } from "@/lib/env/diorama-palette";
import type { GroundMap } from "@/lib/env/city-loader";
import { drapeUv } from "@/lib/env/ground-paint";
import { PIT_ORDER } from "@/lib/race/f1-teams";
import { buildPitLaneGeometry, paintTeamBoards, type PitLane } from "@/lib/track/pit-lane";
import type { CamberLay } from "@/lib/track/track-camber";
import type { HalfWidth } from "@/lib/track/track-geometry";
import { TRACK_APRON_RENDER_ORDER, TRACK_PROP_RENDER_ORDER, TRACK_RENDER_ORDER, TRACK_SURFACE_RAISE } from "@/lib/scene-config";

const PIT_TEAMS = PIT_ORDER.map(({ name, livery }) => ({ name, ...livery }));

/** The pit lane, its wall and garages, and the boards over the teams' doors. */
export default function PitLaneMesh({
  pitLane,
  isPlain,
  curve,
  halfWidth,
  theme,
  raceView,
  ground,
  groundMaterial,
  lay,
}: {
  pitLane: PitLane;
  /** Not measured: only the strip itself is drawn, and nobody's garages. */
  isPlain: boolean;
  curve: THREE.CatmullRomCurve3;
  halfWidth: HalfWidth;
  theme: "light" | "dark";
  raceView: boolean;
  ground: GroundMap | undefined;
  groundMaterial: THREE.Material | null;
  lay: CamberLay | null;
}) {
  const gl = useThree((state) => state.gl);
  const pitGeometry = useMemo(
    () => {
      const built = buildPitLaneGeometry(pitLane, curve, halfWidth, TRACK_SURFACE_RAISE, PIT_TEAMS);
      if (lay) Object.values(built).forEach(lay);
      return { ...built, banks: built.banks && ground ? drapeUv(built.banks, ground) : null };
    },
    [pitLane, curve, halfWidth, ground, lay],
  );
  useDisposed(pitGeometry.surface);
  useDisposed(pitGeometry.solids);
  useDisposed(pitGeometry.boards);
  useDisposed(pitGeometry.banks);

  const teamBoards = useMemo(() => {
    const texture = paintTeamBoards(PIT_TEAMS);
    texture.anisotropy = gl.capabilities.getMaxAnisotropy();
    return texture;
  }, [gl]);
  useDisposed(teamBoards);

  return (
    <>
      {!isPlain && pitGeometry.banks && groundMaterial && (
        <mesh geometry={pitGeometry.banks} material={groundMaterial} renderOrder={TRACK_APRON_RENDER_ORDER} receiveShadow={raceView} />
      )}
      <mesh
        geometry={pitGeometry.surface}
        renderOrder={TRACK_RENDER_ORDER}
        receiveShadow={raceView}
      >
        <RoadMaterial lit={raceView || !!ground} vertexColors color={asGround("#ffffff", theme)} />
      </mesh>
      {!isPlain && (
        <mesh
          geometry={pitGeometry.solids}
          renderOrder={TRACK_PROP_RENDER_ORDER}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            vertexColors
            color={asGround("#ffffff", theme)}
            roughness={0.8}
            metalness={0.05}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
      {!isPlain && (
        <mesh geometry={pitGeometry.boards} renderOrder={TRACK_PROP_RENDER_ORDER}>
          <meshStandardMaterial map={teamBoards} color={asGround("#ffffff", theme)} roughness={0.7} />
        </mesh>
      )}
    </>
  );
}
