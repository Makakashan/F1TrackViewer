import type * as THREE from "three";
import { townLamps } from "@/lib/env/town-lamps";

/**
 * Windows, shutters and balconies drawn on the town's walls by their shader, so they cost no
 * triangle. A wall carries where a point is on it: bays along it, storeys up it.
 */

/** Room for one wall's bays in the coordinate that also carries how the wall is dressed. */
export const FACADE_SPAN = 256;
/** The first bay starts this far in, or rounding at the wall's end reads the next wall's dress. */
export const FACADE_LEAD = 8;

export const FACADE_KINDS = { bare: 0, shutters: 1, balconies: 2, windows: 3, bands: 4, stripes: 5, palace: 6 } as const;
export type FacadeKind = keyof typeof FACADE_KINDS;
/** Room for the kinds in a wall's code. */
const KINDS_MAX = 8;
/** Shutters, awnings and blinds come in this many colours. */
export const FACADE_SHADES = 8;

export interface FacadeDress {
  kind: FacadeKind;
  shade: number;
  /** Shops with awnings on the ground floor. */
  hasShops: boolean;
}

export const facadeCode = ({ kind, shade, hasShops }: FacadeDress) =>
  FACADE_KINDS[kind] + KINDS_MAX * (shade + FACADE_SHADES * Number(hasShops));

const PARS = /* glsl */ `#include <common>
varying vec3 vFacade;
uniform float townLamps;

// Counted from its own cell, or the rounding of a long wall's far end shows as grain.
float facadeUpTo(float x, float cell, float from, float to) {
  return (floor(x) - cell) * (to - from) + clamp(fract(x) - from, 0.0, to - from);
}
/** The share of a pixel that lies between two marks of a repeating cell: exact, so it never shimmers. */
float facadeShare(float x, float pixel, float from, float to) {
  float cell = floor(x);
  return (facadeUpTo(x + 0.5 * pixel, cell, from, to) - facadeUpTo(x - 0.5 * pixel, cell, from, to)) / pixel;
}
vec3 facadeShade(float n) {
  if (n < 1.0) return vec3(0.200, 0.320, 0.260);
  if (n < 2.0) return vec3(0.290, 0.400, 0.470);
  if (n < 3.0) return vec3(0.360, 0.220, 0.130);
  if (n < 4.0) return vec3(0.560, 0.600, 0.560);
  if (n < 5.0) return vec3(0.140, 0.260, 0.340);
  if (n < 6.0) return vec3(0.660, 0.620, 0.540);
  if (n < 7.0) return vec3(0.300, 0.370, 0.250);
  return vec3(0.500, 0.360, 0.230);
}
vec3 facadeAwning(float n) {
  if (n < 2.0) return vec3(0.780, 0.690, 0.520);
  if (n < 4.0) return vec3(0.740, 0.480, 0.210);
  if (n < 6.0) return vec3(0.860, 0.830, 0.760);
  return vec3(0.250, 0.380, 0.330);
}`;

const PAINT = /* glsl */ `#include <color_fragment>
vec2 at = vFacade.xy;
vec2 px = max(fwidth(at), 1e-3);
float facadeDress = floor(vFacade.z + 0.5);
if (facadeDress > 0.5) {
  vec3 wall = diffuseColor.rgb;
  vec3 bare = wall;
  float kind = mod(facadeDress, ${KINDS_MAX}.0);
  float shade = mod(floor(facadeDress / ${KINDS_MAX}.0), ${FACADE_SHADES}.0);
  bool hasShops = facadeDress >= ${KINDS_MAX * FACADE_SHADES}.0;
  // What tells one window from the next is gone once a storey is a few pixels.
  float near = 1.0 - smoothstep(0.12, 0.5, max(px.x, px.y));
  vec2 cell = floor(at) + shade;
  float chance = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
  // The sky in the upper half of a pane, the street in the lower.
  vec3 glass = mix(vec3(0.150, 0.195, 0.235), vec3(0.290, 0.360, 0.420), mix(0.5, fract(at.y), near));
  glass *= mix(1.0, 0.75 + 0.5 * chance, near);
  glass = mix(glass, vec3(0.62, 0.58, 0.50), 0.7 * near * step(0.84, chance));
  float lamplit = townLamps * mix(0.4, step(0.6, chance), near);
  // A tower's floors: most have gone home.
  float isLate = mix(0.45, step(0.82, chance), near);

  // Nothing opens below a third of a storey: that much of one more is the roof's parapet.
  if (kind < 1.5) {
    float tall = facadeShare(at.y, px.y, 0.33, 0.84);
    float shutters = facadeShare(at.x, px.x, 0.16, 0.84);
    float opening = facadeShare(at.x, px.x, 0.34, 0.66);
    float surround = facadeShare(at.x, px.x, 0.29, 0.71) * facadeShare(at.y, px.y, 0.32, 0.89);
    // The string course at each floor, and the light stone round a window.
    wall *= 1.0 + 0.07 * max(surround, facadeShare(at.y, px.y, 0.0, 0.06)) - 0.12 * facadeShare(at.y, px.y, 0.94, 1.0);
    wall = mix(wall, facadeShade(shade), tall * shutters);
    wall = mix(wall, glass, tall * opening);
    lamplit *= tall * opening;
    // The rail across the lower part of a French window.
    wall = mix(wall, bare * 0.55, 0.6 * near * opening * facadeShare(at.y, px.y, 0.33, 0.50));
  } else if (kind < 2.5) {
    // A parapet or a glass rail, then the room behind it in the shade of the balcony above.
    float deep = facadeShare(at.y, px.y, 0.34, 0.94);
    float shadow = facadeShare(at.y, px.y, 0.74, 0.94);
    float doors = facadeShare(at.x, px.x, 0.18, 0.82);
    lamplit *= 0.6 * isLate * deep * doors;
    float party = facadeShare(at.x * 0.5, px.x * 0.5, 0.0, 0.04);
    vec3 back = mix(bare * 0.42, glass * 0.6, doors);
    back *= 1.0 - 0.45 * shadow;
    vec3 rail = mod(shade, 3.0) < 1.5 ? bare * 1.05 : mix(bare, vec3(0.42, 0.52, 0.56), 0.55);
    wall = mix(wall, rail, facadeShare(at.y, px.y, 0.05, 0.33));
    wall = mix(wall, back, deep * (1.0 - party));
    // Here and there an awning is let down.
    float isLet = near * step(0.78, fract(chance * 7.31));
    wall = mix(wall, facadeAwning(shade), isLet * facadeShare(at.x, px.x, 0.05, 0.95) * facadeShare(at.y, px.y, 0.64, 0.93));
  } else if (kind > 5.5) {
    // Tall arched windows between cornices, as the Hermitage has them.
    float tall = facadeShare(at.y, px.y, 0.33, 0.86);
    float opening = facadeShare(at.x, px.x, 0.26, 0.74);
    vec2 fromArch = (fract(at) - vec2(0.5, 0.66)) / vec2(0.24, 0.20);
    float arch = fromArch.y < 0.0 ? 1.0 : 1.0 - smoothstep(-1.0, 1.0, (length(fromArch) - 1.0) * 0.24 / px.x);
    float surround = facadeShare(at.x, px.x, 0.18, 0.82) * facadeShare(at.y, px.y, 0.32, 0.91);
    wall *= 1.0 + 0.10 * max(surround, facadeShare(at.y, px.y, 0.0, 0.08)) - 0.30 * facadeShare(at.y, px.y, 0.92, 1.0);
    wall = mix(wall, glass * 0.55, tall * opening * mix(1.0, arch, near));
    lamplit *= tall * opening * mix(1.0, arch, near);
    wall = mix(wall, bare * 0.35, 0.7 * near * facadeShare(at.x, px.x, 0.20, 0.80) * facadeShare(at.y, px.y, 0.33, 0.45));
  } else if (kind > 4.5) {
    // Piers from the street to the roof, and dark glass between them.
    vec3 dark = mix(bare * 0.35, glass * 0.5, facadeShare(at.y, px.y, 0.30, 0.95));
    float pier = facadeShare(at.x, px.x, 0.30, 0.95);
    wall = mix(wall, dark, pier);
    lamplit *= 0.6 * isLate * pier * facadeShare(at.y, px.y, 0.30, 0.80);
  } else if (kind > 3.5) {
    // One long balcony to a storey: a light parapet, and the shade behind it.
    float deep = facadeShare(at.y, px.y, 0.38, 0.95);
    lamplit *= 0.6 * isLate * deep * facadeShare(at.x, px.x, 0.12, 0.88);
    vec3 back = mix(bare * 0.30, glass * 0.5, facadeShare(at.x, px.x, 0.12, 0.88));
    back *= 1.0 - 0.4 * facadeShare(at.y, px.y, 0.72, 0.95);
    wall = mix(wall * 1.04, back, deep);
    wall = mix(wall, bare * 0.72, deep * facadeShare(at.x * 0.5, px.x * 0.5, 0.0, 0.03));
    // The dark tower's few are blue, and too few to see from the port.
    float isLet = near * step(0.80, fract(chance * 7.31)) * step(0.25, bare.g);
    wall = mix(wall, facadeAwning(shade), isLet * facadeShare(at.x, px.x, 0.03, 0.97) * facadeShare(at.y, px.y, 0.68, 0.94));
  } else {
    float pane = facadeShare(at.x, px.x, 0.25, 0.75) * facadeShare(at.y, px.y, 0.34, 0.82);
    float frame = facadeShare(at.x, px.x, 0.21, 0.79) * facadeShare(at.y, px.y, 0.32, 0.86);
    float mullion = near * facadeShare(at.x, px.x, 0.485, 0.515);
    wall *= 1.0 - 0.10 * facadeShare(at.y, px.y, 0.95, 1.0);
    wall = mix(wall, bare * 0.88, frame);
    wall = mix(wall, glass, pane * (1.0 - mullion));
    lamplit *= pane * (1.0 - mullion);
  }
  if (hasShops) {
    // One storey, not a repeating one: how much of the pixel is in it.
    float street = clamp((min(at.y + 0.5 * px.y, 1.0) - max(at.y - 0.5 * px.y, 0.0)) / px.y, 0.0, 1.0);
    vec3 shop = bare * 0.94;
    shop = mix(shop, glass * 0.85, facadeShare(at.x, px.x, 0.10, 0.90) * facadeShare(at.y, px.y, 0.05, 0.68));
    shop = mix(shop, facadeAwning(shade), facadeShare(at.x, px.x, 0.06, 0.94) * facadeShare(at.y, px.y, 0.62, 0.80));
    wall = mix(wall, shop, street);
  }
  diffuseColor.rgb = wall;
  totalEmissiveRadiance += lamplit * vec3(0.95, 0.66, 0.34);
  // The street's light on the lower storeys.
  totalEmissiveRadiance += townLamps * wall * vec3(1.0, 0.78, 0.54) * 0.5 * exp(-max(0.0, at.y) / 2.2);
}`;

/** Dresses the walls of a mesh that says where its bays and storeys are. */
export function paintFacades(material: THREE.MeshStandardMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.townLamps = townLamps;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vFacade;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
float facadeDress = floor(uv.x / ${FACADE_SPAN}.0);
vFacade = vec3(uv.x - ${FACADE_SPAN}.0 * facadeDress, uv.y, facadeDress);`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", PARS)
      .replace("#include <color_fragment>", PAINT);
  };
  material.needsUpdate = true;
}

/** Models' pure white is light, letters and strips that shine after dark, and white with a hair of yellow a roof the lamps do not reach. The bake keeps both for them alone (`keepLights`). */
export function paintLights(material: THREE.MeshStandardMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.townLamps = townLamps;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float townLamps;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        // The circuit's own, so as bright as ever while the town is dimmed.
        float isKept = step(0.01, townLamps) * step(0.995, min(vColor.r, vColor.g));
        float isLight = isKept * step(0.995, vColor.b);
        diffuseColor.rgb *= 1.0 - 0.93 * (isKept - isLight);`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += isLight;");
  };
}
