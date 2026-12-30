/**
 * The ground as Sentinel-2 saw it on one clear day, 10 m to a pixel: free and open data,
 * read a few squares at a time from the public archive on AWS.
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { openCog } from "./cog";

const CACHE_DIR = join(new URL("../..", import.meta.url).pathname, "data", "cache", "sentinel");
const BASE = "https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs";
/** Red, green and blue. */
const BANDS = ["B04", "B03", "B02"];
const PIXEL_M = 10;
/** The reflectance that is white, in the file's own ten-thousandths. */
const WHITE = 8000;

/** Longitude and latitude to the metres of a UTM zone (Snyder, series to 1 cm at 10 km). */
export function toUtm(lon: number, lat: number, zone: number): [number, number] {
  const a = 6378137;
  const e2 = 0.00669437999014;
  const ep2 = e2 / (1 - e2);
  const phi = (lat * Math.PI) / 180;
  const n = a / Math.sqrt(1 - e2 * Math.sin(phi) ** 2);
  const t = Math.tan(phi) ** 2;
  const c = ep2 * Math.cos(phi) ** 2;
  const s = ((lon - (zone * 6 - 183)) * Math.PI * Math.cos(phi)) / 180;
  const meridian =
    a
    * ((1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256) * phi
      - ((3 * e2) / 8 + (3 * e2 ** 2) / 32 + (45 * e2 ** 3) / 1024) * Math.sin(2 * phi)
      + ((15 * e2 ** 2) / 256 + (45 * e2 ** 3) / 1024) * Math.sin(4 * phi)
      - ((35 * e2 ** 3) / 3072) * Math.sin(6 * phi));
  const east = n * (s + ((1 - t + c) * s ** 3) / 6);
  const north = meridian + n * Math.tan(phi) * (s ** 2 / 2 + ((5 - t + 9 * c + 4 * c ** 2) * s ** 4) / 24);
  return [500_000 + 0.9996 * east, 0.9996 * north + (lat < 0 ? 10_000_000 : 0)];
}

/**
 * A scene round a point, `reachM` each way, as a sampler of its colour in sRGB, 0 to 255.
 * `scene` is its folder in the archive: `39/R/VJ/2025/2/S2B_39RVJ_20250202_0_L2A`. Of several,
 * from one pass over one zone, the next fills what lies past the edge of those before it.
 */
export async function loadSatellite(scene: string | string[], lon: number, lat: number, reachM: number) {
  const scenes = [scene].flat();
  const zone = Number.parseInt(scenes[0], 10);
  const [east, north] = toUtm(lon, lat, zone);
  // A margin for the zone's grid being turned a little against true north.
  const half = Math.ceil((reachM * 1.05) / PIXEL_M);
  const side = 2 * half;
  const left = Math.round(east / PIXEL_M) - half;
  const top = Math.round(north / PIXEL_M) + half;

  const read = async (name: string, band: string) => {
    const path = join(CACHE_DIR, `${name.split("/").pop()}-${band}-${left}-${top}-${side}.bin`);
    const cached = await readFile(path).catch(() => null);
    if (cached) return cached;
    const cog = await openCog(`${BASE}/${name}/${band}.tif`);
    const [fromCol, fromRow] = [left - cog.corner[0] / PIXEL_M, cog.corner[1] / PIXEL_M - top].map(Math.round);
    const across = Math.ceil(cog.side / cog.blockSide);
    const span = (from: number) => {
      const first = Math.floor(Math.max(0, from) / cog.blockSide);
      const last = Math.floor(Math.min(cog.side - 1, from + side - 1) / cog.blockSide);
      return Array.from({ length: last - first + 1 }, (_, i) => first + i);
    };
    const pixels = Buffer.alloc(side * side * 2);
    const cells = span(fromRow).flatMap((r) => span(fromCol).map((c) => [r, c]));
    await Promise.all(
      cells.map(async ([r, c]) => {
        const block = await cog.block(r * across + c);
        for (let row = 0; row < cog.blockSide; row++) {
          const y = r * cog.blockSide + row - fromRow;
          if (y < 0 || y >= side) continue;
          const x = c * cog.blockSide - fromCol;
          const [a, b] = [Math.max(0, x), Math.min(side, x + cog.blockSide)];
          block.copy(pixels, (y * side + a) * 2, (row * cog.blockSide + a - x) * 2, (row * cog.blockSide + b - x) * 2);
        }
      }),
    );
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(path, pixels);
    return pixels;
  };
  const bands = await Promise.all(
    BANDS.map(async (band) => {
      const [pixels, ...others] = await Promise.all(scenes.map((name) => read(name, band)));
      for (const other of others) {
        for (let at = 0; at < pixels.length; at += 2) if (!pixels.readUInt16LE(at)) other.copy(pixels, at, at, at + 2);
      }
      return pixels;
    }),
  );

  return (lonAt: number, latAt: number): number[] => {
    const [e, n] = toUtm(lonAt, latAt, zone);
    const place = (value: number) => Math.min(side - 1.001, Math.max(0, value - 0.5));
    const [x, y] = [place(e / PIXEL_M - left), place(top - n / PIXEL_M)];
    const [c, r] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [x - c, y - r];
    return bands.map((band) => {
      const at = (dr: number, dc: number) => band.readUInt16LE(((r + dr) * side + c + dc) * 2);
      const light = (at(0, 0) * (1 - u) + at(0, 1) * u) * (1 - v) + (at(1, 0) * (1 - u) + at(1, 1) * u) * v;
      return 255 * Math.min(1, light / WHITE) ** (1 / 2.2);
    });
  };
}
