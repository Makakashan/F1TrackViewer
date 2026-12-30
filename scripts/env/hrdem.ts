/**
 * Canada's height model (HRDEM mosaic, Open Government Licence – Canada): a metre of LiDAR, ground and
 * surface, as one picture of 500 km a side. Its water is level ground, at whatever height it stood that day.
 */

import { cogModels } from "./cog-heights";
import type { ElevationProvider } from "./raster";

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

const models = cogModels({ sideM: SIDE_M, coarsest: COARSEST, lowestM: LOWEST_M, project: toAtlasLambert });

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
    const ground = await models(`${SQUARE}-dtm.tif`, bbox, width, height);
    if (layer === "dtm") return ground;
    const surface = await models(`${SQUARE}-dsm.tif`, bbox, width, height);
    return surface.map((top, i) => top - ground[i]);
  },
};
