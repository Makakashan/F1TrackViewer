"use client";

import { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import RoadMaterial from "@/components/three/road-material";
import { useDisposed } from "@/hooks/use-disposed";
import { asGround } from "@/lib/env/diorama-palette";
import { PIT_ORDER } from "@/lib/race/f1-teams";
import { buildPitLaneGeometry, paintTeamBoards, type PitLane } from "@/lib/track/pit-lane";
import type { HalfWidth } from "@/lib/track/track-geometry";
import { TRACK_PROP_RENDER_ORDER, TRACK_RENDER_ORDER, TRACK_SURFACE_RAISE } from "@/lib/scene-config";

const PIT_TEAMS = PIT_ORDER.map(({ name, livery }) => ({ name, ...livery }));

/** The pit lane, its wall and garages, and the boards over the teams' doors. */
export default function PitLaneMesh({
  pitLane,
  curve,
  halfWidth,
  theme,
  newLook,
  hasGround,
}: {
  pitLane: PitLane;
  curve: THREE.CatmullRomCurve3;
  halfWidth: HalfWidth;
  theme: "light" | "dark";
  newLook: boolean;
  hasGround: boolean;
}) {
  const gl = useThree((state) => state.gl);
  const pitGeometry = useMemo(
    () => buildPitLaneGeometry(pitLane, curve, halfWidth, TRACK_SURFACE_RAISE, PIT_TEAMS),
    [pitLane, curve, halfWidth],
  );
  useDisposed(pitGeometry.surface);
  useDisposed(pitGeometry.solids);
  useDisposed(pitGeometry.boards);

  const teamBoards = useMemo(() => {
    const texture = paintTeamBoards(PIT_TEAMS);
    texture.anisotropy = gl.capabilities.getMaxAnisotropy();
    return texture;
  }, [gl]);
  useDisposed(teamBoards);

  return (
    <>
      <mesh
        geometry={pitGeometry.surface}
        renderOrder={TRACK_RENDER_ORDER}
        receiveShadow={newLook}
      >
        <RoadMaterial lit={newLook || hasGround} vertexColors color={asGround("#ffffff", theme)} />
      </mesh>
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
      <mesh geometry={pitGeometry.boards} renderOrder={TRACK_PROP_RENDER_ORDER}>
        <meshStandardMaterial map={teamBoards} color={asGround("#ffffff", theme)} roughness={0.7} />
      </mesh>
    </>
  );
}
