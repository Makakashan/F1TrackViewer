import * as THREE from "three";
import type { GroundMap } from "@/lib/env/city-loader";
import { LAMPS_PARS, townLamps } from "@/lib/env/town-lamps";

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
  /** What the town's own lamps throw on it, where the map says where they stand. */
  lampLight?: THREE.Texture;
  /** The layers' finer tiles, where the map has them. */
  near: THREE.Texture[];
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
#ifdef HAS_LAMP_LIGHT
uniform sampler2D lampLight;
uniform vec2 lampFrom;
uniform vec2 lampSize;
#endif
#ifdef HAS_NEAR
uniform sampler2D nearIndex;
uniform sampler2D nearLower;
uniform sampler2D nearUpper;
uniform vec4 nearGrid;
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
uniform float edgeRange;${LAMPS_PARS}`;

// The lower layer travels as the material's own map, which is what gives the shader its uv.
const PAINT = /* glsl */ `
vec2 onGround = vMapUv * groundSize;
float pixel = max(0.05, 0.5 * max(length(dFdx(onGround)), length(dFdy(onGround))));
vec3 lower = (texture2D(map, vMapUv).rgb * 2.0 - 1.0) * edgeRange;
vec3 upper = (texture2D(upperMap, vMapUv).rgb * 2.0 - 1.0) * edgeRange;
#ifdef HAS_LAMP_LIGHT
vec3 lamplight = lampsAt(lampLight, (onGround + lampFrom) / lampSize);
#else
// Off the broad map: the near tiles know no more than two metres round an edge.
vec3 lamplight = streetLight(onGround, max(upper[1], upper[2]), (max(textureLod(upperMap, vMapUv, 5.0).g, textureLod(upperMap, vMapUv, 5.0).b) * 2.0 - 1.0) * edgeRange, pixel);
#endif
#ifdef HAS_NEAR
// From farther off the two grids agree to a pixel.
if (pixel < 0.6) {
  vec2 tiled = vec2(onGround.x, groundSize.y - onGround.y) / nearGrid.x;
  vec4 tile = texelFetch(nearIndex, ivec2(tiled), 0);
  if (tile.b > 0.5) {
    float at = floor(tile.r * 255.0 + 0.5) + 256.0 * floor(tile.g * 255.0 + 0.5);
    // Half a tile over: 168 / 28 comes to a hair under 6 on some cards.
    float row = floor((at + 0.5) / nearGrid.z);
    vec2 texel = vec2(at - row * nearGrid.z, row) * (nearGrid.y + 2.0) + 1.0 + fract(tiled) * nearGrid.y;
    vec2 near = texel / vec2(textureSize(nearLower, 0));
    near.y = 1.0 - near.y;
    lower = (textureLod(nearLower, near, 0.0).rgb * 2.0 - 1.0) * nearGrid.w;
    upper = (textureLod(nearUpper, near, 0.0).rgb * 2.0 - 1.0) * nearGrid.w;
  }
}
#endif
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
  if (all(greaterThan(place, vec2(0.0))) && all(lessThan(place, vec2(1.0)))) {
    vec4 mark = textureGrad(detailMap, (place + vec2(0.0, i)) * STACK, detailX, detailY);
    ground = ground * (1.0 - mark.a) + mark.rgb;
  }
}
#endif
diffuseColor.rgb *= ground;`;

// The circuit's own lamps drown a street's.
const LAMPLIGHT = /* glsl */ `#include <lights_fragment_end>
totalEmissiveRadiance += diffuseColor.rgb * lamplight * (1.0 - smoothstep(0.0, 0.12, reflectedLight.directDiffuse.g));`;

/** Which tile lies on each square of the map: its number in two bytes, and whether there is one. */
function indexTiles({ cells, cols, tileM }: NonNullable<GroundMap["near"]>, depthM: number): THREE.DataTexture {
  const rows = Math.ceil(depthM / tileM);
  const data = new Uint8Array(cols * rows * 4);
  cells.forEach((cell, tile) => data.set([tile & 255, tile >> 8, 255, 255], cell * 4));
  const index = new THREE.DataTexture(data, cols, rows);
  index.needsUpdate = true;
  return index;
}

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
  const { art, beyond, detail, near } = map;
  const { layers, fields } = textures;
  for (const picture of [textures.art, textures.detail]) if (picture) picture.colorSpace = THREE.SRGBColorSpace;
  if (textures.detail) textures.detail.premultiplyAlpha = true;
  material.defines = { ...material.defines, ...(art && { HAS_ART: "" }), ...(art?.isCut && { IS_ART_CUT: "" }), ...(fields && { HAS_FIELDS: "" }), ...(near && { HAS_NEAR: "" }), ...(textures.lampLight && beyond && { HAS_LAMP_LIGHT: "" }), ...(detail && { DETAIL_PLACES: detail.places.length }) };
  material.map = layers[0];
  const index = near && indexTiles(near, map.depthM);
  if (index) material.addEventListener("dispose", () => index.dispose());
  for (const picture of textures.near) {
    picture.generateMipmaps = false;
    picture.minFilter = THREE.LinearFilter;
  }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.upperMap = { value: layers[1] };
    shader.uniforms.townLamps = townLamps;
    if (textures.lampLight && beyond) {
      const { minX, minZ, widthM, depthM } = beyond.outskirts;
      shader.uniforms.lampLight = { value: textures.lampLight };
      shader.uniforms.lampFrom = { value: new THREE.Vector2(map.minX - minX, minZ + depthM - map.minZ - map.depthM) };
      shader.uniforms.lampSize = { value: new THREE.Vector2(widthM, depthM) };
    }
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
    if (near) {
      const { tileM, texelM, perRow, rangeM } = near;
      shader.uniforms.nearIndex = { value: index };
      [shader.uniforms.nearLower, shader.uniforms.nearUpper] = textures.near.map((value) => ({ value }));
      shader.uniforms.nearGrid = { value: new THREE.Vector4(tileM, tileM / texelM, perRow, rangeM) };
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
      .replace("#include <map_fragment>", PAINT)
      .replace("#include <lights_fragment_end>", LAMPLIGHT);
  };
  material.needsUpdate = true;
}
