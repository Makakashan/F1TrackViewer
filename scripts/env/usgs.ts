/**
 * The United States' height model (USGS 3DEP, public domain): bare ground at a metre where LiDAR has flown.
 * There is no surface model, so roofs and trees come from elsewhere.
 */

import type { ElevationProvider, RasterBBox } from "./raster";

const SERVICE = "https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage";
/** Past this a cell holds the service's nodata, which is the lowest float there is. */
const LOWEST_M = -500;

/** The service fails on a picture much larger than this a side. */
const TILE_PX = 2000;

async function tile(bbox: RasterBBox, width: number, height: number): Promise<Float32Array> {
  const params = new URLSearchParams({
    bbox: [bbox.minLon, bbox.minLat, bbox.maxLon, bbox.maxLat].join(","),
    bboxSR: "4326",
    imageSR: "4326",
    size: `${width},${height}`,
    // Left to itself the service widens the window until its pixels are square in degrees.
    adjustAspectRatio: "false",
    pixelType: "F32",
    interpolation: "RSP_BilinearInterpolation",
    format: "bsq",
    f: "image",
  });
  const ask = () => fetch(`${SERVICE}?${params}`, { headers: { "User-Agent": "circuit-bake/1.0" } });
  let res = await ask();
  // Its gateway gives up on a slow answer, which is ready a moment later.
  if (res.status > 500) res = await ask();
  if (!res.ok) throw new Error(`usgs: HTTP ${res.status}`);
  const bytes = await res.arrayBuffer();
  // The heights, and behind them a bit a cell saying which are there.
  const size = width * height * 4;
  if (bytes.byteLength < size) throw new Error(`usgs: ${new TextDecoder().decode(bytes.slice(0, 200))}`);
  return new Float32Array(bytes, 0, width * height).map((value) => (value > LOWEST_M ? value : Number.NaN));
}

async function ground(bbox: RasterBBox, width: number, height: number): Promise<Float32Array> {
  const heights = new Float32Array(width * height);
  const lon = (col: number) => bbox.minLon + ((bbox.maxLon - bbox.minLon) * col) / width;
  const lat = (row: number) => bbox.maxLat - ((bbox.maxLat - bbox.minLat) * row) / height;
  for (let top = 0; top < height; top += TILE_PX) {
    for (let left = 0; left < width; left += TILE_PX) {
      const [right, bottom] = [Math.min(width, left + TILE_PX), Math.min(height, top + TILE_PX)];
      const across = right - left;
      const part = await tile({ minLon: lon(left), minLat: lat(bottom), maxLon: lon(right), maxLat: lat(top) }, across, bottom - top);
      for (let row = top; row < bottom; row++) heights.set(part.subarray((row - top) * across, (row - top + 1) * across), row * width + left);
    }
  }
  return heights;
}

export const USGS_PROVIDER: ElevationProvider = {
  id: "usgs-3dep",
  // A metre is there, but the ground is meshed at four.
  nativeCellM: 2,
  knowsWater: "as nodata",
  maxPixels: 4000,
  minRequestIntervalMs: 500,
  layerFor: (kind) => (kind === "dtm" ? "3DEPElevation" : null),
  // The mainland up to the 44th parallel, short of Montreal.
  covers: (bbox) => bbox.minLon >= -125 && bbox.maxLon <= -66.5 && bbox.minLat >= 24.4 && bbox.maxLat <= 44,
  grid: (_layer, bbox, width, height) => ground(bbox, width, height),
};
