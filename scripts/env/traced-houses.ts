/**
 * Houses traced off satellite pictures by Microsoft, for towns the map has next to none of:
 * https://github.com/microsoft/GlobalMLBuildingFootprints, under the ODbL as the map is.
 */

import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { createGunzip } from "node:zlib";

import { cachedLayer, type BuildingWay } from "./overpass";
import { pointInPolygon } from "./overrides";
import type { RasterBBox } from "./raster";

const INDEX = "https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv";
const TILE_ZOOM = 9;
const HEADERS = { "User-Agent": "circuit-bake/1.0" };

/** The set's own name for the square of the web map a point lies in. */
export function quadkeyOf(lon: number, lat: number, zoom = TILE_ZOOM): string {
  const size = 2 ** zoom;
  const x = Math.floor(((lon + 180) / 360) * size);
  const y = Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * size);
  return Array.from({ length: zoom }, (_, i) => {
    const bit = zoom - 1 - i;
    return ((x >> bit) & 1) + 2 * ((y >> bit) & 1);
  }).join("");
}

const middleOf = (ring: [number, number][]): [number, number] =>
  [0, 1].map((axis) => ring.reduce((sum, point) => sum + point[axis], 0) / ring.length) as [number, number];

/** Those the map has already, by either's middle lying in the other, are left to the map. */
export function unmapped(traced: BuildingWay[], mapped: BuildingWay[]): BuildingWay[] {
  const known = mapped.map(({ footprint }) => ({ footprint, middle: middleOf(footprint) }));
  return traced.filter(({ footprint }) => {
    const middle = middleOf(footprint);
    return !known.some((house) =>
      Math.abs(house.middle[0] - middle[0]) < 0.002 && Math.abs(house.middle[1] - middle[1]) < 0.002 &&
      (pointInPolygon(...middle, house.footprint) || pointInPolygon(...house.middle, footprint)));
  });
}

/** `region` as the set spells the country. */
export async function fetchTracedHouses(name: string, region: string, bbox: RasterBBox, refresh = false): Promise<BuildingWay[]> {
  return cachedLayer(`${name}-traced`, refresh, async () => {
    const keys = new Set([bbox.minLon, bbox.maxLon].flatMap((lon) => [bbox.minLat, bbox.maxLat].map((lat) => quadkeyOf(lon, lat))));
    const index = await (await fetch(INDEX, { headers: HEADERS })).text();
    const files = index.split("\n").map((line) => line.split(",")).filter(([place, key]) => place === region && keys.has(key));
    const houses: BuildingWay[] = [];
    for (const [, , url] of files) {
      const answer = await fetch(url, { headers: HEADERS });
      if (!answer.ok || !answer.body) throw new Error(`traced houses: ${answer.status} for ${url}`);
      const lines = createInterface({ input: Readable.fromWeb(answer.body as never).pipe(createGunzip()) });
      for await (const line of lines) {
        if (!line.startsWith("{")) continue;
        const ring = (JSON.parse(line) as { geometry: { coordinates: [number, number][][] } }).geometry.coordinates[0];
        const [lon, lat] = ring[0];
        if (lon < bbox.minLon || lon > bbox.maxLon || lat < bbox.minLat || lat > bbox.maxLat) continue;
        // Named by where it stands: the set numbers nothing.
        houses.push({ id: `traced/${lon.toFixed(5)},${lat.toFixed(5)}`, footprint: ring.map(([x, y]) => [+x.toFixed(6), +y.toFixed(6)]), tags: {} });
      }
    }
    return houses;
  });
}
