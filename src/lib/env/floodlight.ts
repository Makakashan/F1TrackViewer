import * as THREE from "three";

/**
 * Hundreds of lamps as two lights far off: each carries a picture of where the lamps reach, so the
 * lap lies in light, the country round it in the dark, and a mast costs nothing to shade by.
 */

/** Metres from the lap that are fully lit, and where the last of the light is. */
const LAP_REACH_M = { whole: 40, none: 340 };
/** A mast by a car park or a paddock lights less, and less far. */
const MAST_REACH_M = { whole: 0, none: 170 };
const MAST_SHARE = 0.55;
const POOLS_PX = 192;
/** How far off a light stands, over the radius it covers. */
const AWAY = 5;
const MARGIN_M = 360;

export type Spot = { x: number; z: number };

export interface Floodlight {
  position: THREE.Vector3;
  target: THREE.Vector3;
  angle: number;
  distance: number;
  pools: THREE.DataTexture;
}

const fade = (distance: number, { whole, none }: { whole: number; none: number }) =>
  (1 - THREE.MathUtils.smoothstep(distance, whole, none)) ** 1.6;

function toSegment(x: number, z: number, a: Spot, b: Spot): number {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const t = THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(x - a.x - t * dx, z - a.z - t * dz);
}

/** 0 to 1: how much of the lamps' light reaches a place. */
export function lampLight(x: number, z: number, lap: Spot[], masts: Spot[]): number {
  let toLap = Infinity;
  lap.forEach((a, i) => (toLap = Math.min(toLap, toSegment(x, z, a, lap[(i + 1) % lap.length]))));
  let toMast = Infinity;
  for (const mast of masts) toMast = Math.min(toMast, Math.hypot(mast.x - x, mast.z - z));
  return 1 - (1 - fade(toLap, LAP_REACH_M)) * (1 - MAST_SHARE * fade(toMast, MAST_REACH_M));
}

/** One light from a bearing and a height in the sky, with its picture drawn as the light itself will throw it. */
export function floodlight(lap: Spot[], masts: Spot[], groundY: number, bearingDeg: number, elevationDeg: number): Floodlight {
  const box = new THREE.Box2().setFromPoints(lap.map(({ x, z }) => new THREE.Vector2(x, z)));
  const middle = box.getCenter(new THREE.Vector2());
  const radius = box.getSize(new THREE.Vector2()).length() / 2 + MARGIN_M;
  const target = new THREE.Vector3(middle.x, groundY, middle.y);
  const [bearing, elevation] = [THREE.MathUtils.degToRad(bearingDeg), THREE.MathUtils.degToRad(elevationDeg)];
  const position = new THREE.Vector3(Math.sin(bearing) * Math.cos(elevation), Math.sin(elevation), -Math.cos(bearing) * Math.cos(elevation))
    .multiplyScalar(radius * AWAY)
    .add(target);
  const angle = Math.asin(1 / AWAY);
  const distance = radius * AWAY * 10;

  // As `SpotLightShadow` sets its camera up, or the picture lands beside the lap.
  const camera = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(angle * 2), 1, 0.5, distance);
  camera.position.copy(position);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  const pixels = new Uint8Array(POOLS_PX ** 2 * 4);
  const ray = new THREE.Vector3();
  for (let row = 0; row < POOLS_PX; row++) {
    for (let col = 0; col < POOLS_PX; col++) {
      ray.set(((col + 0.5) / POOLS_PX) * 2 - 1, ((row + 0.5) / POOLS_PX) * 2 - 1, 0.5).unproject(camera).sub(position);
      const reach = (groundY - position.y) / ray.y;
      const lit = lampLight(position.x + ray.x * reach, position.z + ray.z * reach, lap, masts);
      pixels.fill(Math.round(255 * lit), (row * POOLS_PX + col) * 4, (row * POOLS_PX + col) * 4 + 4);
    }
  }
  const pools = new THREE.DataTexture(pixels, POOLS_PX, POOLS_PX);
  pools.magFilter = pools.minFilter = THREE.LinearFilter;
  pools.needsUpdate = true;
  return { position, target, angle, distance, pools };
}

/** A lamp seen by eye: a white core in a wide halo. */
export function lampGlow(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, share] of [[0, 1], [0.13, 1], [0.22, 0.5], [0.45, 0.14], [1, 0]]) gradient.addColorStop(at, `rgba(255,255,255,${share})`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}
