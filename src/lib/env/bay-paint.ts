import type * as THREE from "three";
import { townLamps } from "./town-lamps";

/** How much of a bay is line, and of the way from dash to dash is paint. */
const LINE = 0.05;
const DASH = 0.34;
/** Across a strip of bays the second coordinate goes from 0 to 1, and across a line of dashes from here up by 1. */
export const LANE_MARK = 2;

/** The lines between the bays and the lanes, over whatever ground they are on. */
const PAINT = /* glsl */ `
float pixel = max(fwidth(vBay.x), 1e-4);
float share = vBay.y > ${(LANE_MARK - 0.5).toFixed(1)} ? ${DASH} : ${LINE};
// How much of a line at each whole number a pixel covers: exact, so a far car park pales and never shimmers.
float from = vBay.x - 0.5 * pixel;
float to = vBay.x + 0.5 * pixel;
float lines = floor(to) - floor(from) + min(fract(to) / share, 1.0) - min(fract(from) / share, 1.0);
diffuseColor.a = min(lines * share / pixel, 1.0);
// A dash much thinner than a pixel only flickers.
if (share > ${LINE} + 0.1) diffuseColor.a *= 1.0 - smoothstep(1.5, 4.0, fwidth(vBay.y));`;

export function paintBays(material: THREE.MeshStandardMaterial) {
  material.transparent = true;
  material.depthWrite = false;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.townLamps = townLamps;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vBay;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBay = uv;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float townLamps;\nvarying vec2 vBay;")
      .replace("#include <color_fragment>", PAINT)
      // A street is lit from kerb to kerb; most of a car park is not.
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
totalEmissiveRadiance += townLamps * vec3(0.62, 0.48, 0.32) * (share > ${LINE} + 0.1 ? 1.0 : 0.12);`);
  };
  material.needsUpdate = true;
}
