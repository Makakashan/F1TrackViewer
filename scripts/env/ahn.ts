/**
 * The Dutch height model (AHN, CC0): half a metre of LiDAR, ground and surface, from PDOK's coverage
 * service. The ground has holes under roofs and trees, which are filled from their rims, and so are the
 * lakes; what is left without a height is the sea.
 */

import { inflateSync } from "node:zlib";

import type { ElevationProvider, RasterBBox } from "./raster";

const SERVICE = "https://service.pdok.nl/rws/ahn/wcs/v1_0";
/** Past this a cell holds the service's nodata, which is the largest float there is. */
const HIGHEST_M = 400;
/** A hole that takes more of the window than this is the sea. */
const SEA_SHARE = 0.05;
/** The scene's sea lies at nought, and what the plane measured at low tide or behind a dyke is dry. */
const DRY_M = 0.3;

const TAG = { width: 256, height: 257, compression: 259, offsets: 273, rowsPerStrip: 278, byteCounts: 279, predictor: 317 };
const [DEFLATE, FLOAT_PREDICTOR] = [8, 3];

/** One band of float32 in deflated strips, as this service writes it. */
export function readFloatTiff(file: Buffer): { width: number; height: number; data: Float32Array } {
  if (file.toString("latin1", 0, 2) !== "II") throw new Error(`not a TIFF: ${file.toString("latin1", 0, 200)}`);
  const ifd = file.readUInt32LE(4);
  const tag = (id: number): number[] => {
    for (let i = 0; i < file.readUInt16LE(ifd); i++) {
      const at = ifd + 2 + i * 12;
      if (file.readUInt16LE(at) !== id) continue;
      const isShort = file.readUInt16LE(at + 2) === 3;
      const [count, size] = [file.readUInt32LE(at + 4), isShort ? 2 : 4];
      const from = count * size > 4 ? file.readUInt32LE(at + 8) : at + 8;
      return Array.from({ length: count }, (_, k) => (isShort ? file.readUInt16LE(from + k * 2) : file.readUInt32LE(from + k * 4)));
    }
    throw new Error(`TIFF without tag ${id}`);
  };
  const [[width], [height], [rowsPerStrip]] = [tag(TAG.width), tag(TAG.height), tag(TAG.rowsPerStrip)];
  if (tag(TAG.compression)[0] !== DEFLATE || tag(TAG.predictor)[0] !== FLOAT_PREDICTOR) throw new Error("TIFF packed another way");
  const [offsets, byteCounts] = [tag(TAG.offsets), tag(TAG.byteCounts)];
  const data = new Float32Array(width * height);
  const out = Buffer.from(data.buffer);
  offsets.forEach((offset, strip) => {
    const bytes = inflateSync(file.subarray(offset, offset + byteCounts[strip]));
    const rows = Math.min(rowsPerStrip, height - strip * rowsPerStrip);
    for (let r = 0; r < rows; r++) {
      const row = bytes.subarray(r * width * 4, (r + 1) * width * 4);
      for (let i = 1; i < row.length; i++) row[i] = (row[i] + row[i - 1]) & 0xff;
      // The predictor keeps a row's highest bytes first, then the next ones down.
      const to = (strip * rowsPerStrip + r) * width * 4;
      for (let i = 0; i < width; i++) for (let b = 0; b < 4; b++) out[to + i * 4 + 3 - b] = row[b * width + i];
    }
  });
  return { width, height, data };
}

async function coverage(name: "dtm" | "dsm", bbox: RasterBBox, width: number, height: number): Promise<Float32Array> {
  const crs = "http://www.opengis.net/def/crs/EPSG/0/4326";
  const query = [
    "service=WCS&version=2.0.1&request=GetCoverage&format=image/tiff",
    `coverageId=${name}_05m`,
    `subset=long(${bbox.minLon},${bbox.maxLon})`,
    `subset=lat(${bbox.minLat},${bbox.maxLat})`,
    `subsettingCrs=${crs}&outputCrs=${crs}`,
    `scaleSize=long(${width}),lat(${height})`,
  ].join("&");
  const res = await fetch(`${SERVICE}?${query}`, { headers: { "User-Agent": "circuit-bake/1.0" } });
  if (!res.ok) throw new Error(`ahn ${name}: HTTP ${res.status}`);
  const tiff = readFloatTiff(Buffer.from(await res.arrayBuffer()));
  if (tiff.width !== width || tiff.height !== height) throw new Error(`ahn ${name}: ${tiff.width} x ${tiff.height}`);
  return tiff.data.map((value) => (value < HIGHEST_M && value > -HIGHEST_M ? value : Number.NaN));
}

/** Every hole gets the ground round it, laid from the rim inwards; a lake lies level at its lowest shore. */
export function fillHoles(ground: Float32Array, surface: Float32Array, width: number, height: number): void {
  const seen = new Uint8Array(ground.length);
  const besides = (i: number) => [i % width ? i - 1 : -1, i % width < width - 1 ? i + 1 : -1, i - width, i + width < ground.length ? i + width : -1].filter((j) => j >= 0);
  for (let start = 0; start < ground.length; start++) {
    if (seen[start] || !Number.isNaN(ground[start])) continue;
    const hole = [start];
    seen[start] = 1;
    const rim = new Set<number>();
    let dry = 0;
    for (let k = 0; k < hole.length; k++) {
      if (!Number.isNaN(surface[hole[k]])) dry++;
      for (const j of besides(hole[k])) {
        if (!Number.isNaN(ground[j])) rim.add(j);
        else if (!seen[j]) {
          seen[j] = 1;
          hole.push(j);
        }
      }
    }
    const levels = [...rim].map((i) => ground[i]).sort((a, b) => a - b);
    if (!levels.length) continue;
    // The surface model sees half of the waves, so the sea goes by its size.
    if (hole.length > ground.length * SEA_SHARE) continue;
    if (dry * 2 < hole.length) {
      for (const i of hole) ground[i] = levels[Math.floor(levels.length * 0.1)];
      continue;
    }
    // Its rim may touch the sea as well, which is to stay a hole.
    const own = new Set(hole);
    let edge = [...rim];
    while (edge.length) {
      const next = new Map<number, [number, number]>();
      for (const i of edge) {
        for (const j of besides(i)) {
          if (!own.has(j) || !Number.isNaN(ground[j])) continue;
          const [sum, count] = next.get(j) ?? [0, 0];
          next.set(j, [sum + ground[i], count + 1]);
        }
      }
      for (const [i, [sum, count]] of next) ground[i] = sum / count;
      edge = [...next.keys()];
    }
  }
}

/** Both kinds are cut from one pair of answers, and the pair is large. */
let last: { key: string; ground: Promise<{ ground: Float32Array; surface: Float32Array }> } | null = null;

export const AHN_PROVIDER: ElevationProvider = {
  id: "ahn",
  // Half a metre is there, but the ground is meshed at four.
  nativeCellM: 2,
  knowsWater: "as nodata",
  maxPixels: 5000,
  minRequestIntervalMs: 0,
  layerFor: (kind) => (kind === "dsm" ? null : kind),
  covers: (bbox) => bbox.minLon >= 3.3 && bbox.maxLon <= 7.3 && bbox.minLat >= 50.7 && bbox.maxLat <= 53.6,
  grid: async (layer, bbox, width, height) => {
    const key = JSON.stringify([bbox, width, height]);
    if (last?.key !== key) {
      const both = async () => {
        const [ground, surface] = await Promise.all([coverage("dtm", bbox, width, height), coverage("dsm", bbox, width, height)]);
        fillHoles(ground, surface, width, height);
        return { ground, surface };
      };
      last = { key, ground: both() };
    }
    const { ground, surface } = await last.ground;
    return layer === "dtm" ? ground.map((height) => Math.max(DRY_M, height)) : surface.map((top, i) => top - ground[i]);
  },
};
