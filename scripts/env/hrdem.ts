/**
 * Canada's height model (HRDEM mosaic, Open Government Licence – Canada): a metre of LiDAR, ground and
 * surface, as one picture of 500 km a side. Its water is level ground, at whatever height it stood that day.
 */

import { openCog, type Cog } from "./cog";
import type { ElevationProvider, RasterBBox } from "./raster";

/** The square round Montreal; no other circuit here is in Canada. */
const SQUARE = "https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-mosaic-1m/9_2-mosaic-1m";
const SIDE_M = 500_000;
/** The mosaic's own mark for no data is -32767. */
const LOWEST_M = -500;
/** Its overviews halve, and past this one a cell is wider than a house. */
const COARSEST = 16;

const RAD = Math.PI / 180;
/** Canada Atlas Lambert (EPSG:3979) on GRS 80: Snyder's conic with two standard parallels. */
const [A, E] = [6378137, Math.sqrt(0.00669438002290079)];
const [LAT_0, LAT_1, LAT_2, LON_0] = [49 * RAD, 49 * RAD, 77 * RAD, -95 * RAD];
const across = (lat: number) => Math.cos(lat) / Math.sqrt(1 - (E * Math.sin(lat)) ** 2);
const along = (lat: number) => Math.tan(Math.PI / 4 - lat / 2) / ((1 - E * Math.sin(lat)) / (1 + E * Math.sin(lat))) ** (E / 2);
const CONE = (Math.log(across(LAT_1)) - Math.log(across(LAT_2))) / (Math.log(along(LAT_1)) - Math.log(along(LAT_2)));
const SCALE = across(LAT_1) / (CONE * along(LAT_1) ** CONE);
const radius = (lat: number) => A * SCALE * along(lat) ** CONE;

export function toAtlasLambert(lon: number, lat: number): [number, number] {
  const [rho, theta] = [radius(lat * RAD), CONE * (lon * RAD - LON_0)];
  return [rho * Math.sin(theta), radius(LAT_0) - rho * Math.cos(theta)];
}

const files = new Map<string, Promise<Cog>>();

async function model(name: "dtm" | "dsm", bbox: RasterBBox, width: number, height: number): Promise<Float32Array> {
  // The finest overview whose cells are no wider than a pixel of what was asked for.
  const pixelM = ((bbox.maxLat - bbox.minLat) * 111_320) / height;
  let cellM = 1;
  while (cellM * 2 <= pixelM && cellM < COARSEST) cellM *= 2;
  const key = `${name}-${cellM}`;
  if (!files.has(key)) files.set(key, openCog(`${SQUARE}-${name}.tif`, SIDE_M / cellM));
  const cog = await files.get(key)!;
  const { blockSide, corner } = cog;
  const blocksAcross = Math.ceil(cog.side / blockSide);

  const cells = new Int32Array(width * height);
  const wanted = new Map<number, number[]>();
  for (let i = 0; i < cells.length; i++) {
    const lon = bbox.minLon + ((bbox.maxLon - bbox.minLon) * ((i % width) + 0.5)) / width;
    const lat = bbox.maxLat - ((bbox.maxLat - bbox.minLat) * (Math.floor(i / width) + 0.5)) / height;
    const [x, y] = toAtlasLambert(lon, lat);
    const [col, row] = [Math.floor((x - corner[0]) / cellM), Math.floor((corner[1] - y) / cellM)];
    cells[i] = (row % blockSide) * blockSide + (col % blockSide);
    const index = Math.floor(row / blockSide) * blocksAcross + Math.floor(col / blockSide);
    if (!wanted.has(index)) wanted.set(index, []);
    wanted.get(index)!.push(i);
  }
  const heights = new Float32Array(width * height);
  // A few at a time: the archive is a public one.
  const queue = [...wanted];
  const work = async () => {
    for (let next = queue.pop(); next; next = queue.pop()) {
      const [index, pixels] = next;
      const block = await cog.block(index);
      for (const i of pixels) {
        const value = block.readFloatLE(cells[i] * 4);
        heights[i] = value > LOWEST_M ? value : Number.NaN;
      }
    }
  };
  await Promise.all(Array.from({ length: 6 }, work));
  return heights;
}

export const HRDEM_PROVIDER: ElevationProvider = {
  id: "hrdem",
  // A metre is there, but the ground is meshed at four.
  nativeCellM: 2,
  knowsWater: "as ground",
  maxPixels: 6000,
  minRequestIntervalMs: 0,
  layerFor: (kind) => (kind === "dsm" ? null : kind),
  covers: (bbox) => bbox.minLon >= -74.5 && bbox.maxLon <= -72.5 && bbox.minLat >= 45.1 && bbox.maxLat <= 46,
  grid: async (layer, bbox, width, height) => {
    const ground = await model("dtm", bbox, width, height);
    if (layer === "dtm") return ground;
    const surface = await model("dsm", bbox, width, height);
    return surface.map((top, i) => top - ground[i]);
  },
};
