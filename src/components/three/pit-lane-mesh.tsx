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
import { paintTeamBoards, type PitLaneGeometry } from "@/lib/track/pit-lane";
import { TRACK_APRON_RENDER_ORDER, TRACK_PROP_RENDER_ORDER, TRACK_RENDER_ORDER } from "@/lib/scene-config";

/** From the pit entry on. */
export const PIT_TEAMS = PIT_ORDER.map(({ name, livery }) => ({ name, ...livery }));

/** The pit lane, its wall and garages, and the boards over the teams' doors. */
export default function PitLaneMesh({
  geometry: pitGeometry,
  isPlain,
  theme,
  raceView,
  ground,
  groundMaterial,
}: {
  geometry: PitLaneGeometry;
  /** Not measured: only the strip itself is drawn, and nobody's garages. */
  isPlain: boolean;
  theme: "light" | "dark";
  raceView: boolean;
  ground: GroundMap | undefined;
  groundMaterial: THREE.Material | null;
}) {
  const gl = useThree((state) => state.gl);
  const banks = useMemo(() => pitGeometry.banks && ground && drapeUv(pitGeometry.banks, ground), [pitGeometry, ground]);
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
      {!isPlain && banks && groundMaterial && (
        <mesh geometry={banks} material={groundMaterial} renderOrder={TRACK_APRON_RENDER_ORDER} receiveShadow={raceView} />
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
