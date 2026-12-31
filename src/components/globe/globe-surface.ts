import * as THREE from "three";
import type { GlobeLook } from "@/lib/globe-look";

export const EARTH_RADIUS = 2;
/** How far land stands above the sea at the coast, and how much the highest peak adds — both far past real scale, so the relief reads at globe distance. */
const LAND_STEP = 0.002;
const RELIEF_HEIGHT = 0.06;
const RELIEF_GAMMA = 0.8;
/** How much steeper the shading reads than the displaced height, so hills too small for a vertex still cast light and shade. */
const BUMP = 5;
/** The mip the vertex shader reads, so a vertex sees the average of the texels between it and its neighbours instead of one of them. */
const VERTEX_LOD = 2;
/** The CPU copy matches that mip: 4096 >> VERTEX_LOD. */
const SAMPLER_WIDTH = 1024;

export const EARTH_DAY_URL = "/textures/earth/earth-day.jpg";
export const EARTH_RELIEF_URL = "/textures/earth/earth-relief.png";
export const EARTH_DEPTH_URL = "/textures/earth/earth-depth.webp";
export const EARTH_LIGHTS_URL = "/textures/earth/earth-lights.webp";

export interface EarthTextures {
  day: THREE.Texture;
  relief: THREE.Texture;
  depth: THREE.Texture;
  lights: THREE.Texture;
}

export function latLonToVector3(lat: number, lon: number, radius: number) {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  );
}

function surfaceHeight(elevation: number, land: number) {
  return land * (LAND_STEP + Math.pow(elevation, RELIEF_GAMMA) * RELIEF_HEIGHT);
}

/** Reads the relief map on the CPU, so markers and borders stand on the same surface the vertex shader draws. */
export class ReliefSampler {
  private readonly data: Uint8ClampedArray;
  private readonly width: number;
  private readonly height: number;

  constructor(image: CanvasImageSource) {
    this.width = SAMPLER_WIDTH;
    this.height = SAMPLER_WIDTH / 2;
    const canvas = document.createElement("canvas");
    canvas.width = this.width;
    canvas.height = this.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(image, 0, 0, this.width, this.height);
    this.data = ctx.getImageData(0, 0, this.width, this.height).data;
  }

  /** Distance from the globe's centre to its surface at a point. */
  radiusAt(lat: number, lon: number) {
    const x = ((lon + 180) / 360) * this.width - 0.5;
    const y = ((90 - lat) / 180) * this.height - 0.5;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    let elevation = 0;
    let land = 0;
    for (const [dx, dy, w] of [
      [0, 0, (1 - fx) * (1 - fy)],
      [1, 0, fx * (1 - fy)],
      [0, 1, (1 - fx) * fy],
      [1, 1, fx * fy],
    ]) {
      const px = (((x0 + dx) % this.width) + this.width) % this.width;
      const py = THREE.MathUtils.clamp(y0 + dy, 0, this.height - 1);
      const i = (py * this.width + px) * 4;
      elevation += (this.data[i] / 255) * w;
      land += (this.data[i + 1] / 255) * w;
    }
    return EARTH_RADIUS + surfaceHeight(elevation, land);
  }
}

const LOOK_INDEX: Record<GlobeLook, number> = { night: 0, day: 1, graphite: 2 };

export function createEarthMaterial({ day, relief, depth, lights }: EarthTextures, look: GlobeLook, isPageDark: boolean) {
  const { width, height } = relief.image as HTMLImageElement;
  return new THREE.ShaderMaterial({
    uniforms: {
      dayMap: { value: day },
      reliefMap: { value: relief },
      depthMap: { value: depth },
      lightsMap: { value: lights },
      texel: { value: new THREE.Vector2(1 / width, 1 / height) },
    },
    defines: {
      EARTH_RADIUS: EARTH_RADIUS.toFixed(4),
      LAND_STEP: LAND_STEP.toFixed(4),
      RELIEF_HEIGHT: RELIEF_HEIGHT.toFixed(4),
      RELIEF_GAMMA: RELIEF_GAMMA.toFixed(4),
      VERTEX_LOD: VERTEX_LOD.toFixed(1),
      BUMP: BUMP.toFixed(1),
      LOOK: LOOK_INDEX[look],
      PAGE_DARK: isPageDark ? 1 : 0,
    },
    vertexShader: /* glsl */ `
      uniform sampler2D reliefMap;
      varying vec2 vUv;
      varying vec3 vObjectPosition;
      varying vec3 vViewPosition;
      varying vec3 vNormal;
      varying vec3 vEast;
      varying vec3 vNorth;

      void main() {
        vec2 relief = textureLod(reliefMap, uv, VERTEX_LOD).rg;
        float height = relief.g * (LAND_STEP + pow(relief.r, RELIEF_GAMMA) * RELIEF_HEIGHT);
        vec3 n = normalize(position);
        vec3 displaced = n * (EARTH_RADIUS + height);
        vec3 east = normalize(vec3(n.z, 0.0, -n.x) + vec3(1e-5, 0.0, 0.0));
        vUv = uv;
        vObjectPosition = displaced;
        vNormal = normalMatrix * n;
        vEast = normalMatrix * east;
        vNorth = normalMatrix * cross(n, east);
        vec4 viewPosition = modelViewMatrix * vec4(displaced, 1.0);
        vViewPosition = viewPosition.xyz;
        gl_Position = projectionMatrix * viewPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D dayMap;
      uniform sampler2D depthMap;
      uniform sampler2D lightsMap;
      uniform sampler2D reliefMap;
      uniform vec2 texel;
      varying vec2 vUv;
      varying vec3 vObjectPosition;
      varying vec3 vViewPosition;
      varying vec3 vNormal;
      varying vec3 vEast;
      varying vec3 vNorth;

      const vec3 AIR = vec3(0.32, 0.58, 1.0);

      // Land only, and without the step at its edge: a coast is a change of colour, not a lit rim.
      float heightAt(vec2 uv) {
        vec2 relief = texture2D(reliefMap, uv).rg;
        return smoothstep(0.5, 1.0, relief.g) * pow(relief.r, RELIEF_GAMMA) * RELIEF_HEIGHT;
      }

      void main() {
        vec3 n = normalize(vNormal);
        float coslat = max(length(normalize(vObjectPosition).xz), 0.05);

        // Height slope across one and a half texels, in world units on both axes.
        vec2 step = texel * 1.5;
        float dx = BUMP * (heightAt(vUv + vec2(step.x, 0.0)) - heightAt(vUv - vec2(step.x, 0.0)))
          / (2.0 * step.x * 6.2831853 * EARTH_RADIUS * coslat);
        float dy = BUMP * (heightAt(vUv + vec2(0.0, step.y)) - heightAt(vUv - vec2(0.0, step.y)))
          / (2.0 * step.y * 3.1415927 * EARTH_RADIUS);
        vec3 relief = texture2D(reliefMap, vUv).rgb;
        float land = smoothstep(0.4, 0.6, relief.g);
        float depth = texture2D(depthMap, vUv).r;

        vec3 normal = normalize(n - dx * normalize(vEast) - dy * normalize(vNorth));
        vec3 viewDir = normalize(-vViewPosition);
        float facing = max(dot(n, viewDir), 0.0);
        float limb = pow(1.0 - facing, 2.6);
        vec3 dayColor = texture2D(dayMap, vUv).rgb;
        float luma = dot(dayColor, vec3(0.2126, 0.7152, 0.0722));

      #if LOOK == 0
        // Dusk: the sun is past the upper left edge, and what it leaves the towns light themselves.
        vec3 sun = normalize(vec3(-0.72, 0.62, 0.3));
        float light = max(dot(normal, sun), 0.0);
        float day = smoothstep(0.1, 0.95, dot(n, sun));
        vec3 land3 = mix(vec3(luma) * vec3(0.55, 0.75, 1.1), dayColor, 0.45) * (0.16 + light * 0.75) + vec3(0.003, 0.005, 0.01);
        vec3 sea3 = mix(vec3(0.012, 0.04, 0.085), vec3(0.002, 0.007, 0.022), pow(depth, 0.6)) * (0.55 + light * 1.6);
        vec3 color = mix(sea3, land3, land);
        float town = texture2D(lightsMap, vUv).r * land;
        color += (vec3(1.0, 0.52, 0.17) * pow(town, 1.3) * 0.95 + vec3(1.0, 0.8, 0.5) * pow(town, 4.0) * 0.45) * (1.0 - day);
        color = mix(color, AIR * (0.07 + pow(max(dot(n, sun), 0.0), 1.2) * 1.5), limb * 0.85);
      #elif LOOK == 1
        vec3 sun = normalize(vec3(-0.45, 0.55, 0.72));
        float light = max(dot(normal, sun), 0.0);
        vec3 land3 = mix(vec3(luma), dayColor, 1.05) * 1.7;
        vec3 sea3 = mix(vec3(0.035, 0.19, 0.26), vec3(0.006, 0.035, 0.1), pow(depth, 0.45));
        vec3 color = mix(sea3, land3, land) * (0.2 + light * 1.05);
        // Where the sun looks back off the water.
        float glint = pow(max(dot(reflect(-sun, n), viewDir), 0.0), 26.0);
        color += vec3(0.55, 0.72, 0.85) * glint * 0.22 * (1.0 - land);
        color = mix(color, AIR * (0.3 + light * 0.75), limb * 0.75);
      #else
        vec3 sun = normalize(vec3(-0.5, 0.62, 0.6));
        float light = max(dot(normal, sun), 0.0);
        float coast = 1.0 - smoothstep(0.0, 0.5, abs(relief.g - 0.5) * 1.4);
        #if PAGE_DARK
          vec3 land3 = vec3(0.05 + luma * 0.09 + pow(relief.r, 0.7) * 0.12) * (0.25 + light * 1.25);
          vec3 sea3 = mix(vec3(0.0085), vec3(0.0028), pow(depth, 0.5)) * (0.6 + light);
          vec3 color = mix(sea3, land3, land) + coast * 0.1 * (0.3 + light);
          color = mix(color, vec3(0.42), limb * (0.12 + light * 0.4));
        #else
          vec3 land3 = vec3(0.5) * (0.5 + light * 0.75);
          vec3 sea3 = mix(vec3(0.86), vec3(0.72), pow(depth, 0.5)) * (0.75 + light * 0.3);
          vec3 color = mix(sea3, land3, land) - coast * 0.12;
          color = mix(color, vec3(0.93), limb * 0.6);
        #endif
      #endif

        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}
