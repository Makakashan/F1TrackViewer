import * as THREE from "three";
import type { BeyondMap } from "@/lib/env/city-loader";

/**
 * Painted ground does not end at the edge of the block: past the rim the country runs on in
 * its real relief, coarse, and dissolves into haze, and the sky above it is the same haze.
 */

/** Metres past the rim to each ring of the land. */
const RINGS_M = [
  0, 25, 60, 110, 180, 270, 380, 510, 660, 830, 1020, 1230, 1460, 1710, 1980, 2270, 2580, 2920, 3300, 3720, 4190, 4720,
  5310, 5970, 6700, 7500,
];
/** Metres from the centre between which it dissolves. */
const FADE_M = { from: 4800, to: 8600 };
/** The rim's own height gives way to the relief's over this much. */
const SETTLE_M = 400;
/** A quay that ends in open water, or water that ends at a shore, does so at once. */
const SETTLE_AT_SHORE_M = 40;
/** The sea's own rim lies at nought. */
const SEA_M = 0.05;
const SEABED_M = -6;
const SEA_TUCK_M = 10;
/** The slope that lights the land is read over this much: its own long triangles streak a hillside. */
const LIGHT_M = 100;

/** The block's slopes are baked this much darker, between these two ways up of a face: 12 and 55 degrees. */
const SLOPE_SHADE = { by: 0.22, flat: 0.978, steep: 0.574 };

/** The block's own light gives way to the relief's over this much, and its rim has a corner about this often. */
const RIM_LIGHT_M = 380;
const RIM_STEP_M = 8;

const smooth = (t: number) => t * t * (3 - 2 * t);
const ease = (value: number, from: number, to: number) => smooth(Math.min(1, Math.max(0, (value - from) / (to - from))));

/** The relief at a point of the scene, between its four nearest readings. */
function reliefSampler(heights: Int16Array, { reachM, cellM }: BeyondMap): (x: number, z: number) => number {
  const side = (2 * reachM) / cellM + 1;
  const place = (metres: number) => Math.min(side - 1.001, Math.max(0, (metres + reachM) / cellM));
  return (x, z) => {
    const [col, row] = [place(x), place(z)];
    const [c, r] = [Math.floor(col), Math.floor(row)];
    const [u, v] = [col - c, row - r];
    const at = (dr: number, dc: number) => heights[(r + dr) * side + c + dc] / 10;
    return (at(0, 0) * (1 - u) + at(0, 1) * u) * (1 - v) + (at(1, 0) * (1 - u) + at(1, 1) * u) * v;
  };
}

/** The top edge of the block's wall, as the ends of its pieces. */
function rimOf(plinth: THREE.Mesh): [THREE.Vector3, THREE.Vector3][] {
  const position = plinth.geometry.getAttribute("position");
  const index = plinth.geometry.getIndex();
  const count = index ? index.count : position.count;
  const corner = (i: number) =>
    new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(plinth.matrixWorld);
  // The wall stands on one flat floor; anything well above it is the rim.
  const floor = new THREE.Box3().setFromObject(plinth).min.y + 1;
  const rim: [THREE.Vector3, THREE.Vector3][] = [];
  for (let i = 0; i < count; i += 3) {
    const top = [corner(i), corner(i + 1), corner(i + 2)].filter((v) => v.y > floor);
    // Of a wall's two triangles, one has both of its top corners.
    if (top.length === 2) rim.push([top[0], top[1]]);
  }
  return rim;
}

/** How the block's own ground is lit at a point of its rim: its normal, then its baked shade. */
function rimLight(terrain: THREE.Mesh[]): (x: number, z: number) => number[] | null {
  const key = (x: number, z: number) => `${Math.round(x)},${Math.round(z)}`;
  const lit = new Map<string, number[]>();
  const box = new THREE.Box3();
  for (const mesh of terrain) box.expandByObject(mesh);
  const place = new THREE.Vector3();
  const normal = new THREE.Vector3();
  for (const { geometry, matrixWorld } of terrain) {
    const { position, normal: normals, color } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      place.fromBufferAttribute(position, i).applyMatrix4(matrixWorld);
      const inside = Math.min(place.x - box.min.x, box.max.x - place.x, place.z - box.min.z, box.max.z - place.z);
      if (inside > 1) continue;
      normal.fromBufferAttribute(normals, i).transformDirection(matrixWorld);
      lit.set(key(place.x, place.z), [...normal, color?.getX(i) ?? 1]);
    }
  }
  // Either mesh is off by its own rounding, so a corner may be under the next key.
  return (x, z) => {
    for (const dx of [0, -1, 1]) for (const dz of [0, -1, 1]) {
      const near = lit.get(key(x + dx, z + dz));
      if (near) return near;
    }
    return null;
  };
}

interface Horizon {
  land: THREE.BufferGeometry;
  sea: THREE.BufferGeometry;
  groundAt: (x: number, z: number) => number;
  /** Lights the land by the rim of these meshes: the block's ground, once every belt of it is in. */
  meetLight: (terrain: THREE.Mesh[]) => void;
}

/**
 * What lies past the rim, grown outward from it, so that the two meet without a seam. The sea
 * is a sheet of its own under the land, whose paint does not show where the water is.
 */
export function buildHorizon(
  plinth: THREE.Mesh,
  heights: Int16Array,
  map: BeyondMap,
): Horizon {
  const reliefAt = reliefSampler(heights, map);
  const rings = RINGS_M.length;
  const land: number[] = [];
  const sea: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];

  const columns = new Map<string, number>();
  const columnOf = (v: THREE.Vector3) => {
    const key = `${v.x.toFixed(1)},${v.z.toFixed(1)}`;
    const known = columns.get(key);
    if (known !== undefined) return known;
    const column = columns.size;
    columns.set(key, column);
    const away = Math.hypot(v.x, v.z);
    const rimM = v.y < SEA_M ? SEABED_M : v.y;
    const reliefM = reliefAt(v.x, v.z);
    const settleM = rimM > 0 === reliefM > 0 ? SETTLE_M : SETTLE_AT_SHORE_M;
    for (const past of RINGS_M) {
      const x = v.x * (1 + past / away);
      const z = v.z * (1 + past / away);
      land.push(x, reliefAt(x, z) + (rimM - reliefM) * (1 - ease(past, 0, settleM)), z);
      // Tucked under the block's own water: laid edge to edge, the two let the sky through.
      const under = past || -SEA_TUCK_M;
      sea.push(v.x * (1 + under / away), 0, v.z * (1 + under / away));
      colors.push(1, 1, 1, 1 - ease(away + past, FADE_M.from, FADE_M.to));
      uvs.push((x + map.reachM) / (2 * map.reachM), 1 - (z + map.reachM) / (2 * map.reachM));
    }
    return column;
  };

  const dry: number[] = [];
  const wet: number[] = [];
  for (const [a, b] of rimOf(plinth)) {
    // Wound to face up whichever way round the wall listed its corners.
    const [p, q] = (a.z * b.x - a.x * b.z > 0 ? [a, b] : [b, a]).map((v) => columnOf(v) * rings);
    for (let i = 0; i + 1 < rings; i++) {
      const cell = [p + i, p + i + 1, q + i, q + i, p + i + 1, q + i + 1];
      if (cell.some((vertex) => land[vertex * 3 + 1] > 0)) dry.push(...cell);
      wet.push(...cell);
    }
  }

  // The columns stand round the origin, so a point's own is the nearest by its bearing.
  const bearings = Array.from({ length: columns.size }, (_, column) => {
    const v = column * rings * 3;
    return { column, bearing: Math.atan2(land[v + 2], land[v]), away: Math.hypot(land[v], land[v + 2]) };
  }).sort((a, b) => a.bearing - b.bearing);

  const surface = (positions: number[], index: number[]) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(positions.map((_, i) => Number(i % 3 === 1)), 3));
    geometry.setIndex(index);
    return geometry;
  };

  const groundAt = (x: number, z: number): number => {
    const bearing = Math.atan2(z, x);
    let [low, high] = [0, bearings.length - 1];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (bearings[middle].bearing < bearing) low = middle + 1;
      else high = middle;
    }
    const { column, away } = bearings[low];
    const past = Math.max(0, Math.hypot(x, z) - away);
    const ring = Math.max(1, RINGS_M.findIndex((edge) => edge >= past));
    const t = Math.min(1, (past - RINGS_M[ring - 1]) / (RINGS_M[ring] - RINGS_M[ring - 1]));
    const height = (i: number) => land[(column * rings + i) * 3 + 1];
    return height(ring - 1) * (1 - t) + height(ring) * t;
  };
  const landSurface = surface(land, dry);
  const meetLight = (terrain: THREE.Mesh[]) => {
    const rimLightAt = rimLight(terrain);
    const { normal, color } = landSurface.attributes;
    // Past the rim the light goes over from the block's own to the relief's, read off an ever wider
    // stretch of the rim: carried straight out, each bump on it would be a streak down the hill.
    const rimLights = bearings.map(({ column }) => rimLightAt(land[column * rings * 3], land[column * rings * 3 + 2]));
    bearings.forEach(({ column }, n) => {
      RINGS_M.forEach((past, ring) => {
        const i = (column * rings + ring) * 3;
        const [x, z] = [land[i], land[i + 2]];
        const [east, south] = [reliefAt(x - LIGHT_M, z) - reliefAt(x + LIGHT_M, z), reliefAt(x, z - LIGHT_M) - reliefAt(x, z + LIGHT_M)];
        const long = Math.hypot(east, 2 * LIGHT_M, south);
        const up = (2 * LIGHT_M) / long;
        let light = [east / long, up, south / long, 1 - SLOPE_SHADE.by * ease(-up, -SLOPE_SHADE.flat, -SLOPE_SHADE.steep)];
        const settled = ease(past, 0, RIM_LIGHT_M);
        if (settled < 1) {
          const sum = [0, 0, 0, 0];
          let count = 0;
          const reach = Math.round((2 * past) / RIM_STEP_M);
          for (let k = -reach; k <= reach; k++) {
            const near = rimLights[(n + k + rimLights.length) % rimLights.length];
            if (near) near.forEach((value, c) => (sum[c] += value));
            if (near) count++;
          }
          if (count) light = light.map((value, c) => (sum[c] / count) * (1 - settled) + value * settled);
        }
        normal.setXYZ(i / 3, light[0], light[1], light[2]);
        color.setXYZ(i / 3, light[3], light[3], light[3]);
      });
    });
    normal.needsUpdate = true;
    color.needsUpdate = true;
  };
  meetLight([]);
  return { land: landSurface, sea: surface(sea, wet), groundAt, meetLight };
}

/** Haze to a little above the horizon, sky over it, haze below: what the land dissolves into. */
export function skyTexture({ haze, zenith }: { haze: string; zenith: string }): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, zenith);
  gradient.addColorStop(0.3, zenith);
  gradient.addColorStop(0.49, haze);
  gradient.addColorStop(1, haze);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
