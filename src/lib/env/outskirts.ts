import * as THREE from "three";
import type { BeyondMap, GroundMap, Outskirts } from "@/lib/env/city-loader";
import { LAMPS_PARS, lightHouses, townLamps } from "@/lib/env/town-lamps";

/**
 * The town past the block. The satellite's picture is for the horizon: near the rim its ten
 * metres to a pixel are a smear, so there the ground is cut out of distances, as the block's is,
 * and every house is a box.
 */

/** The drawn ground gives way to the picture over this much, at its map's edge. */
const GIVE_WAY_M = 500;
/** The block's green gives way to the picture's over this much past its edge. */
const TO_PICTURE_M = 900;
/** A box goes this far into the hill, which falls away under its lower side. */
const FOOT_M = 9;
/** Numbers to a house in the file. */
const STRIDE = 7;

const PARS = /* glsl */ `#include <map_pars_fragment>
#ifdef HAS_LAMPS
uniform sampler2D farLamps;
#endif
uniform sampler2D nearMap;
uniform sampler2D nearRoads;
uniform vec2 nearFrom;
uniform vec2 nearSize;
uniform vec3 nearColors[3];
uniform vec2 blockFrom;
uniform vec2 blockSize;
uniform float edgeRange;
uniform float reach;
#ifdef HAS_PLOTS
uniform sampler2D plotsMap;
uniform sampler2D lampLight;
uniform vec3 plotColors[3];
uniform float walk;
#endif
${LAMPS_PARS}

float treeAt(vec2 cell) {
  return fract(sin(dot(mod(cell, 911.0), vec2(12.9898, 78.233))) * 43758.5453);
}
float canopy(vec2 x) {
  vec2 cell = floor(x);
  vec2 t = smoothstep(0.0, 1.0, fract(x));
  return mix(mix(treeAt(cell), treeAt(cell + vec2(1, 0)), t.x), mix(treeAt(cell + vec2(0, 1)), treeAt(cell + 1.0), t.x), t.y);
}`;

const PAINT = /* glsl */ `#include <map_fragment>
vec2 onGround = vMapUv * 2.0 * reach - nearFrom;
float seen = 0.5 * max(length(dFdx(onGround)), length(dFdy(onGround)));
// No wider than the distances go: on a slope seen edge on, the land would let the sea through.
float pixel = clamp(seen, 0.05, edgeRange);
vec2 nearUv = onGround / nearSize;
vec3 near = vec3(texture2D(nearMap, nearUv).rg, texture2D(nearRoads, nearUv).r);
near = (near * 2.0 - 1.0) * edgeRange;
float toStreet = near.b;
near = smoothstep(-pixel, pixel, near);
vec2 fromEdge = min(onGround, nearSize - onGround);
float drawn = smoothstep(0.0, ${GIVE_WAY_M.toFixed(1)}, min(fromEdge.x, fromEdge.y));
#ifndef HAS_FIELDS
// A wooded hillside has no edges to smear, so the picture keeps it: pines, scrub and cliffs.
// Its pixels are ten metres; crowns and boulders are ours, gone before they are too small to draw.
float rough = (canopy(onGround / 7.0) - 0.5) * (1.0 - smoothstep(2.0, 5.0, seen)) + (canopy(onGround / 29.0) - 0.5) * (1.0 - smoothstep(8.0, 20.0, seen));
diffuseColor.rgb *= 1.0 + 0.55 * rough * near.r;
#endif
#ifndef HAS_PLOTS
// At the block's edge the green is the block's own, or the picture starts on a line.
vec2 pastBlock = max(max(blockFrom - onGround, onGround - blockFrom - blockSize), 0.0);
#ifdef HAS_FIELDS
// The block's open ground is the picture's as well.
vec3 ground = mix(diffuseColor.rgb, nearColors[1] * diffuse, near.b);
#else
vec3 wooded = mix(nearColors[2] * diffuse, diffuseColor.rgb, smoothstep(0.0, ${TO_PICTURE_M.toFixed(1)}, length(pastBlock)));
vec3 ground = mix(mix(nearColors[0] * diffuse, wooded, near.r), nearColors[1] * diffuse, near.b);
#endif
#else
// As the block's own ground is, or the town would end at its rim.
vec3 plots = smoothstep(-pixel, pixel, (texture2D(plotsMap, nearUv).rgb * 2.0 - 1.0) * edgeRange);
vec3 ground = mix(nearColors[0], plotColors[0], plots.r);
ground = mix(ground, plotColors[1], plots.g);
ground = mix(ground, plotColors[1], smoothstep(-pixel, pixel, toStreet + walk));
ground = mix(ground, plotColors[2], plots.b);
ground = mix(ground, nearColors[1], near.b) * diffuse;
#endif
diffuseColor.rgb = mix(diffuseColor.rgb, ground, drawn);
diffuseColor.a = mix(diffuseColor.a, near.g, drawn);
#ifdef HAS_PLOTS
totalEmissiveRadiance += diffuseColor.rgb * drawn * lampsAt(lampLight, nearUv);
#else
totalEmissiveRadiance += diffuseColor.rgb * drawn * streetLight(onGround, toStreet, (textureLod(nearRoads, nearUv, 4.0).r * 2.0 - 1.0) * edgeRange, seen);
#endif
#ifdef HAS_LAMPS
// Past the drawn ground the picture has a map of its own lamps, coarser.
totalEmissiveRadiance += diffuseColor.rgb * (1.0 - drawn) * farLight(onGround, texture2D(farLamps, vMapUv).rg, textureLod(farLamps, vMapUv, 3.0).r);
#endif`;

/** Lays the drawn ground over the middle of the picture the material shows. */
export function paintOutskirts(
  material: THREE.MeshStandardMaterial,
  ground: GroundMap,
  { reachM, outskirts, hasFields }: BeyondMap,
  paint: THREE.Texture,
  roads: THREE.Texture,
  lamps: THREE.Texture | null,
  /** In a town: its plots, and the light of its lamps. */
  town: { plots: THREE.Texture; lampLight: THREE.Texture } | null,
) {
  const { minX, minZ, widthM, depthM, rangeM } = outskirts;
  const colors = [ground.base, ground.layers[1].colors[1], ground.layers[0].colors[2]].map((color) => new THREE.Color(color));
  material.defines = { ...material.defines, ...(hasFields && { HAS_FIELDS: "" }), ...(lamps && { HAS_LAMPS: "" }), ...(town && { HAS_PLOTS: "" }) };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.townLamps = townLamps;
    if (lamps) shader.uniforms.farLamps = { value: lamps };
    if (town) {
      shader.uniforms.plotsMap = { value: town.plots };
      shader.uniforms.lampLight = { value: town.lampLight };
      shader.uniforms.plotColors = { value: ground.layers[0].colors.map((color) => new THREE.Color(color)) };
      shader.uniforms.walk = { value: ground.walkM ?? 0 };
    }
    shader.uniforms.nearMap = { value: paint };
    shader.uniforms.nearRoads = { value: roads };
    shader.uniforms.nearFrom = { value: new THREE.Vector2(minX + reachM, reachM - minZ - depthM) };
    shader.uniforms.nearSize = { value: new THREE.Vector2(widthM, depthM) };
    shader.uniforms.nearColors = { value: colors };
    shader.uniforms.blockFrom = { value: new THREE.Vector2(ground.minX - minX, minZ + depthM - ground.minZ - ground.depthM) };
    shader.uniforms.blockSize = { value: new THREE.Vector2(ground.widthM, ground.depthM) };
    shader.uniforms.edgeRange = { value: rangeM };
    shader.uniforms.reach = { value: reachM };
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <map_pars_fragment>", PARS)
      .replace("#include <map_fragment>", PAINT);
  };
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
  // By its uv a wall is taken for one of the block's, with windows of its own.
  box.deleteAttribute("uv");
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
  lightHouses(meshes[0].material);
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
