import * as THREE from "three";
import type { GroundMap } from "@/lib/env/city-loader";

/**
 * Paint cut out of the distance maps, over bare land. The distance is compared with the size
 * of a screen pixel on the ground, so an edge is one pixel wide from the grandstand and from
 * the air alike.
 */

export interface GroundTextures {
  lawns: THREE.Texture;
  paving: THREE.Texture;
}

const PARS = /* glsl */ `#include <map_pars_fragment>
uniform sampler2D pavingMap;
uniform vec3 baseColor;
uniform vec3 lawnColor;
uniform vec3 pavingColors[3];
uniform vec2 groundSize;
uniform float edgeRange;
uniform float edgeFade;`;

// The lawns travel as the material's own map, which is what gives the shader its uv.
const PAINT = /* glsl */ `
vec2 onGround = vMapUv * groundSize;
float pixel = max(0.05, 0.5 * max(length(dFdx(onGround)), length(dFdy(onGround))));
vec2 rim = min(onGround, groundSize - onGround);
float shown = smoothstep(0.0, edgeFade, min(rim.x, rim.y));
float lawn = (texture2D(map, vMapUv).r * 2.0 - 1.0) * edgeRange;
vec3 paving = (texture2D(pavingMap, vMapUv).rgb * 2.0 - 1.0) * edgeRange;
vec3 ground = mix(baseColor, lawnColor, smoothstep(-pixel, pixel, lawn) * shown);
vec3 cover = smoothstep(-pixel, pixel, paving) * shown;
for (int i = 0; i < 3; i++) ground = mix(ground, pavingColors[i], cover[i]);
diffuseColor.rgb *= ground;`;

export function paintGround(material: THREE.MeshStandardMaterial, map: GroundMap, textures: GroundTextures) {
  material.map = textures.lawns;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.pavingMap = { value: textures.paving };
    shader.uniforms.baseColor = { value: new THREE.Color(map.base) };
    shader.uniforms.lawnColor = { value: new THREE.Color(map.lawns.color) };
    shader.uniforms.pavingColors = { value: map.paving.colors.map((color) => new THREE.Color(color)) };
    shader.uniforms.groundSize = { value: new THREE.Vector2(map.widthM, map.depthM) };
    shader.uniforms.edgeRange = { value: map.rangeM };
    shader.uniforms.edgeFade = { value: map.fadeM };
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <map_pars_fragment>", PARS)
      .replace("#include <map_fragment>", PAINT);
  };
  material.needsUpdate = true;
}
