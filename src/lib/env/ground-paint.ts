import * as THREE from "three";
import type { GroundMap } from "@/lib/env/city-loader";

/**
 * Paint cut out of the distance maps, over bare land. The distance is compared with the size
 * of a screen pixel on the ground, so an edge is one pixel wide from the grandstand and from
 * the air alike.
 */

/** One to a layer of the ground map. */
export type GroundTextures = THREE.Texture[];

const PARS = /* glsl */ `#include <map_pars_fragment>
uniform sampler2D upperMap;
uniform vec3 baseColor;
uniform vec3 lowerColors[3];
uniform vec3 upperColors[3];
uniform vec2 groundSize;
uniform float edgeRange;
uniform float edgeFade;`;

// The lower layer travels as the material's own map, which is what gives the shader its uv.
const PAINT = /* glsl */ `
vec2 onGround = vMapUv * groundSize;
float pixel = max(0.05, 0.5 * max(length(dFdx(onGround)), length(dFdy(onGround))));
vec2 rim = min(onGround, groundSize - onGround);
float shown = smoothstep(0.0, edgeFade, min(rim.x, rim.y));
vec3 lower = (texture2D(map, vMapUv).rgb * 2.0 - 1.0) * edgeRange;
vec3 upper = (texture2D(upperMap, vMapUv).rgb * 2.0 - 1.0) * edgeRange;
lower = smoothstep(-pixel, pixel, lower) * shown;
upper = smoothstep(-pixel, pixel, upper) * shown;
vec3 ground = baseColor;
for (int i = 0; i < 3; i++) ground = mix(ground, lowerColors[i], lower[i]);
for (int i = 0; i < 3; i++) ground = mix(ground, upperColors[i], upper[i]);
diffuseColor.rgb *= ground;`;

/** Lays a mesh under the paint, straight down. */
export function drapeUv(geometry: THREE.BufferGeometry, map: GroundMap, toScene = new THREE.Matrix4()) {
  const position = geometry.getAttribute("position");
  const uv = new Float32Array(position.count * 2);
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i).applyMatrix4(toScene);
    uv[i * 2] = (point.x - map.minX) / map.widthM;
    uv[i * 2 + 1] = 1 - (point.z - map.minZ) / map.depthM;
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geometry;
}

export function paintGround(material: THREE.MeshStandardMaterial, map: GroundMap, textures: GroundTextures) {
  const [lower, upper] = map.layers.map((layer) => layer.colors.map((color) => new THREE.Color(color)));
  material.map = textures[0];
  material.onBeforeCompile = (shader) => {
    shader.uniforms.upperMap = { value: textures[1] };
    shader.uniforms.baseColor = { value: new THREE.Color(map.base) };
    shader.uniforms.lowerColors = { value: lower };
    shader.uniforms.upperColors = { value: upper };
    shader.uniforms.groundSize = { value: new THREE.Vector2(map.widthM, map.depthM) };
    shader.uniforms.edgeRange = { value: map.rangeM };
    shader.uniforms.edgeFade = { value: map.fadeM };
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <map_pars_fragment>", PARS)
      .replace("#include <map_fragment>", PAINT);
  };
  material.needsUpdate = true;
}
