/** A town's street lamps: where each stands by its street, and the light they throw, as a picture from above. */

import sharp from "sharp";
import { buildFootprintIndex } from "../../src/lib/track/track-apron";
import { pieces, straightened } from "./polyline";

type Point = { x: number; z: number };

interface Lamp extends Point {
  y: number;
  /** Where its light falls. */
  under: Point;
  /** A car park's masts are white, a street's lamps amber. */
  isWhite: boolean;
}

/** Metres from lamp to lamp, and how bright, by the kind of street. */
const STREETS: Record<string, { everyM: number; bright: number }> = {
  trunk: { everyM: 36, bright: 1 },
  primary: { everyM: 36, bright: 1 },
  secondary: { everyM: 34, bright: 0.9 },
  tertiary: { everyM: 34, bright: 0.75 },
  residential: { everyM: 34, bright: 0.6 },
  living_street: { everyM: 30, bright: 0.5 },
  unclassified: { everyM: 36, bright: 0.5 },
  // The lanes between villas; those of car parks have masts.
  service: { everyM: 38, bright: 0.45 },
};
const BESIDE_M = 0.9;
/** The head hangs this far out over the road from its post. */
const ARM_M = 2.6;
const MASTS = { everyM: 88, bright: 0.34 };
/** Of the head over the ground, which is what makes a pool of light as wide as it is. */
const POLE_M = { street: 10, mast: 24 };
/** How far its light goes, in heights of the pole. */
const REACH = 3.4;
/** Lamps nearer one another than this are one. */
const APART_M = 13;
/** The circuit has its own. */
const LAP_CLEAR_M = 24;
const TEXEL_M = 5;

interface Town {
  streets: { points: Point[]; highway: string; widthM: number; isOneWay: boolean }[];
  carParks: Point[][];
  houses: Point[][];
  lapDistance: (x: number, z: number) => number;
  /** The height of what stands at a place, or NaN where nothing can. */
  footAt: (x: number, z: number) => number;
}

export function streetLamps({ streets, carParks, houses, lapDistance, footAt }: Town): (Lamp & { bright: number })[] {
  const index = (rings: Point[][]) => buildFootprintIndex(rings.map((ring) => ring.map(({ x, z }): [number, number] => [x, z])));
  const inHouse = index(houses);
  const inPark = index(carParks);
  const lamps: (Lamp & { bright: number })[] = [];
  const taken = new Map<string, Point[]>();
  const stand = (at: Point, under: Point, bright: number, isWhite: boolean) => {
    const [col, row] = [Math.floor(at.x / APART_M), Math.floor(at.z / APART_M)];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      if (taken.get(`${col + i},${row + j}`)?.some(({ x, z }) => Math.hypot(x - at.x, z - at.z) < APART_M)) return;
    }
    const y = footAt(at.x, at.z);
    if (Number.isNaN(y) || inHouse(at.x, at.z) || lapDistance(at.x, at.z) < LAP_CLEAR_M) return;
    taken.set(`${col},${row}`, [...(taken.get(`${col},${row}`) ?? []), at]);
    lamps.push({ ...at, y, under, isWhite, bright });
  };
  for (const { points, highway, widthM, isOneWay } of streets) {
    const kind = STREETS[highway.replace(/_link$/, "")];
    if (!kind) continue;
    if (highway === "service" && inPark(points[points.length >> 1].x, points[points.length >> 1].z)) continue;
    let [pastM, side] = [kind.everyM / 2, 1];
    for (const { from, lengthM, along } of pieces(straightened(points))) {
      for (; pastM < lengthM; pastM += kind.everyM) {
        const beside = (off: number) => ({ x: from.x + along.x * pastM - along.z * off * side, z: from.z + along.z * pastM + along.x * off * side });
        stand(beside(widthM / 2 + BESIDE_M), beside(widthM / 2 + BESIDE_M - ARM_M), kind.bright, false);
        if (!isOneWay) side = -side;
      }
      pastM -= lengthM;
    }
  }
  for (const ring of carParks) {
    const inRing = index([ring]);
    const [xs, zs] = [ring.map(({ x }) => x), ring.map(({ z }) => z)];
    for (let x = Math.min(...xs) + MASTS.everyM / 2; x < Math.max(...xs); x += MASTS.everyM) {
      for (let z = Math.min(...zs) + MASTS.everyM / 2; z < Math.max(...zs); z += MASTS.everyM) if (inRing(x, z)) stand({ x, z }, { x, z }, MASTS.bright, true);
    }
  }
  return lamps;
}

/** The streets' light in red and the car parks' in green. */
export async function paintLampLight(file: string, lamps: ReturnType<typeof streetLamps>, { minX, minZ, widthM, depthM }: { minX: number; minZ: number; widthM: number; depthM: number }) {
  const [width, height] = [Math.round(widthM / TEXEL_M), Math.round(depthM / TEXEL_M)];
  const light = new Float32Array(width * height * 3);
  for (const { under: { x, z }, bright, isWhite } of lamps) {
    const poleM = isWhite ? POLE_M.mast : POLE_M.street;
    const [col, row, reach] = [((x - minX) / widthM) * width - 0.5, ((z - minZ) / depthM) * height - 0.5, (poleM * REACH) / TEXEL_M];
    for (let r = Math.max(0, Math.ceil(row - reach)); r <= Math.min(height - 1, row + reach); r++) {
      for (let c = Math.max(0, Math.ceil(col - reach)); c <= Math.min(width - 1, col + reach); c++) {
        const away = Math.hypot(c - col, r - row) / reach;
        if (away < 1) light[(r * width + c) * 3 + Number(isWhite)] += bright * (1 - away ** 2) ** 2 / (1 + (away * REACH) ** 2) ** 0.8;
      }
    }
  }
  await sharp(Uint8Array.from(light, (value) => Math.min(255, Math.round(value * 255))), { raw: { width, height, channels: 3 } }).webp({ lossless: true }).toFile(file);
}

/** Those near enough to be seen as lamps; further off there is their light alone. */
export const packLamps = (lamps: Lamp[], isNear: (x: number, z: number) => boolean): Int16Array =>
  Int16Array.from(lamps.filter(({ x, z }) => isNear(x, z)).flatMap(({ x, y, z, isWhite }) => [x * 10, y * 10, z * 10, (isWhite ? -POLE_M.mast : POLE_M.street) * 10].map(Math.round)));
