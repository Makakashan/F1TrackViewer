import * as THREE from "three";
import type { GroundMap } from "@/lib/env/city-loader";

/**
 * Paint cut out of the distance maps, over bare land. The distance is compared with the size
 * of a screen pixel on the ground, so an edge is one pixel wide from the grandstand and from
 * the air alike.
 */

export interface GroundTextures {
  /** One to a layer of the ground map. */
  layers: THREE.Texture[];
  art?: THREE.Texture;
  detail?: THREE.Texture;
  /** The picture of the country round, where bare land is its fields. */
  fields?: THREE.Texture;
}

const PARS = /* glsl */ `#include <map_pars_fragment>
uniform sampler2D upperMap;
#ifdef HAS_ART
uniform sampler2D artMap;
uniform vec2 artFrom;
uniform vec2 artSize;
#endif
#ifdef DETAIL_PLACES
uniform sampler2D detailMap;
uniform vec2 detailFrom[DETAIL_PLACES];
uniform vec2 detailSize;
#endif
#ifdef HAS_FIELDS
uniform sampler2D fieldsMap;
uniform vec2 fieldsFrom;
uniform float fieldsSize;
#else
uniform vec3 baseColor;
#endif
uniform vec3 lowerColors[3];
uniform vec3 upperColors[3];
uniform vec2 groundSize;
uniform float edgeRange;`;

// The lower layer travels as the material's own map, which is what gives the shader its uv.
const PAINT = /* glsl */ `
vec2 onGround = vMapUv * groundSize;
float pixel = max(0.05, 0.5 * max(length(dFdx(onGround)), length(dFdy(onGround))));
vec3 lower = (texture2D(map, vMapUv).rgb * 2.0 - 1.0) * edgeRange;
vec3 upper = (texture2D(upperMap, vMapUv).rgb * 2.0 - 1.0) * edgeRange;
lower = smoothstep(-pixel, pixel, lower);
upper = smoothstep(-pixel, pixel, upper);
#ifdef HAS_ART
vec3 painted = texture2D(artMap, (onGround - artFrom) / artSize).rgb;
#endif
#if defined(HAS_ART) && !defined(IS_ART_CUT)
vec3 light = painted;
#else
vec3 light = lowerColors[1];
#endif
#ifndef HAS_ART
vec3 painted = upperColors[0];
#endif
#ifdef HAS_FIELDS
vec3 baseColor = texture2D(fieldsMap, (onGround + fieldsFrom) / fieldsSize).rgb;
#endif
vec3 ground = mix(baseColor, lowerColors[0], lower[0]);
ground = mix(ground, light, lower[1]);
ground = mix(ground, lowerColors[2], lower[2]);
ground = mix(ground, painted, upper[0]);
ground = mix(ground, upperColors[1], upper[1]);
ground = mix(ground, upperColors[2], upper[2]);
#ifdef DETAIL_PLACES
const vec2 STACK = vec2(1.0, 1.0 / float(DETAIL_PLACES));
vec2 detailX = dFdx(onGround) / detailSize * STACK;
vec2 detailY = dFdy(onGround) / detailSize * STACK;
for (int i = 0; i < DETAIL_PLACES; i++) {
  vec2 place = (onGround - detailFrom[i]) / detailSize;
  if (all(greaterThan(place, vec2(0.0))) && all(lessThan(place, vec2(1.0))))
    ground = textureGrad(detailMap, (place + vec2(0.0, i)) * STACK, detailX, detailY).rgb;
}
#endif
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
  const { art, beyond, detail } = map;
  const { layers, fields } = textures;
  for (const picture of [textures.art, textures.detail]) if (picture) picture.colorSpace = THREE.SRGBColorSpace;
  material.defines = { ...material.defines, ...(art && { HAS_ART: "" }), ...(art?.isCut && { IS_ART_CUT: "" }), ...(fields && { HAS_FIELDS: "" }), ...(detail && { DETAIL_PLACES: detail.places.length }) };
  material.map = layers[0];
  material.onBeforeCompile = (shader) => {
    shader.uniforms.upperMap = { value: layers[1] };
    if (art) {
      shader.uniforms.artMap = { value: textures.art };
      shader.uniforms.artFrom = {
        value: new THREE.Vector2(art.minX - map.minX, map.minZ + map.depthM - art.minZ - art.depthM),
      };
      shader.uniforms.artSize = { value: new THREE.Vector2(art.widthM, art.depthM) };
    }
    if (detail) {
      const { places, widthM, depthM } = detail;
      shader.uniforms.detailMap = { value: textures.detail };
      shader.uniforms.detailFrom = { value: places.map(({ minX, minZ }) => new THREE.Vector2(minX - map.minX, map.minZ + map.depthM - minZ - depthM)) };
      shader.uniforms.detailSize = { value: new THREE.Vector2(widthM, depthM) };
    }
    if (fields && beyond) {
      const { reachM } = beyond;
      shader.uniforms.fieldsMap = { value: fields };
      shader.uniforms.fieldsFrom = { value: new THREE.Vector2(map.minX + reachM, reachM - map.minZ - map.depthM) };
      shader.uniforms.fieldsSize = { value: 2 * reachM };
    } else {
      shader.uniforms.baseColor = { value: new THREE.Color(map.base) };
    }
    shader.uniforms.lowerColors = { value: lower };
    shader.uniforms.upperColors = { value: upper };
    shader.uniforms.groundSize = { value: new THREE.Vector2(map.widthM, map.depthM) };
    shader.uniforms.edgeRange = { value: map.rangeM };
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <map_pars_fragment>", PARS)
      .replace("#include <map_fragment>", PAINT);
  };
  material.needsUpdate = true;
}
