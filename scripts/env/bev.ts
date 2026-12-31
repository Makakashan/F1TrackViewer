/**
 * Austria's laser scan (© BEV, CC BY 4.0): a metre of ground and surface in squares of 50 km, one picture
 * each, renewed every year at one address per reference date.
 */

import { cogModels } from "./cog-heights";
import type { ElevationProvider } from "./raster";

/** The square round Spielberg, by its south-west corner; no other circuit here is in Austria. */
const [NORTH, EAST] = [2_650_000, 4_650_000];
const SIDE_M = 50_001;
const DATE = "20250915";
const file = (model: "DTM" | "DSM") =>
  `https://data.bev.gv.at/download/ALS/${model}/${DATE}/ALS_${model}_CRS3035RES50000mN${NORTH}E${EAST}.tif`;

const RAD = Math.PI / 180;
/** Europe's equal-area projection (EPSG:3035): Snyder's oblique azimuthal on GRS 80. */
const [A, E2] = [6378137, 0.00669438002290079];
const E = Math.sqrt(E2);
const [LAT_0, LON_0, FALSE_EAST, FALSE_NORTH] = [52 * RAD, 10 * RAD, 4_321_000, 3_210_000];
const q = (lat: number) => {
  const sin = Math.sin(lat);
  return (1 - E2) * (sin / (1 - E2 * sin * sin) - Math.log((1 - E * sin) / (1 + E * sin)) / (2 * E));
};
const POLE = q(Math.PI / 2);
const RADIUS = A * Math.sqrt(POLE / 2);
const BETA_0 = Math.asin(q(LAT_0) / POLE);
const STRETCH = (A * Math.cos(LAT_0)) / Math.sqrt(1 - E2 * Math.sin(LAT_0) ** 2) / (RADIUS * Math.cos(BETA_0));

export function toEuropeEqualArea(lon: number, lat: number): [number, number] {
  const beta = Math.asin(q(lat * RAD) / POLE);
  const turn = lon * RAD - LON_0;
  const b = RADIUS * Math.sqrt(2 / (1 + Math.sin(BETA_0) * Math.sin(beta) + Math.cos(BETA_0) * Math.cos(beta) * Math.cos(turn)));
  return [
    FALSE_EAST + b * STRETCH * Math.cos(beta) * Math.sin(turn),
    FALSE_NORTH + (b / STRETCH) * (Math.cos(BETA_0) * Math.sin(beta) - Math.sin(BETA_0) * Math.cos(beta) * Math.cos(turn)),
  ];
}

const models = cogModels({ sideM: SIDE_M, coarsest: 16, lowestM: -500, project: toEuropeEqualArea });

export const BEV_PROVIDER: ElevationProvider = {
  id: "bev",
  // A metre is there, but the ground is meshed at four.
  nativeCellM: 2,
  maxPixels: 6000,
  minRequestIntervalMs: 0,
  layerFor: (kind) => (kind === "dsm" ? null : kind),
  covers: ({ minLon, maxLon, minLat, maxLat }) =>
    [[minLon, minLat], [minLon, maxLat], [maxLon, minLat], [maxLon, maxLat]].every(([lon, lat]) => {
      const [x, y] = toEuropeEqualArea(lon, lat);
      return x > EAST && x < EAST + SIDE_M && y > NORTH && y < NORTH + SIDE_M;
    }),
  grid: async (layer, bbox, width, height) => {
    const ground = await models(file("DTM"), bbox, width, height);
    if (layer === "dtm") return ground;
    const surface = await models(file("DSM"), bbox, width, height);
    return surface.map((top, i) => top - ground[i]);
  },
};
