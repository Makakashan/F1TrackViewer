/**
 * The town past the block, drawn as the block is: the satellite's ten metres to a pixel do for the
 * horizon, but beside the model they are a smear. Ground cut out of distance maps, houses as boxes.
 */

import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

import type { Outskirts } from "../../src/lib/env/city-loader";
import { fromOverpass } from "./buildings";
import { DistanceField } from "./distance-field";
import { COVER, isSea, landCoverAt } from "./land-cover";
import { sealedShare, TOWN, type Area } from "./gardens";
import { drawnStreets } from "./ground-map";
import type { BuildingWay, StreetWay } from "./overpass";
import type { ScenePlane } from "./plane";

/** How far past the block the ground is drawn, and how far the houses stand. */
const GROUND_M = 2300;
export const HOUSES_M = 2500;
/** What covers the ground comes coarse; a lane is two texels of the roads' map, one channel of its own. */
const COVER_PX = 1024;
const ROADS_PX = 4096;
const RANGE_M = 8;
/** The cover comes in squares this large. */
const COVER_M = 20;
/** How many of them its outline is smoothed over: the shore's teeth show more than a wood's. */
const SMOOTH = { green: 0.8, sea: 1.8 };
/** A narrower road falls between the texels. */
const ROAD_MIN_M = 4.5;
/**
 * The satellite calls a villa's garden built-up as it does a square. How much of the ground round
 * about is under roofs and roads tells them apart: above `TOWN` it is paved from wall to wall.
 * Below `from` there is no house at all, and it stays bare if it is as wide as a quarry.
 */
const GARDENS = { from: 0.03, quarryM: 50 };
/**
 * Over a shallow bed the water sends back more green than red, by this many levels of 255 from the
 * open sea to a beach. Off rocks the shoal is narrower than the satellite's pixel, and is drawn this
 * wide. Past `beachM` what is pale is a yacht at anchor. A harbour is dredged and has none: water is open within reach of some that lies `offM` out.
 */
const SHOAL = { deep: 19, beach: 42, beachM: 260, rocksM: 45, atRocks: 0.75, offM: 200, reachM: 260 };
/** Sheds are not worth a box. */
const SHED_M2 = 45;
/** Under this a tiled roof is likelier than a flat one. */
const COTTAGE_M2 = 260;

export interface OutskirtsPaint {
  /** What houses are roofed with, the small ones' first, and what their walls are. */
  roofs: { small: string[]; large: string[] };
  walls: string[];
  /** Metres tall, least and most, where nobody tagged it: most of a town. */
  untaggedM: { small: [number, number]; large: [number, number] };
  /** Green between houses that stand apart, not bare ground. */
  hasGardens: boolean;
}

export interface Shoals {
  /** The satellite's colour of a place. */
  seenAt: (lon: number, lat: number) => number[];
  /** Whether the block as it is drawn has water there. */
  isBlockWet: (x: number, z: number) => boolean;
}

/** Roughly how far each texel is from the nearest that is `at`, in texels. */
function distanceFrom(at: (i: number) => boolean, width: number, height: number): Float32Array {
  const away = Float32Array.from({ length: width * height }, (_, i) => (at(i) ? 0 : Infinity));
  const near = (i: number, col: number, step: number) => {
    const row = i - step * width;
    const beside = col > 0 && col < width - 1;
    const back = step > 0 ? col > 0 : col < width - 1;
    away[i] = Math.min(
      away[i],
      back ? away[i - step] + 1 : Infinity,
      (away[row] ?? Infinity) + 1,
      beside ? (away[row - 1] ?? Infinity) + Math.SQRT2 : Infinity,
      beside ? (away[row + 1] ?? Infinity) + Math.SQRT2 : Infinity,
    );
  };
  for (let i = 0; i < away.length; i++) near(i, i % width, 1);
  for (let i = away.length - 1; i >= 0; i--) near(i, i % width, -1);
  return away;
}

export async function bakeOutskirts(
  outDir: string,
  plane: ScenePlane,
  paint: OutskirtsPaint,
  block: Area,
  roads: StreetWay[],
  houses: BuildingWay[],
  /** Where its sea has shoals to show. */
  shoals?: Shoals,
): Promise<Outskirts> {
  const minX = block.minX - GROUND_M;
  const minZ = block.minZ - GROUND_M;
  const [widthM, depthM] = [block.widthM + 2 * GROUND_M, block.depthM + 2 * GROUND_M];
  const sized = (longest: number) => {
    const scale = longest / Math.max(widthM, depthM);
    return [Math.round(widthM * scale), Math.round(depthM * scale)];
  };
  const [width, height] = sized(COVER_PX);
  const streets = drawnStreets(roads, [], plane);

  const [cols, rows] = [Math.ceil(widthM / COVER_M), Math.ceil(depthM / COVER_M)];
  const squares = { width: cols, height: rows, channels: 1 as const };
  const cover: number[] = [];
  for (let i = 0; i < cols * rows; i++) {
    const [x, z] = [minX + ((i % cols) + 0.5) * COVER_M, minZ + (Math.floor(i / cols) + 0.5) * COVER_M];
    cover.push(await landCoverAt(plane.lon(x), plane.lat(z)));
  }

  const sealed = await sealedShare({ minX, minZ, widthM, depthM }, COVER_M, TOWN.spreadM, plane, houses, streets);
  const builtUp = await sharp(Buffer.from(cover.map((kind) => (kind === COVER.built ? 255 : 0))), { raw: squares })
    .blur(GARDENS.quarryM / COVER_M)
    .extractChannel(0)
    .raw()
    .toBuffer();
  const isGarden = (i: number) =>
    paint.hasGardens &&
    cover[i] === COVER.built &&
    sealed[i] < TOWN.share * 255 &&
    (sealed[i] > GARDENS.from * 255 || builtUp[i] < 128);

  /** Where `covers` holds of a square, as a distance to its outline. */
  const coverField = async (covers: (i: number) => boolean, blur: number): Promise<Float32Array> => {
    const smooth = await sharp(Buffer.from(cover.map((_, i) => (covers(i) ? 255 : 0))), { raw: squares })
      .blur(blur)
      .resize(width, height, { fit: "fill", kernel: "cubic" })
      .extractChannel(0)
      .raw()
      .toBuffer();
    // Across a straight edge a blur this wide climbs this fast at the middle.
    const slopeM = blur * COVER_M * Math.sqrt(2 * Math.PI);
    return Float32Array.from(smooth, (value) => (value / 255 - 0.5) * slopeM);
  };
  const greens = [COVER.trees, COVER.scrub, COVER.grass, COVER.crops];
  const green = await coverField((i) => greens.includes(cover[i]) || isGarden(i), SMOOTH.green);
  const sea = await coverField((i) => isSea(cover[i]), SMOOTH.sea);

  /** How shallow the sea is at each texel, of 255. */
  const shoalsOf = ({ seenAt, isBlockWet }: Shoals): Promise<Buffer> => {
    const texelM = widthM / width;
    const place = (i: number) => [minX + ((i % width) + 0.5) * texelM, minZ + (Math.floor(i / width) + 0.5) * texelM];
    const wet = Uint8Array.from(sea, (metres, i) => {
      const [x, z] = place(i);
      const inBlock = x > block.minX && x < block.minX + block.widthM && z > block.minZ && z < block.minZ + block.depthM;
      return Number(inBlock ? isBlockWet(x, z) : metres > 0);
    });
    const offShore = distanceFrom((i) => !wet[i], width, height);
    const offOpen = distanceFrom((i) => offShore[i] * texelM > SHOAL.offM, width, height);
    const shares = Buffer.alloc(width * height);
    for (let i = 0; i < shares.length; i++) {
      if (offOpen[i] * texelM > SHOAL.reachM) continue;
      const [x, z] = place(i);
      const [red, light] = seenAt(plane.lon(x), plane.lat(z));
      const outM = offShore[i] * texelM;
      const beach = ((light - red - SHOAL.deep) / (SHOAL.beach - SHOAL.deep)) * Math.max(0, Math.min(1, 2 - (2 * outM) / SHOAL.beachM));
      const rocks = SHOAL.atRocks * (1 - outM / SHOAL.rocksM);
      shares[i] = 255 * Math.min(1, Math.max(0, beach, rocks));
    }
    return sharp(shares, { raw: { width, height, channels: 1 } }).blur(1.6).extractChannel(0).raw().toBuffer();
  };

  const [roadCols, roadRows] = sized(ROADS_PX);
  const field = () => new DistanceField(roadCols, roadRows, { x: minX, z: minZ }, widthM / roadCols, RANGE_M);
  const [tarmac, paved] = [field(), field()];
  for (const { points, lanes: across, area } of streets) {
    const line = points.map(([lon, lat]) => ({ x: plane.x(lon), z: plane.z(lat) }));
    if (!line.some(({ x, z }) => x > minX && x < minX + widthM && z > minZ && z < minZ + depthM)) continue;
    if (area) paved.add([line]);
    else tarmac.line(line, Math.max(ROAD_MIN_M, across));
  }

  const texel = (metres: number) => Math.round(127.5 * (1 + Math.max(-1, Math.min(1, metres / RANGE_M))));
  const save = (file: string, raw: { width: number; height: number; channels: 1 | 3 }, pixels: Uint8Array) =>
    sharp(pixels, { raw }).webp({ lossless: true }).toFile(join(outDir, file));
  const ground = new Uint8Array(width * height * 3);
  const shallow = shoals && (await shoalsOf(shoals));
  for (let i = 0; i < width * height; i++) ground.set([texel(green[i]), texel(-sea[i]), shallow?.[i] ?? 0], i * 3);
  await save("outskirts.webp", { width, height, channels: 3 }, ground);
  const drawn = Uint8Array.from(tarmac.values, (metres, i) => texel(Math.max(metres, paved.values[i])));
  await save("outskirts-roads.webp", { width: roadCols, height: roadRows, channels: 1 }, drawn);

  const isWet = (x: number, z: number) => {
    const [col, row] = [Math.floor(((x - minX) / widthM) * width), Math.floor(((z - minZ) / depthM) * height)];
    return col >= 0 && row >= 0 && col < width && row < height && sea[row * width + col] > 0;
  };
  await writeFile(join(outDir, "outskirts.bin"), new Uint8Array(boxHouses(houses, plane, paint, block, isWet).buffer));
  return {
    minX, minZ, widthM, depthM, rangeM: RANGE_M,
    paint: "outskirts.webp",
    roads: "outskirts-roads.webp",
    houses: "outskirts.bin",
    roofs: [...paint.roofs.small, ...paint.roofs.large],
    walls: paint.walls,
  };
}

/** Each house past the rim as a box: x and z in half metres, its sides and height in decimetres, its turn, its colours. */
export function boxHouses(
  houses: BuildingWay[],
  plane: ScenePlane,
  paint: OutskirtsPaint,
  block: Area,
  isWet: (x: number, z: number) => boolean,
): Int16Array {
  const { small, large } = paint.roofs;
  const boxes: number[] = [];
  fromOverpass(houses).buildings.forEach(({ footprint, height: tagged }, n) => {
    const ring = footprint.map(([lon, lat]) => [plane.x(lon), plane.z(lat)]);
    // The block has every house that lies in it whole; one across the rim is in neither.
    const past = ([x, z]: number[]) =>
      Math.max(block.minX - x, x - block.minX - block.widthM, block.minZ - z, z - block.minZ - block.depthM);
    if (ring.length < 4 || !ring.some((p) => past(p) > 0) || ring.some((p) => past(p) > HOUSES_M)) return;

    let [area, longest, turn] = [0, 0, 0];
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      area += (a[0] * b[1] - b[0] * a[1]) / 2;
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (length > longest) [longest, turn] = [length, Math.atan2(b[1] - a[1], b[0] - a[0])];
    });
    area = Math.abs(area);
    if (area < SHED_M2) return;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const span = (values: number[]) => [Math.min(...values), Math.max(...values)];
    const [u0, u1] = span(ring.map(([x, z]) => x * cos + z * sin));
    const [v0, v1] = span(ring.map(([x, z]) => z * cos - x * sin));
    // An L's box covers its yard too: shrunk, it has the house's own area.
    const fill = Math.sqrt(area / Math.max(1, (u1 - u0) * (v1 - v0)));
    const [u, v] = [(u0 + u1) / 2, (v0 + v1) / 2];
    const [x, z] = [u * cos - v * sin, u * sin + v * cos];
    // On the relief out there it would stand on the seabed.
    if (isWet(x, z)) return;
    const isSmall = area < COTTAGE_M2;
    const kinds = isSmall ? small : large;
    const roof = (isSmall ? 0 : small.length) + ((n * 7 + Math.round(area)) % kinds.length);
    const { height: heightTag, "building:levels": levelsTag } = houses[n].tags;
    const [least, most] = paint.untaggedM[isSmall ? "small" : "large"];
    const height = heightTag || levelsTag ? tagged : least + ((most - least) * ((n * 37) % 100)) / 100;
    boxes.push(
      Math.round(x * 2), Math.round(z * 2),
      Math.round((u1 - u0) * fill * 10), Math.round((v1 - v0) * fill * 10), Math.round(height * 10),
      Math.round(turn * 10_000), roof * 256 + (n * 13) % paint.walls.length,
    );
  });
  return Int16Array.from(boxes);
}
