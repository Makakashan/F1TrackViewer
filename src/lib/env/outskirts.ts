import * as THREE from "three";
import type { BeyondMap, GroundMap, Outskirts } from "@/lib/env/city-loader";

/**
 * The town past the block. The satellite's picture is for the horizon: near the rim its ten
 * metres to a pixel are a smear, so there the ground is cut out of distances, as the block's is,
 * and every house is a box.
 */

/** The drawn ground gives way to the picture over this much, at its map's edge. */
const GIVE_WAY_M = 500;
/** A box goes this far into the hill, which falls away under its lower side. */
const FOOT_M = 9;
/** Numbers to a house in the file. */
const STRIDE = 7;

const PARS = /* glsl */ `#include <map_pars_fragment>
uniform sampler2D nearMap;
uniform sampler2D nearRoads;
uniform vec2 nearFrom;
uniform vec2 nearSize;
uniform vec3 nearColors[3];
uniform float edgeRange;
uniform float reach;`;

const PAINT = /* glsl */ `#include <map_fragment>
vec2 onGround = vMapUv * 2.0 * reach - nearFrom;
// No wider than the distances go: on a slope seen edge on, the land would let the sea through.
float pixel = clamp(0.5 * max(length(dFdx(onGround)), length(dFdy(onGround))), 0.05, edgeRange);
vec2 nearUv = onGround / nearSize;
vec3 near = vec3(texture2D(nearMap, nearUv).rg, texture2D(nearRoads, nearUv).r);
near = smoothstep(-pixel, pixel, (near * 2.0 - 1.0) * edgeRange);
vec2 fromEdge = min(onGround, nearSize - onGround);
float drawn = smoothstep(0.0, ${GIVE_WAY_M.toFixed(1)}, min(fromEdge.x, fromEdge.y));
vec3 ground = mix(mix(nearColors[0], nearColors[1], near.r), nearColors[2], near.b);
diffuseColor.rgb = mix(diffuseColor.rgb, ground * diffuse, drawn);
diffuseColor.a = mix(diffuseColor.a, near.g, drawn);`;

/** Lays the drawn ground over the middle of the picture the material shows. */
export function paintOutskirts(
  material: THREE.MeshStandardMaterial,
  ground: GroundMap,
  { reachM, outskirts }: BeyondMap,
  paint: THREE.Texture,
  roads: THREE.Texture,
) {
  const { minX, minZ, widthM, depthM, rangeM } = outskirts;
  const colors = [ground.base, ground.layers[0].colors[2], ground.layers[1].colors[1]].map((color) => new THREE.Color(color));
  material.onBeforeCompile = (shader) => {
    shader.uniforms.nearMap = { value: paint };
    shader.uniforms.nearRoads = { value: roads };
    shader.uniforms.nearFrom = { value: new THREE.Vector2(minX + reachM, reachM - minZ - depthM) };
    shader.uniforms.nearSize = { value: new THREE.Vector2(widthM, depthM) };
    shader.uniforms.nearColors = { value: colors };
    shader.uniforms.edgeRange = { value: rangeM };
    shader.uniforms.reach = { value: reachM };
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <map_pars_fragment>", PARS)
      .replace("#include <map_fragment>", PAINT);
  };
}

/** The sea pales over its shoals, inside the block and past it. */
export function paintShoals(material: THREE.MeshStandardMaterial, { minX, minZ, widthM, depthM }: Outskirts, paint: THREE.Texture, color: string) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.shoalMap = { value: paint };
    shader.uniforms.shoalFrom = { value: new THREE.Vector2(minX, minZ) };
    shader.uniforms.shoalSize = { value: new THREE.Vector2(widthM, depthM) };
    shader.uniforms.shoalColor = { value: new THREE.Color(color) };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vInScene;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvInScene = (modelMatrix * vec4(position, 1.0)).xz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vInScene;\nuniform sampler2D shoalMap;\nuniform vec2 shoalFrom;\nuniform vec2 shoalSize;\nuniform vec3 shoalColor;")
      .replace("#include <color_fragment>", `#include <color_fragment>
vec2 inMap = (vInScene - shoalFrom) / shoalSize;
vec2 toEdge = min(inMap, 1.0 - inMap) * shoalSize;
float shoal = texture2D(shoalMap, vec2(inMap.x, 1.0 - inMap.y)).b * smoothstep(0.0, ${GIVE_WAY_M.toFixed(1)}, min(toEdge.x, toEdge.y));
diffuseColor.rgb = mix(diffuseColor.rgb, shoalColor, shoal);`);
  };
  material.needsUpdate = true;
}

/** The houses, as two meshes: their walls, and their roofs in another colour. */
export function buildOutskirts(
  houses: Int16Array,
  { roofs, walls }: Outskirts,
  groundAt: (x: number, z: number) => number,
): THREE.InstancedMesh[] {
  const count = houses.length / STRIDE;
  // Standing on nought and a metre each way; the lid is the roof's, and nobody sees the floor.
  const box = new THREE.BoxGeometry().translate(0, 0.5, 0);
  const sides = box.clone();
  sides.setIndex([...box.getIndex()!.array].filter((_, i) => i < 12 || i >= 24));
  const lid = box.clone();
  lid.setIndex([...box.getIndex()!.array].slice(12, 18));
  box.dispose();

  const [roofColors, wallColors] = [roofs, walls].map((colors) => colors.map((color) => new THREE.Color(color)));
  const meshes = [sides, lid].map((geometry) => {
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ roughness: 0.95 }), count);
    // Named as the block's own houses are, for the theme's colour.
    mesh.name = "building";
    return mesh;
  });
  const place = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const [x, z, across, deep, tall, turn, colors] = houses.subarray(i * STRIDE, (i + 1) * STRIDE);
    const height = tall / 10 + FOOT_M;
    place.position.set(x / 2, groundAt(x / 2, z / 2) - FOOT_M, z / 2);
    // Turned from x towards z, which is the other way round for the scene's up.
    place.rotation.y = -turn / 10_000;
    place.scale.set(across / 10, height, deep / 10);
    place.updateMatrix();
    for (const mesh of meshes) mesh.setMatrixAt(i, place.matrix);
    meshes[0].setColorAt(i, wallColors[colors & 255]);
    meshes[1].setColorAt(i, roofColors[colors >> 8]);
  }
  for (const mesh of meshes) mesh.computeBoundingSphere();
  return meshes;
}
