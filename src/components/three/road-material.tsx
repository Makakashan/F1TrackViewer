"use client";

import * as THREE from "three";

/** Paint on the road: unlit on the plain map, or lit so that shadows land on it. */
export default function RoadMaterial({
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
