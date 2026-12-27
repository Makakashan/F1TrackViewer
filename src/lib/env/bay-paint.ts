import type * as THREE from "three";

/** How wide a line is, as a share of a bay. */
const LINE = 0.05;

/** The lines between the bays, over whatever ground they are on. */
const PAINT = /* glsl */ `
float pixel = max(fwidth(vBay), 1e-4);
// How much of a line at each whole number a pixel covers: exact, so a far car park pales and never shimmers.
float from = vBay - 0.5 * pixel;
float to = vBay + 0.5 * pixel;
float lines = floor(to) - floor(from) + min(fract(to) / ${LINE}, 1.0) - min(fract(from) / ${LINE}, 1.0);
diffuseColor.a = min(lines * ${LINE} / pixel, 1.0);`;

export function paintBays(material: THREE.MeshStandardMaterial) {
  material.transparent = true;
  material.depthWrite = false;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vBay;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBay = uv.x;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vBay;")
      .replace("#include <color_fragment>", PAINT);
  };
  material.needsUpdate = true;
}
