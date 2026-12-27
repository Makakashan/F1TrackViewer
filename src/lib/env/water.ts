import * as THREE from "three";
import type { Daylight, Outskirts, Sky } from "@/lib/env/city-loader";

/**
 * The sea of a place known by its light: three sheets of the same waves drifting over each other,
 * the sky in them at a slant, the sun's glint on them, a paler bed over the shoals and dark still
 * water between the quays. Noise that never repeats says how deep it looks and where the wind roughens it.
 */

/** Seconds the sea has moved for. It stands while nothing is drawn, so it never jumps. */
export const seaClock = { value: 0 };

/** The longest step it takes at once, after a tab was hidden or a frame was long. */
const LONGEST_STEP_S = 0.1;
export const passSeaTime = (deltaS: number) => {
  seaClock.value += Math.min(deltaS, LONGEST_STEP_S);
};

/** The sky in the water, which is another one after dark. */
const seaSky = { haze: { value: new THREE.Color() }, zenith: { value: new THREE.Color() } };
export const setSeaSky = ({ haze, zenith }: Sky) => {
  seaSky.haze.value.set(haze);
  seaSky.zenith.value.set(zenith);
};

const WAVES_PX = 256;
const WAVES = 30;
/** How far a wave carries what rides on it, over its own height. */
const SHOVE = 0.055;
/** The shoals' map is let go of over this much at its edge. */
const GIVE_WAY_M = 500;

/**
 * A tile of open water: slope east and south, then height. A picture rather than sums in the
 * shader, for its mipmaps: far off the waves flatten by themselves instead of glittering.
 *
 * Each wave is steep at its crest and flat in its trough, and shoves the smaller ones aside, so
 * crests bend and break off. Plain sines lie across each other like the threads of a cloth.
 */
function waveTile(): THREE.DataTexture {
  const heights = new Float32Array(WAVES_PX ** 2);
  const trains = Array.from({ length: WAVES }, (_, n) => {
    const chance = (salt: number) => {
      const value = Math.sin(n * 12.9898 + salt * 78.233) * 43758.5453;
      return value - Math.floor(value);
    };
    // Whole waves to a tile, or it would not repeat. The shorter they are, the less they mind the wind.
    const count = 1.6 * 1.11 ** n;
    const heading = 0.6 + (chance(2) - 0.5) * (1.6 + n * 0.12);
    return { east: Math.round(count * Math.cos(heading)), south: Math.round(count * Math.sin(heading)), phase: chance(3) * 2 * Math.PI, tall: 0.87 ** n };
  }).filter(({ east, south }) => east || south);
  const turn = (2 * Math.PI) / WAVES_PX;
  for (let i = 0; i < heights.length; i++) {
    let [x, z, sum] = [turn * (i % WAVES_PX), turn * Math.floor(i / WAVES_PX), 0];
    for (const { east, south, phase, tall } of trains) {
      const at = east * x + south * z + phase;
      const height = Math.exp(Math.sin(at) - 1);
      const shove = (SHOVE * tall * height * Math.cos(at)) / Math.hypot(east, south);
      x -= shove * east;
      z -= shove * south;
      sum += height * tall;
    }
    heights[i] = sum;
  }
  const texel = (col: number, row: number) => heights[((row + WAVES_PX) % WAVES_PX) * WAVES_PX + ((col + WAVES_PX) % WAVES_PX)];
  const mean = heights.reduce((sum, height) => sum + height, 0) / heights.length;
  const channels = [
    (col: number, row: number) => texel(col + 1, row) - texel(col - 1, row),
    (col: number, row: number) => texel(col, row + 1) - texel(col, row - 1),
    (col: number, row: number) => texel(col, row) - mean,
  ].map((read) => heights.map((_, i) => read(i % WAVES_PX, Math.floor(i / WAVES_PX))));
  const pixels = new Uint8Array(WAVES_PX ** 2 * 4).fill(255);
  channels.forEach((channel, c) => {
    const spread = Math.sqrt(channel.reduce((sum, value) => sum + value * value, 0) / channel.length);
    // Three times the usual slope is as steep as it gets.
    channel.forEach((value, i) => (pixels[i * 4 + c] = Math.round(127.5 + 127 * Math.min(1, Math.max(-1, value / (3 * spread))))));
  });
  const texture = new THREE.DataTexture(pixels, WAVES_PX, WAVES_PX);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

let waves: THREE.DataTexture | null = null;
/** One tile for every sheet of water and every wake; it outlives them all. */
export const seaWaves = () => (waves ??= waveTile());

const PARS = /* glsl */ `#include <common>
varying vec2 vInScene;
uniform sampler2D seaWaves;
uniform float seaTime;
uniform vec3 seaHaze;
uniform vec3 seaZenith;
uniform vec3 seaTown;
uniform sampler2D shoalMap;
uniform vec2 shoalFrom;
uniform vec2 shoalSize;
uniform vec3 shoalColor;
float seaChance(vec2 cell) {
  vec3 p = fract(vec3(cell.xyx) * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float seaNoise(vec2 at) {
  vec2 cell = floor(at);
  vec2 t = at - cell;
  t = t * t * (3.0 - 2.0 * t);
  return mix(mix(seaChance(cell), seaChance(cell + vec2(1.0, 0.0)), t.x), mix(seaChance(cell + vec2(0.0, 1.0)), seaChance(cell + 1.0), t.x), t.y);
}
vec2 seaElsewhere(vec2 cell) { return vec2(seaChance(cell), seaChance(cell + 47.0)); }
// Each sheet lies at its own angle, and is laid in patches that each take their waves from another
// place on the tile: from high up a plain repeat is a comb drawn over the whole bay.
vec3 seaSheet(float tile, float angle, vec2 drift) {
  vec2 turn = vec2(cos(angle), sin(angle));
  vec2 at = vec2(turn.x * vInScene.x + turn.y * vInScene.y, turn.x * vInScene.y - turn.y * vInScene.x) / tile + seaTime * drift;
  vec2 dx = dFdx(at), dy = dFdy(at);
  // Three patches meet everywhere, on a grid of triangles.
  vec2 grid = 1.6 * vec2(at.x - 0.57735 * at.y, 1.1547 * at.y);
  vec2 cell = floor(grid);
  vec2 within = grid - cell;
  float rest = 1.0 - within.x - within.y;
  float over = step(rest, 0.0);
  vec3 share = rest > 0.0 ? vec3(rest, within.y, within.x) : vec3(-rest, 1.0 - within.y, 1.0 - within.x);
  share *= share * share;
  // Kept as steep where they mix as where one lies alone.
  share /= length(share);
  vec3 wave = share.x * textureGrad(seaWaves, at + seaElsewhere(cell + over), dx, dy).rgb
    + share.y * textureGrad(seaWaves, at + seaElsewhere(cell + vec2(over, 1.0 - over)), dx, dy).rgb
    + share.z * textureGrad(seaWaves, at + seaElsewhere(cell + vec2(1.0 - over, over)), dx, dy).rgb;
  wave = 2.0 * wave - (share.x + share.y + share.z);
  return vec3(turn.x * wave.x - turn.y * wave.y, turn.y * wave.x + turn.x * wave.y, wave.z);
}`;

const COLOR = /* glsl */ `#include <color_fragment>
vec2 inMap = (vInScene - shoalFrom) / shoalSize;
vec2 toEdge = min(inMap, 1.0 - inMap) * shoalSize;
float seaBed = (texture2D(shoalMap, vec2(inMap.x, 1.0 - inMap.y)).b * 2.0 - 1.0) * smoothstep(0.0, ${GIVE_WAY_M.toFixed(1)}, min(toEdge.x, toEdge.y));
float shoal = max(seaBed, 0.0);
// Between quays the water is dredged, dark and next to still.
float calm = smoothstep(0.05, 0.7, -seaBed);
diffuseColor.rgb *= mix(vec3(1.0), vec3(0.4, 0.58, 0.66), calm);
// Sand, and meadows of weed on it.
float weed = smoothstep(0.5, 0.6, 0.65 * seaNoise(vInScene / 34.0) + 0.35 * seaNoise(vInScene / 9.0 + 3.0)) * smoothstep(0.08, 0.4, shoal);
diffuseColor.rgb = mix(diffuseColor.rgb, shoalColor * mix(vec3(1.0), vec3(0.3, 0.52, 0.6), weed), shoal);
// Metres to a pixel: far off, what the waves lose in shape the glint gains in width.
float seaFar = smoothstep(0.15, 5.0, length(fwidth(vInScene)));
// What no tile repeats: how deep it looks and where the wind lies on it. Nothing here is drawn out
// along the wind or has an edge: from above that is a striped sea, and the real one is even.
vec2 seaBend = vec2(seaNoise(vInScene / 310.0), seaNoise(vInScene / 290.0 + 57.0)) - 0.5;
// On two grids turned from each other, or its patches have straight sides.
float seaDeep = 0.55 * seaNoise(mat2(0.8, 0.6, -0.6, 0.8) * vInScene / 1700.0 + 13.0 + 0.35 * seaBend) + 0.45 * seaNoise(mat2(0.9, -0.44, 0.44, 0.9) * vInScene / 900.0 + 31.0 + 0.5 * seaBend);
vec2 seaWind = vInScene + 120.0 * seaBend - seaTime * vec2(4.0, 2.7);
float seaGust = smoothstep(0.2, 0.8, 0.6 * seaNoise(seaWind / 240.0) + 0.4 * seaNoise(seaWind / 87.0 + 19.0));
// Cat's paws: where a breath of wind touches down, some metres across, between water that hardly stirs.
float seaPaw = smoothstep(0.3, 0.75, 0.6 * seaNoise(seaWind / 37.0 + 7.0) + 0.4 * seaNoise(seaWind / 15.0 + 9.0));
vec3 swell = seaSheet(210.0, 0.3, vec2(0.0067, 0.005));
vec3 chop = seaSheet(67.0, -0.35, vec2(0.019, 0.006));
vec3 ripple = seaSheet(12.7, 0.75, vec2(0.055, 0.03));
// A crest is a crest from a boat; from a hillside it would be a pale dot, and a bay of them a pattern.
float seaNear = 1.0 - smoothstep(0.03, 0.2, length(fwidth(vInScene)));
diffuseColor.rgb *= 1.0 + (1.0 - seaFar) * 0.05 * swell.b + seaNear * (0.16 * chop.b + 0.08 * ripple.b);
// Light comes through it.
diffuseColor.rgb += vec3(0.0, 0.035, 0.04) * seaNear * smoothstep(0.15, 0.9, 0.9 * chop.b + 0.25 * swell.b) * (1.0 - calm);
diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.95, 0.97, 0.99), vec3(0.6, 0.74, 0.85), smoothstep(0.15, 0.85, seaDeep)), (1.0 - shoal) * (1.0 - calm));
float seaRough = (0.45 + 0.65 * seaGust) * (0.65 + 0.6 * seaPaw) * (1.0 - 0.72 * calm);
vec2 seaSlope = (0.07 + 0.1 * seaGust) * (1.0 - 0.85 * calm) * swell.rg + seaRough * (0.24 * chop.rg + 0.36 * ripple.rg);
// From high up the waves are the grain of the water: the side turned to the light is the paler one.
diffuseColor.rgb *= 1.0 + mix(0.8, 1.9, calm) * (1.0 - seaNear) * clamp(dot(seaSlope, vec2(0.8, 0.6)), -0.5, 0.5);`;

const NORMAL = /* glsl */ `#include <normal_fragment_maps>
normal = normalize((viewMatrix * vec4(-seaSlope.x, 1.0, -seaSlope.y, 0.0)).xyz);`;

/** Pale walls and their dark windows, run together. */
const TOWN = "#5f737c";

const SKY = /* glsl */ `vec3 toEye = normalize(vViewPosition);
vec3 mirrored = reflect(-toEye, normal);
float slant = 0.02 + 0.98 * pow(1.0 - saturate(dot(normal, toEye)), 5.0);
float skyward = inverseTransformDirection(mirrored, viewMatrix).y;
// Never a full mirror: seen from low down, rough water shows its own blue on every wave's near side.
vec3 seaMirror = mix(seaHaze, seaZenith, smoothstep(0.0, 0.5, skyward));
// Low over a harbour the town stands in the way of the sky.
seaMirror = mix(seaMirror, seaTown, 0.6 * calm * smoothstep(0.4, 0.08, skyward));
outgoingLight = mix(outgoingLight, seaMirror, mix(0.62, 0.85, calm) * slant);
#if NUM_DIR_LIGHTS > 0
  float glint = pow(saturate(dot(mirrored, directionalLights[0].direction)), mix(420.0, 90.0, seaFar));
  outgoingLight += directionalLights[0].color * glint * mix(0.9, 0.1, seaFar);
#endif
#include <opaque_fragment>`;

export function paintSea(
  material: THREE.MeshStandardMaterial,
  { minX, minZ, widthM, depthM }: Outskirts,
  shoals: THREE.Texture,
  { shoal }: Daylight,
) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      seaWaves: { value: seaWaves() },
      seaTime: seaClock,
      seaHaze: seaSky.haze,
      seaZenith: seaSky.zenith,
      seaTown: { value: new THREE.Color(TOWN) },
      shoalMap: { value: shoals },
      shoalFrom: { value: new THREE.Vector2(minX, minZ) },
      shoalSize: { value: new THREE.Vector2(widthM, depthM) },
      shoalColor: { value: new THREE.Color(shoal) },
    });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vInScene;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvInScene = (modelMatrix * vec4(position, 1.0)).xz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", PARS)
      .replace("#include <color_fragment>", COLOR)
      .replace("#include <normal_fragment_maps>", NORMAL)
      .replace("#include <opaque_fragment>", SKY);
  };
  material.needsUpdate = true;
}
