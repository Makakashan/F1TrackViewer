/**
 * Ground settled on the lap's own heights. Where only a 30 m raster exists it is metres off along a
 * flat road, and the cars' own positions are not: `scripts/lap-heights/<circuitId>.json` holds them.
 */

import { readFile } from "node:fs/promises";
import { join } from "node:path";

import type { ScenePlane } from "./plane";
import { bboxSizeMeters, type Raster } from "./raster";

const HEIGHTS_DIR = join(new URL("../..", import.meta.url).pathname, "scripts", "lap-heights");

interface LapHeights {
  source: string;
  /** Evenly round the lap from the centreline's first point, over any one level. */
  heights: number[];
}

/** Fine enough that the road's shelf is not wider than the road. */
const CELL_M = 10;
/** The raster sees roofs and tree tops as ground, and its real detail is no finer than this. */
const SMOOTH_M = 40;
/** How far off the lap the correction has fallen to half. */
const HOLD_M = 250;
/** Nearer than this a height is the lap's own. */
const NEAR_M = 12;

export async function loadLapHeights(circuitId: string): Promise<LapHeights | null> {
  try {
    return JSON.parse(await readFile(join(HEIGHTS_DIR, `${circuitId}.json`), "utf8")) as LapHeights;
  } catch {
    return null;
  }
}

const median = (values: number[]) => values.slice().sort((a, b) => a - b)[values.length >> 1];

/** The raster's cells averaged over `radiusM`, nodata left out. */
function smoothed({ data, header }: Raster, radiusM: number): Float32Array {
  const { width, height, pixelSizeM } = header;
  const pass = (source: Float32Array, step: number, cellM: number) => {
    const reach = Math.ceil((2 * radiusM) / cellM);
    const weights = Array.from({ length: 2 * reach + 1 }, (_, i) => Math.exp(-0.5 * (((i - reach) * cellM) / radiusM) ** 2));
    return source.map((own, i) => {
      if (Number.isNaN(own)) return own;
      const at = step === 1 ? i % width : Math.floor(i / width);
      const last = step === 1 ? width : height;
      let [sum, total] = [0, 0];
      for (let k = -reach; k <= reach; k++) {
        if (at + k < 0 || at + k >= last) continue;
        const value = source[i + k * step];
        if (Number.isNaN(value)) continue;
        sum += value * weights[k + reach];
        total += weights[k + reach];
      }
      return sum / total;
    });
  };
  return pass(pass(data, 1, pixelSizeM.x), width, pixelSizeM.y);
}

/** The same ground on a finer grid, brought to the lap's heights and let go away from it. */
export function settleOnLap(dtm: Raster, coords: [number, number][], plane: ScenePlane, { heights }: LapHeights): Raster {
  const { bbox, width: coarseW, height: coarseH } = dtm.header;
  const size = bboxSizeMeters(bbox);
  const width = Math.ceil(size.width / CELL_M);
  const height = Math.ceil(size.height / CELL_M);
  const ground = smoothed(dtm, SMOOTH_M);

  /** Between cell centres; nodata where any corner has none. */
  const groundAt = (u: number, v: number) => {
    const col = Math.min(coarseW - 1.001, Math.max(0, u * (coarseW - 1)));
    const row = Math.min(coarseH - 1.001, Math.max(0, v * (coarseH - 1)));
    const [c, r] = [Math.floor(col), Math.floor(row)];
    const [tc, tr] = [col - c, row - r];
    const at = (dr: number, dc: number) => ground[(r + dr) * coarseW + c + dc];
    return (at(0, 0) * (1 - tc) + at(0, 1) * tc) * (1 - tr) + (at(1, 0) * (1 - tc) + at(1, 1) * tc) * tr;
  };

  // The lap, a point to a height.
  const line = coords.map(([lon, lat]) => ({ x: plane.x(lon), z: plane.z(lat) }));
  const along = [0];
  for (let i = 1; i < line.length; i++) along.push(along[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z));
  const lap = along[along.length - 1];
  let leg = 1;
  const points = heights.map((lapY, i) => {
    const s = (i / heights.length) * lap;
    while (leg < line.length - 1 && along[leg] < s) leg++;
    const t = (s - along[leg - 1]) / (along[leg] - along[leg - 1] || 1);
    const [a, b] = [line[leg - 1], line[leg]];
    const [x, z] = [a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t];
    const y = groundAt((plane.lon(x) - bbox.minLon) / (bbox.maxLon - bbox.minLon), (bbox.maxLat - plane.lat(z)) / (bbox.maxLat - bbox.minLat));
    return { x, z, off: lapY - y };
  });
  const level = median(points.map(({ off }) => off).filter(Number.isFinite));
  const known = points.filter(({ off }) => Number.isFinite(off)).map(({ x, z, off }) => ({ x, z, off: off - level }));

  const data = new Float32Array(width * height);
  for (let row = 0; row < height; row++) {
    const v = row / (height - 1);
    const z = plane.z(bbox.maxLat - v * (bbox.maxLat - bbox.minLat));
    for (let col = 0; col < width; col++) {
      const u = col / (width - 1);
      const x = plane.x(bbox.minLon + u * (bbox.maxLon - bbox.minLon));
      let [sum, total, nearest] = [0, 0, Infinity];
      for (const point of known) {
        const squared = (point.x - x) ** 2 + (point.z - z) ** 2;
        const weight = 1 / (squared + NEAR_M ** 2) ** 2;
        sum += point.off * weight;
        total += weight;
        nearest = Math.min(nearest, squared);
      }
      data[row * width + col] = groundAt(u, v) + (sum / total) / (1 + nearest / HOLD_M ** 2);
    }
  }
  const valid = data.reduce((n, value) => n + (Number.isNaN(value) ? 0 : 1), 0);
  return {
    header: {
      ...dtm.header, width, height, nativeCellM: CELL_M, validCount: valid, nodataCount: data.length - valid,
      pixelSizeM: { x: size.width / width, y: size.height / height },
    },
    data,
  };
}
