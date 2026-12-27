"use client";

import * as THREE from "three";
import { useDisposed } from "@/hooks/use-disposed";
import { BAKED_MESH_COLORS } from "@/lib/env/diorama-palette";
import type { surfaceTextures } from "@/lib/track/surface-textures";
import type { BarrierGeometry } from "@/lib/track/track-barriers";
import { TRACK_PROP_RENDER_ORDER } from "@/lib/scene-config";

/** Walls, tyre stacks and debris fences along the road. */
export default function BarrierMeshes({
  geometry,
  textures,
  theme,
  isSurveyed,
  showWalls,
  showFences,
}: {
  geometry: BarrierGeometry;
  textures: ReturnType<typeof surfaceTextures> | null;
  theme: "light" | "dark";
  /** Built from a survey, and shaded like the baked city it stands in. */
  isSurveyed: boolean;
  showWalls: boolean;
  showFences: boolean;
}) {
  useDisposed(geometry.wall);
  useDisposed(geometry.frame);
  useDisposed(geometry.wire);
  useDisposed(geometry.tyres);

  return (
    <>
      {showWalls && (
        <mesh
          geometry={geometry.wall}
          renderOrder={TRACK_PROP_RENDER_ORDER}
          castShadow
          receiveShadow
        >
          {isSurveyed ? (
            <meshMatcapMaterial
              vertexColors
              matcap={textures?.daylight ?? null}
              color={BAKED_MESH_COLORS[theme].model}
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

      {geometry.tyres && showWalls && (
        <mesh geometry={geometry.tyres} renderOrder={TRACK_PROP_RENDER_ORDER} castShadow>
          <meshMatcapMaterial
            map={textures?.tyres ?? null}
            matcap={textures?.daylight ?? null}
            color={BAKED_MESH_COLORS[theme].model}
          />
        </mesh>
      )}

      {showFences && (
        <>
          {/* No shadow of its own: posts thinner than the map's texel smear into streaks on the grass. */}
          <mesh geometry={geometry.frame} renderOrder={TRACK_PROP_RENDER_ORDER}>
            <meshStandardMaterial
              color="#3a3e44"
              roughness={0.6}
              metalness={0.3}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh geometry={geometry.wire} renderOrder={TRACK_PROP_RENDER_ORDER}>
            <meshStandardMaterial
              map={textures?.fence ?? null}
              transparent
              depthWrite={false}
              // The mesh hangs in the plane of its posts: they win it.
              polygonOffset
              polygonOffsetFactor={1}
              polygonOffsetUnits={4}
              roughness={0.6}
              side={THREE.DoubleSide}
            />
          </mesh>
        </>
      )}
    </>
  );
}
