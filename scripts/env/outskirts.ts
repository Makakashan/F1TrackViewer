/**
 * The town past the block, drawn as the block is: the satellite's ten metres to a pixel do for the
 * horizon, but beside the model they are a smear. Ground cut out of distance maps, houses as boxes.
 */

import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

import type { Outskirts } from "../../src/lib/env/city-loader";
import { fromOverpass } from "./buildings";
import { packTrees, type Tree } from "./canopy";
import { DistanceField } from "./distance-field";
import { COVER, isSea } from "./land-cover";
import { sealedShare, TOWN, type Area } from "./gardens";
import { drawnStreets, type OutskirtsSurvey } from "./ground-map";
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
/** A town's plots, as fine as the block has them. */
const PLOTS_PX = 2048;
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
 * Nor has a mole, land no further than `moleM` from the water on any side: it stands in the deep.
 */
const SHOAL = { deep: 19, beach: 42, beachM: 260, rocksM: 32, atRocks: 0.7, offM: 200, reachM: 260, moleM: 18 };
/** Water lies calm where land stands within `reachM` on most sides of it: from this share of them on, and wholly so at that. */
const SHELTER = { rays: 16, reachM: 600, from: 0.6, whole: 0.88 };
/**
 * No survey reaches past the block, so trees are scattered there as thick as they stand along its
 * inside edge, `rim` to a cell, on what the satellite calls green, and thin out to none: a wood that
 * ends with the block draws its outline. Heights are spread as the block's are, about a middle one.
 */
const TREES = {
  reachM: 750,
  cellM: 11,
  rim: 0.24,
  clumpM: 55,
  offRoadM: 3,
  offHouseM: 3,
  tallM: { middle: 8.1, least: 3.4, most: 17 },
  share: new Map([[COVER.trees, 1.6], [COVER.scrub, 0.9], [COVER.grass, 0.6], [COVER.crops, 0.3], [COVER.built, 0.7]]),
};
/** In open country a wood has an edge, and past the block it is a tree to a patch; the fields between have next to none. */
const COUNTRY = {
  share: new Map([[COVER.trees, 1.3], [COVER.scrub, 0.3], [COVER.grass, 0.05], [COVER.crops, 0.02], [COVER.built, 0.4]]),
  tallM: 12,
  crownM: 8,
};
/** Sheds are not worth a box. */
const SHED_M2 = 45;
const TOWER_M = 35;
/** Numbers to a house in the file. */
const HOUSE_NUMBERS = 7;
/** Under this a tiled roof is likelier than a flat one. */
const COTTAGE_M2 = 260;

export interface OutskirtsPaint {
  /** What houses are roofed with, the small ones' first, and what their walls are. */
  roofs: { small: string[]; large: string[] };
  walls: string[];
  /** Walls of the ones over `TOWER_M`: glass and stone where the town under them is brick. */
  towers?: string[];
  /** Metres tall, least and most, where nobody tagged it: most of a town. */
  untaggedM: { small: [number, number]; large: [number, number] };
  /** The country as Microsoft's set of traced houses spells it, where the map has hardly any. */
  tracedIn?: string;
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

/** How calm each texel of water lies between the land round it, 0 to 1. */
export function shelterOf(wet: Uint8Array, width: number, height: number, reach: number): Float32Array {
  const rays = Array.from({ length: SHELTER.rays }, (_, k) => {
    const angle = (k / SHELTER.rays) * 2 * Math.PI;
    return [Math.cos(angle), Math.sin(angle)];
  });
  const nearLand = distanceFrom((i) => !wet[i], width, height);
  return Float32Array.from(wet, (isWet, i) => {
    if (!isWet || nearLand[i] > reach) return 0;
    const [col, row] = [i % width, Math.floor(i / width)];
    const closed = rays.filter(([right, down]) => {
      for (let step = 1; step <= reach; step++) {
        const [c, r] = [Math.round(col + right * step), Math.round(row + down * step)];
        if (c < 0 || r < 0 || c >= width || r >= height) return false;
        if (!wet[r * width + c]) return true;
      }
      return false;
    }).length;
    return Math.min(1, Math.max(0, (closed / rays.length - SHELTER.from) / (SHELTER.whole - SHELTER.from)));
  });
}

/** What of the scene they cover, the block in the middle of it. */
export const outskirtsOf = (block: Area): Area => ({
  minX: block.minX - GROUND_M,
  minZ: block.minZ - GROUND_M,
  widthM: block.widthM + 2 * GROUND_M,
  depthM: block.depthM + 2 * GROUND_M,
});

export async function bakeOutskirts(
  outDir: string,
  plane: ScenePlane,
  paint: OutskirtsPaint,
  block: Area,
  roads: StreetWay[],
  houses: BuildingWay[],
  coverAt: (x: number, z: number) => Promise<number>,
  { shoals, hasTrees, isCountry, town }: {
    /** Where its sea has shoals to show. */
    shoals?: Shoals;
    hasTrees: boolean;
    /** Fields and woods, not a town. */
    isCountry?: boolean;
    /** A town drawn plot by plot, as its block is. */
    town?: OutskirtsSurvey;
  },
): Promise<Outskirts> {
  const { minX, minZ, widthM, depthM } = outskirtsOf(block);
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
    cover.push(await coverAt(x, z));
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

  /** The sea at each texel: over the middle of 255 how shallow it is, under it how calm. At the middle it is open water. */
  const bedOf = async ({ seenAt, isBlockWet }: Shoals): Promise<Uint8Array> => {
    const texelM = widthM / width;
    const place = (i: number) => [minX + ((i % width) + 0.5) * texelM, minZ + (Math.floor(i / width) + 0.5) * texelM];
    const wet = Uint8Array.from(sea, (metres, i) => {
      const [x, z] = place(i);
      const inBlock = x > block.minX && x < block.minX + block.widthM && z > block.minZ && z < block.minZ + block.depthM;
      return Number(inBlock ? isBlockWet(x, z) : metres > 0);
    });
    const offShore = distanceFrom((i) => !wet[i], width, height);
    const offOpen = distanceFrom((i) => offShore[i] * texelM > SHOAL.offM, width, height);
    const inLand = distanceFrom((i) => !!wet[i], width, height);
    const offMainland = distanceFrom((i) => inLand[i] * texelM > SHOAL.moleM, width, height);
    const shares = Buffer.alloc(width * height);
    for (let i = 0; i < shares.length; i++) {
      if (offOpen[i] * texelM > SHOAL.reachM) continue;
      const [x, z] = place(i);
      const [red, light] = seenAt(plane.lon(x), plane.lat(z));
      const outM = offShore[i] * texelM;
      const beach = ((light - red - SHOAL.deep) / (SHOAL.beach - SHOAL.deep)) * Math.max(0, Math.min(1, 2 - (2 * outM) / SHOAL.beachM));
      const rocks = SHOAL.atRocks * (1 - Math.max(outM, offMainland[i] * texelM - SHOAL.moleM) / SHOAL.rocksM);
      shares[i] = 255 * Math.min(1, Math.max(0, beach, rocks));
    }
    const blurred = (values: Uint8Array) => sharp(values, { raw: { width, height, channels: 1 } }).blur(1.6).extractChannel(0).raw().toBuffer();
    const calm = shelterOf(wet, width, height, Math.round(SHELTER.reachM / texelM));
    // Weighed by the water alone, or the land's nought ruffles the harbour along every quay.
    const [shallow, still, water] = await Promise.all([shares, Uint8Array.from(calm, (share) => share * 255), wet.map((isWet) => isWet * 255)].map(blurred));
    return Uint8Array.from(shallow, (share, i) => 127.5 + share / 2 - (water[i] && 127.5 * Math.min(1, still[i] / water[i]) * Math.max(0, 1 - share / 85)));
  };

  const [roadCols, roadRows] = sized(ROADS_PX);
  const field = () => new DistanceField(roadCols, roadRows, { x: minX, z: minZ }, widthM / roadCols, RANGE_M, depthM / roadRows);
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
  const bed = shoals && (await bedOf(shoals));
  for (let i = 0; i < width * height; i++) ground.set([texel(green[i]), texel(-sea[i]), bed?.[i] ?? 128], i * 3);
  await save("outskirts.webp", { width, height, channels: 3 }, ground);
  const drawn = Uint8Array.from(tarmac.values, (metres, i) => texel(Math.max(metres, paved.values[i])));
  await save("outskirts-roads.webp", { width: roadCols, height: roadRows, channels: 1 }, drawn);

  if (town) {
    const [across, down] = sized(PLOTS_PX);
    const plots = [town.paved, town.concrete, town.grass].map((rings) => {
      const plot = new DistanceField(across, down, { x: minX, z: minZ }, widthM / across, RANGE_M, depthM / down);
      plot.add(rings.map((ring) => ring.map(([lon, lat]) => ({ x: plane.x(lon), z: plane.z(lat) }))));
      return plot.values;
    });
    const pixels = new Uint8Array(across * down * 3);
    plots.forEach((values, channel) => values.forEach((metres, i) => (pixels[i * 3 + channel] = texel(metres))));
    await save("outskirts-plots.webp", { width: across, height: down, channels: 3 }, pixels);
  }

  const isWet = (x: number, z: number) => {
    const [col, row] = [Math.floor(((x - minX) / widthM) * width), Math.floor(((z - minZ) / depthM) * height)];
    return col >= 0 && row >= 0 && col < width && row < height && sea[row * width + col] > 0;
  };
  const boxes = boxHouses(houses, plane, paint, block, isWet);
  await writeFile(join(outDir, "outskirts.bin"), new Uint8Array(boxes.buffer));
  if (hasTrees) {
    const reader = (values: Float32Array, across: number, down: number) => (x: number, z: number) =>
      values[Math.floor(((z - minZ) / depthM) * down) * across + Math.floor(((x - minX) / widthM) * across)];
    const [greenAt, tarmacAt, pavedAt] = [reader(green, width, height), reader(tarmac.values, roadCols, roadRows), reader(paved.values, roadCols, roadRows)];
    const thickness = (x: number, z: number) => {
      if (isWet(x, z) || greenAt(x, z) < 1 || Math.max(tarmacAt(x, z), pavedAt(x, z)) > -TREES.offRoadM) return 0;
      return (isCountry ? COUNTRY : TREES).share.get(cover[Math.floor((z - minZ) / COVER_M) * cols + Math.floor((x - minX) / COVER_M)]) ?? 0;
    };
    await writeFile(join(outDir, "outskirts-trees.bin"), new Uint8Array(packTrees(scatterTrees(block, boxes, thickness, isCountry)).buffer));
  }
  return {
    minX, minZ, widthM, depthM, rangeM: RANGE_M,
    paint: "outskirts.webp",
    roads: "outskirts-roads.webp",
    houses: "outskirts.bin",
    ...(town && { plots: "outskirts-plots.webp" }),
    ...(hasTrees && { trees: "outskirts-trees.bin" }),
    roofs: [...paint.roofs.small, ...paint.roofs.large],
    walls: [...paint.walls, ...(paint.towers ?? [])],
  };
}

/** A repeatable 0 to 1 for a place. */
function chance(x: number, z: number): number {
  const value = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

/** Trees past the rim, whose height is over the ground there: only the viewer knows how high that lies. */
export function scatterTrees(block: Area, houses: Int16Array, thickness: (x: number, z: number) => number, isCountry = false): Tree[] {
  const { reachM, cellM, rim, clumpM, offHouseM, tallM } = TREES;
  // Woods and clearings: chance at corners `clumpM` apart, eased between.
  const clump = (x: number, z: number) => {
    const [col, row] = [Math.floor(x / clumpM), Math.floor(z / clumpM)];
    const [u, v] = [x / clumpM - col, z / clumpM - row].map((t) => t * t * (3 - 2 * t));
    const [north, south] = [row, row + 1].map((r) => chance(col, r) * (1 - u) + chance(col + 1, r) * u);
    return north * (1 - v) + south * v;
  };
  const isHoused = (x: number, z: number) => {
    for (let i = 0; i < houses.length; i += HOUSE_NUMBERS) {
      const [dx, dz] = [x - houses[i] / 2, z - houses[i + 1] / 2];
      const [across, deep] = [houses[i + 2] / 20 + offHouseM, houses[i + 3] / 20 + offHouseM];
      if (Math.hypot(dx, dz) > across + deep) continue;
      const [cos, sin] = [Math.cos(houses[i + 5] / 10_000), Math.sin(houses[i + 5] / 10_000)];
      if (Math.abs(dx * cos + dz * sin) < across && Math.abs(dz * cos - dx * sin) < deep) return true;
    }
    return false;
  };
  const trees: Tree[] = [];
  for (let row = -Math.ceil(reachM / cellM); row * cellM < block.depthM + reachM; row++) {
    for (let col = -Math.ceil(reachM / cellM); col * cellM < block.widthM + reachM; col++) {
      const x = block.minX + (col + chance(col, row)) * cellM;
      const z = block.minZ + (row + chance(col + 0.5, row)) * cellM;
      const past = Math.hypot(
        Math.max(0, block.minX - x, x - block.minX - block.widthM),
        Math.max(0, block.minZ - z, z - block.minZ - block.depthM),
      );
      if (past === 0 || past > reachM) continue;
      const share = rim * (1 - past / reachM) ** 1.5 * (isCountry ? 1 : 0.2 + 1.6 * clump(x, z));
      if (chance(col, row + 0.5) >= share * thickness(x, z) || isHoused(x, z)) continue;
      const [a, b] = [chance(col + 0.25, row), chance(col, row + 0.25)];
      const spread = Math.exp(0.9 * (a + b - 1));
      const heightM = isCountry ? COUNTRY.tallM * (0.7 + 0.5 * a) : Math.min(tallM.most, Math.max(tallM.least, tallM.middle * spread));
      trees.push({ x, z, y: 0, heightM, crownM: isCountry ? COUNTRY.crownM * (0.7 + 0.5 * b) : Math.min(heightM * 0.55, cellM * (0.55 + 0.2 * b)) });
    }
  }
  return trees;
}

/** How tall the `n`th house is taken to be when nothing says. */
export function untaggedHeight({ untaggedM }: OutskirtsPaint, areaM2: number, n: number): number {
  const [least, most] = untaggedM[areaM2 < COTTAGE_M2 ? "small" : "large"];
  return least + ((most - least) * ((n * 37) % 100)) / 100;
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
    const height = heightTag || levelsTag ? tagged : untaggedHeight(paint, area, n);
    const wall = paint.towers && height > TOWER_M ? paint.walls.length + (n % paint.towers.length) : (n * 13) % paint.walls.length;
    boxes.push(
      Math.round(x * 2), Math.round(z * 2),
      Math.round((u1 - u0) * fill * 10), Math.round((v1 - v0) * fill * 10), Math.round(height * 10),
      Math.round(turn * 10_000), roof * 256 + wall,
    );
  });
  return Int16Array.from(boxes);
}
