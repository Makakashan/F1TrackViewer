/** Where the ground between houses is planted: nobody maps a villa's garden, nor calls it anything but a yard. */

import sharp from "sharp";

import { DistanceField, type Point } from "./distance-field";
import { isSea, landCoverAt } from "./land-cover";
import type { BuildingWay, StreetWay } from "./overpass";
import type { ScenePlane } from "./plane";

export interface Area {
  minX: number;
  minZ: number;
  widthM: number;
  depthM: number;
}

/** With more than this of the ground under roofs and roads, of what lies this far about, it is town and not gardens. */
export const TOWN = { share: 0.42, spreadM: 25 };
/** And gardens have at least this much known green this far about, and at most this much sea: beaches and quays do not. */
const ABOUT = { green: 0.2, sea: 0.1, spreadM: 45 };
/** Gardens are read in squares this large. */
const CELL_M = 8;

/** How much of the ground round each square is under a roof or a road, of 255. */
export function sealedShare(
  { minX, minZ, widthM, depthM }: Area,
  cellM: number,
  spreadM: number,
  plane: ScenePlane,
  houses: BuildingWay[],
  streets: StreetWay[],
): Promise<Buffer> {
  const path = (points: [number, number][]) =>
    `M${points.map(([lon, lat]) => `${((plane.x(lon) - minX) / cellM).toFixed(2)},${((plane.z(lat) - minZ) / cellM).toFixed(2)}`).join("L")}`;
  const roofs = houses.map(({ footprint }) => `${path(footprint)}Z`).join("");
  const lanes = streets
    .filter(({ area }) => !area)
    .map(({ points, lanes }) => `<path d="${path(points)}" stroke-width="${(lanes / cellM).toFixed(2)}"/>`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(widthM / cellM)}" height="${Math.ceil(depthM / cellM)}"><rect width="100%" height="100%"/><path d="${roofs}" fill="#fff"/><g fill="none" stroke="#fff">${lanes.join("")}</g></svg>`;
  return sharp(Buffer.from(svg), { unlimited: true }).blur(spreadM / cellM).extractChannel(0).raw().toBuffer();
}

/**
 * Makes gardens of the bare ground in among the lawns, where houses stand apart.
 */
export async function plantGardens(
  lawns: DistanceField,
  area: Area,
  plane: ScenePlane,
  houses: BuildingWay[],
  streets: StreetWay[],
  /** Paving somebody did map, which stays. */
  paved: DistanceField,
  /** The lap: what lies beside it is surveyed, and stays too. */
  lap: Point[],
  lapClearM: number,
): Promise<void> {
  const { width, height } = lawns;
  const [cols, rows] = [Math.ceil(area.widthM / CELL_M), Math.ceil(area.depthM / CELL_M)];
  const squares = { width: cols, height: rows, channels: 1 as const };
  const green = await sharp(Buffer.from(lawns.values.map((metres) => (metres > 0 ? 255 : 0))), { raw: { ...squares, width, height } })
    .resize(cols, rows, { fit: "fill" })
    .blur(ABOUT.spreadM / CELL_M)
    .extractChannel(0)
    .raw()
    .toBuffer();
  const water = Buffer.alloc(cols * rows);
  for (let i = 0; i < water.length; i++) {
    const [x, z] = [area.minX + ((i % cols) + 0.5) * CELL_M, area.minZ + (Math.floor(i / cols) + 0.5) * CELL_M];
    if (isSea(await landCoverAt(plane.lon(x), plane.lat(z)))) water[i] = 255;
  }
  const sea = await sharp(water, { raw: squares }).blur(ABOUT.spreadM / CELL_M).extractChannel(0).raw().toBuffer();
  const sealed = await sealedShare(area, CELL_M, TOWN.spreadM, plane, houses, streets);
  const room = green.map((share, i) => {
    const spare = Math.min(TOWN.share * 255 - sealed[i], share - ABOUT.green * 255, ABOUT.sea * 255 - sea[i]);
    return 128 + Math.max(-128, Math.min(127, spare));
  });
  const planted = await sharp(room, { raw: squares })
    .resize(width, height, { fit: "fill", kernel: "cubic" })
    .extractChannel(0)
    .raw()
    .toBuffer();
  const beside = new DistanceField(width, height, { x: area.minX, z: area.minZ }, area.widthM / width, lawns.rangeM, area.depthM / height);
  beside.line(lap, 2 * lapClearM);
  // Across a straight edge of a town the share climbs this fast, in metres to a level.
  const slopeM = (TOWN.spreadM * Math.sqrt(2 * Math.PI)) / 255;
  for (let i = 0; i < planted.length; i++) {
    const inside = Math.min((planted[i] - 128) * slopeM, -paved.values[i], -beside.values[i], lawns.rangeM);
    lawns.values[i] = Math.max(lawns.values[i], inside);
  }
}
