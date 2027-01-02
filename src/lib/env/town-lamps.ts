import * as THREE from "three";

/**
 * A town after dark, painted by the shaders of its ground and houses, so a street of lamps costs no
 * draw: the ground already knows how far each point is from a street.
 */

/** How brightly streets and windows are lit: nought by day, and after dark `TOWN_AT_NIGHT`. */
export const townLamps = { value: 0 };
/** Well under full, or the town outshines the lap. */
export const TOWN_AT_NIGHT = 0.5;

export const LAMPS_PARS = /* glsl */ `
uniform float townLamps;
float lampChance(vec2 cell) {
  return fract(sin(dot(mod(cell, 911.0), vec2(12.9898, 78.233))) * 43758.5453);
}
float lampDrift(vec2 x) {
  vec2 cell = floor(x);
  vec2 t = smoothstep(0.0, 1.0, fract(x));
  return mix(mix(lampChance(cell), lampChance(cell + vec2(1, 0)), t.x), mix(lampChance(cell + vec2(0, 1)), lampChance(cell + 1.0), t.x), t.y);
}
/** The same off a picture of where each lamp stands, where the town has one: amber streets and white car parks. */
vec3 lampsAt(sampler2D lamps, vec2 at) {
  vec3 lit = texture2D(lamps, at).rgb;
  return townLamps * 2.3 * (vec3(1.0, 0.72, 0.42) * lit.r + vec3(0.80, 0.86, 1.0) * lit.g);
}
/**
 * What falls on the ground from a town's lamps. 'insideM' is how far in from a street's edge the point is, and
 * 'aboutM' the same blurred over a block: the glow between the houses. Metres.
 */
vec3 streetLight(vec2 at, float insideM, float aboutM, float pixelM) {
  if (townLamps == 0.0) return vec3(0.0);
  // The main roads are amber, and the quarters go from that to white.
  float quarter = lampDrift(at / 260.0);
  vec3 tint = mix(vec3(1.0, 0.71, 0.43), vec3(1.0, 0.89, 0.75), smoothstep(0.35, 0.75, quarter) * (1.0 - smoothstep(3.0, 7.0, insideM)));
  // Dying off fast past the kerb, or pale sand outshines the road itself.
  float beside = smoothstep(-6.0, 3.5, insideM);
  beside *= beside * beside * beside * mix(0.45, 1.0, smoothstep(-0.5 - pixelM, 0.5 + pixelM, insideM));
  // A car park or a square is paved for a whole block about, and dim.
  float open = max(smoothstep(-2.5, 1.0, aboutM), smoothstep(6.0, 7.9, insideM));
  tint = mix(tint, vec3(0.80, 0.82, 0.86), 0.75 * open);
  // Under the lamps only from close by: from the air a street is one line.
  float pool = 1.0 + 0.45 * (1.0 - smoothstep(0.4, 2.0, pixelM)) * (lampDrift(at / 14.0) * 2.0 - 1.0);
  float glow = smoothstep(-7.5, -1.0, aboutM);
  return tint * ((0.7 + 0.6 * quarter) * 2.3 * beside * pool * (1.0 - 0.9 * open) + 0.3 * glow * (1.0 - 0.45 * open));
}
/** The same off a picture: 'lit' is how much of the point is road and how much is houses, 'aboutRoads' the first blurred. */
vec3 farLight(vec2 at, vec2 lit, float aboutRoads) {
  if (townLamps == 0.0) return vec3(0.0);
  float quarter = lampDrift(at / 260.0);
  vec3 tint = mix(vec3(1.0, 0.71, 0.43), vec3(1.0, 0.89, 0.75), smoothstep(0.35, 0.75, quarter) * (1.0 - smoothstep(0.7, 1.0, lit.r)));
  // Yards and windows, more in one place than in the next.
  float yards = lit.g * lampDrift(at / 24.0);
  return tint * ((0.7 + 0.6 * quarter) * 1.6 * lit.r + 0.26 * smoothstep(0.02, 0.3, aboutRoads) + 0.22 * yards);
}`;

const HOUSE_PARS = /* glsl */ `#include <common>
varying vec3 vRoom;`;

/** Lit windows on the plain boxes past the block, which have no drawn ones. */
export function lightHouses(material: THREE.MeshStandardMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.townLamps = townLamps;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", HOUSE_PARS).replace("#include <begin_vertex>", `#include <begin_vertex>
// Metres along the wall and up it, and which house it is.
vRoom = vec3(abs(normal.x) > 0.5 ? position.z * length(instanceMatrix[2].xyz) : position.x * length(instanceMatrix[0].xyz), position.y * length(instanceMatrix[1].xyz), dot(instanceMatrix[3].xz, vec2(0.37, 0.61)));`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", HOUSE_PARS + LAMPS_PARS).replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
vec2 room = vRoom.xy / vec2(3.6, 3.2);
vec2 roomPx = fwidth(room);
vec2 pane = step(vec2(0.28, 0.35), fract(room)) * step(fract(room), vec2(0.72, 0.8));
float isLit = pane.x * pane.y * step(0.62, lampChance(floor(room) + floor(vRoom.z)));
totalEmissiveRadiance += townLamps * vec3(0.95, 0.66, 0.34) * mix(isLit, 0.075, smoothstep(0.3, 0.8, max(roomPx.x, roomPx.y)));
// The street's light on the foot of the wall. The first nine metres are in the ground.
totalEmissiveRadiance += townLamps * diffuseColor.rgb * vec3(1.0, 0.78, 0.54) * 0.5 * exp(-max(0.0, vRoom.y - 9.0) / 7.0);`);
  };
}
