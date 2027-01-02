/**
 * The country round the block: its real relief, what covers it and its roads, coarse, for the
 * horizon the viewer grows from the block's rim.
 */

import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { Color } from "three";

import type { BeyondMap } from "../../src/lib/env/city-loader";
import { COVER, isSea, landCoverAt } from "./land-cover";
import { bakeOutskirts, type OutskirtsPaint } from "./outskirts";
import type { BuildingWay, StreetWay } from "./overpass";
import type { OutskirtsSurvey } from "./ground-map";
import type { ScenePlane } from "./plane";
import { fetchElevationRaster, providerFor, sampleRaster, type RasterBBox } from "./raster";
import { loadSatellite } from "./satellite";
import { skadiHeightAt } from "./skadi";

/** Metres from the centre to the map's edge. */
export const REACH_M = 9000;
const HEIGHT_CELL_M = 100;
const PAINT_PX = 2048;
const SEABED_M = -6;
/** The lowest the land lies, clear of the sea. */
const SHORE_M = 1.5;
/**
 * The paint cuts the coast, not the heights, which are five times as coarse: so the land's
 * height runs on under the water for this many cells, and its colour for this many pixels.
 */
const SHORE_CELLS = 3;
const SHORE_PX = 12;
/** How much of the satellite's contrast is kept over the palette's own colours. */
const CONTRAST = 0.8;
/** How much brighter than its kind a field may be, out of 255. */
const HIGHLIGHT = 28;
/** Where one kind of cover gives way to the next. */
const COVER_BLUR_PX = 4;
/** Bare rock shows on a face between these two, in degrees: a satellite hardly sees it. */
const ROCK_DEG = { from: 31, to: 40 };
const ROCK_CELL_M = 30;
/** Stone is the brighter part of a steep face; a pixel this much brighter than its kind is all stone. */
const ROCK_BRIGHTER = 60;
/** Lower, a step in the relief is the shore's own. */
const ROCK_MIN_M = 60;
/** The sea as a height model draws it: its pixels to a side, and how far from it wet or bare ground is the beach. */
const TIDE = { px: 3000, beachM: 250 };

export interface BeyondPaint {
  trees: string;
  scrub: string;
  /** Meadows and fields. */
  grass: string;
  bare: string;
  built: string;
  roads: string;
  /** The cliffs' own stone, where the country has any. */
  rock?: string;
  /** Metres past the rim over which the satellite's detail comes in: more where the block is plain. */
  easeM: number;
  /** The Sentinel-2 scene its detail is read from, a clear day picked by hand. */
  scene: string | string[];
  houses: OutskirtsPaint;
  /** The satellite looks to the bed of its sea beside the shore. */
  hasShoals?: true;
  /** Open country: the picture is drawn inside the block as well, on all that nobody mapped. */
  hasFields?: true;
}

/** The square the map covers, which is what its roads are asked for in. */
export const beyondBox = (plane: ScenePlane): RasterBBox => ({
  minLon: plane.lon(-REACH_M),
  maxLon: plane.lon(REACH_M),
  minLat: plane.lat(REACH_M),
  maxLat: plane.lat(-REACH_M),
});

/** What covers the ground. A height model that knows the sea has the last word, or the shore steps at the block's rim. */
async function coverSampler(plane: ScenePlane): Promise<(x: number, z: number) => Promise<number>> {
  const mapped = (x: number, z: number) => landCoverAt(plane.lon(x), plane.lat(z));
  const bbox = beyondBox(plane);
  if (providerFor(bbox)?.knowsWater !== "as nodata") return mapped;
  const heights = await fetchElevationRaster({ kind: "dtm", bbox, width: TIDE.px, height: TIDE.px, supersample: 1, flatWater: false });
  const isTide = (x: number, z: number) => Number.isNaN(sampleRaster(heights, plane.lon(x), plane.lat(z)));
  const round = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)].map((share) => share * TIDE.beachM));
  return async (x, z) => {
    if (isTide(x, z)) return COVER.water;
    const cover = await mapped(x, z);
    return (isSea(cover) || cover === COVER.bare) && round.some(([dx, dz]) => isTide(x + dx, z + dz)) ? COVER.beach : cover;
  };
}

/** Spreads what is known into the blanks beside it, a cell a step. */
function spread(blank: Uint8Array, side: number, steps: number, copy: (to: number, from: number) => void) {
  let open = Array.from(blank.keys()).filter((i) => blank[i]);
  for (let step = 0; step < steps; step++) {
    const reached: [number, number][] = [];
    for (const i of open) {
      const col = i % side;
      const near = [col && i - 1, col < side - 1 && i + 1, i - side, i + side].find((j) => j !== false && blank[j] === 0);
      if (near) reached.push([i, near]);
    }
    for (const [i, near] of reached) {
      copy(i, near);
      blank[i] = 0;
    }
    open = open.filter((i) => blank[i]);
  }
}

/** How much of the ground at a point is cliff, 0 to 1. */
async function cliffSampler(plane: ScenePlane): Promise<(x: number, z: number) => number> {
  const side = (2 * REACH_M) / ROCK_CELL_M;
  const heights = new Float32Array(side * side);
  for (let i = 0; i < heights.length; i++) {
    const [x, z] = [(i % side) * ROCK_CELL_M - REACH_M, Math.floor(i / side) * ROCK_CELL_M - REACH_M];
    heights[i] = (await skadiHeightAt(plane.lon(x), plane.lat(z))) || 0;
  }
  const share = new Float32Array(heights.length);
  for (let i = side; i < heights.length - side; i++) {
    if (heights[i] < ROCK_MIN_M) continue;
    const rise = Math.hypot(heights[i + 1] - heights[i - 1], heights[i + side] - heights[i - side]);
    const slope = (Math.atan(rise / (2 * ROCK_CELL_M)) * 180) / Math.PI;
    share[i] = Math.min(1, Math.max(0, (slope - ROCK_DEG.from) / (ROCK_DEG.to - ROCK_DEG.from)));
  }
  return (x, z) => {
    const place = (metres: number) => Math.min(side - 1.001, Math.max(0, (metres + REACH_M) / ROCK_CELL_M));
    const [col, row] = [place(x), place(z)];
    const [c, r] = [Math.floor(col), Math.floor(row)];
    const at = (dr: number, dc: number) => share[(r + dr) * side + c + dc];
    const [u, v] = [col - c, row - r];
    return (at(0, 0) * (1 - u) + at(0, 1) * u) * (1 - v) + (at(1, 0) * (1 - u) + at(1, 1) * u) * v;
  };
}

export async function bakeBeyond(
  outDir: string,
  plane: ScenePlane,
  paint: BeyondPaint,
  /** The rectangle of the scene the block fills. */
  block: { minX: number; minZ: number; widthM: number; depthM: number },
  roads: StreetWay[],
  houses: BuildingWay[],
  isBlockWet: (x: number, z: number) => boolean,
  hasTrees: boolean,
  /** Raced after dark. */
  isNight: boolean,
  waterLevelM = 0,
  town?: OutskirtsSurvey,
): Promise<BeyondMap> {
  const coverAt = await coverSampler(plane);

  const side = (2 * REACH_M) / HEIGHT_CELL_M + 1;
  // Decimetres: a metre's step is a terrace on flat ground.
  const heights = new Int16Array(side * side).fill(SEABED_M * 10);
  const sea = new Uint8Array(side * side);
  for (let i = 0; i < heights.length; i++) {
    const [x, z] = [(i % side) * HEIGHT_CELL_M - REACH_M, Math.floor(i / side) * HEIGHT_CELL_M - REACH_M];
    const height = (await skadiHeightAt(plane.lon(x), plane.lat(z))) - waterLevelM;
    if (!(height > SHORE_M * 2) && isSea(await coverAt(x, z))) sea[i] = 1;
    else heights[i] = Math.round(Math.max(SHORE_M, height || 0) * 10);
  }
  spread(sea, side, SHORE_CELLS, (to, from) => (heights[to] = heights[from]));
  await writeFile(join(outDir, "beyond.bin"), new Uint8Array(heights.buffer));

  const colorOf = (hex: string) => new Color(hex).convertLinearToSRGB().toArray().map((c) => c * 255);
  const { bare, built, trees, scrub, grass } = paint;
  const kinds = [bare, built, trees, scrub, grass].map(colorOf);
  const kindOf = new Map([[COVER.built, 1], [COVER.trees, 2], [COVER.scrub, 3], [COVER.grass, 4], [COVER.crops, 4]]);
  const seenAt = await loadSatellite(paint.scene, plane.lon(0), plane.lat(0), REACH_M);

  const count = PAINT_PX * PAINT_PX;
  const kind = new Uint8Array(count);
  const seen = new Float32Array(count * 3);
  const shown = Buffer.alloc(count);
  const blank = new Uint8Array(count);
  // Wet sand has the water's colour, so a beach is plain.
  const detailed = Buffer.alloc(count, 255);
  const texelM = (2 * REACH_M) / PAINT_PX;
  const sums = kinds.map(() => [0, 0, 0, 0]);
  const place = (i: number) => [((i % PAINT_PX) + 0.5) * texelM - REACH_M, (Math.floor(i / PAINT_PX) + 0.5) * texelM - REACH_M];
  for (let i = 0; i < count; i++) {
    const [x, z] = place(i);
    const cover = await coverAt(x, z);
    blank[i] = isSea(cover) ? 1 : 0;
    if (blank[i]) continue;
    shown[i] = 255;
    kind[i] = kindOf.get(cover) ?? 0;
    if (cover === COVER.beach) detailed[i] = 0;
    const color = seenAt(plane.lon(x), plane.lat(z));
    seen.set(color, i * 3);
    color.forEach((value, c) => (sums[kind[i]][c] += value));
    sums[kind[i]][3]++;
  }
  spread(blank, PAINT_PX, SHORE_PX, (to, from) => {
    kind[to] = kind[from];
    seen.copyWithin(to * 3, from * 3, from * 3 + 3);
  });

  // A kind keeps the palette's colour on the whole; what the satellite adds is how each pixel
  // of it differs from the rest of its kind.
  const raw = { width: PAINT_PX, height: PAINT_PX };
  const rgb = { raw: { ...raw, channels: 3 as const } };
  const byKind = (colors: number[][]) => {
    const pixels = Buffer.alloc(count * 3);
    for (let i = 0; i < count; i++) for (let c = 0; c < 3; c++) pixels[i * 3 + c] = Math.round(colors[kind[i]][c]);
    return sharp(pixels, rgb).blur(COVER_BLUR_PX).raw().toBuffer();
  };
  const detailOf = await sharp(detailed, { raw: { ...raw, channels: 1 } }).blur(COVER_BLUR_PX).extractChannel(0).raw().toBuffer();
  const [flat, usual] = await Promise.all([
    byKind(kinds),
    byKind(sums.map(([r, g, b, n]) => [r, g, b].map((sum) => sum / Math.max(1, n)))),
  ]);
  const rock = paint.rock && { color: colorOf(paint.rock), at: await cliffSampler(plane) };
  const pixels = Buffer.alloc(count * 3);
  for (let i = 0; i < count; i++) {
    const [x, z] = place(i);
    const brighter = (seen[i * 3 + 1] - usual[i * 3 + 1]) / ROCK_BRIGHTER;
    const steep = rock ? rock.at(x, z) : 0;
    const cliff = steep && Math.min(1, Math.max(0, 2 * (steep + brighter) - 0.5));
    const past = Math.hypot(
      Math.max(0, block.minX - x, x - block.minX - block.widthM),
      Math.max(0, block.minZ - z, z - block.minZ - block.depthM),
    );
    const detail = !shown[i] ? 0 : (detailOf[i] / 255) * CONTRAST * (paint.hasFields ? 1 : Math.min(1, past / paint.easeM));
    for (let c = i * 3; c < i * 3 + 3; c++) {
      const ground = rock ? flat[c] * (1 - cliff) + rock.color[c - i * 3] * cliff : flat[c];
      const differs = seen[c] - usual[c];
      // White roofs and tents among the fields came out as patches of fog.
      const kept = paint.hasFields && differs > 0 ? HIGHLIGHT * Math.tanh(differs / HIGHLIGHT) : differs;
      pixels[c] = Math.min(255, Math.max(0, Math.round(ground + detail * kept)));
    }
  }

  // Inside the block the ground map draws them, and sharper.
  const isInBlock = ([lon, lat]: [number, number]) => {
    const [x, z] = [plane.x(lon) - block.minX, plane.z(lat) - block.minZ];
    return x > 0 && z > 0 && x < block.widthM && z < block.depthM;
  };
  const lines = roads.filter(({ points }) => !paint.hasFields || !points.every(isInBlock)).map(({ points, lanes, area }) => {
    const path = points
      .map(([lon, lat]) => [plane.x(lon), plane.z(lat)].map((at) => ((at + REACH_M) / texelM).toFixed(2)).join(","))
      .join("L");
    return area ? `<path d="M${path}Z" fill="${paint.roads}"/>` : `<path d="M${path}" stroke-width="${(lanes / texelM).toFixed(2)}"/>`;
  });
  const drawn = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${PAINT_PX}" height="${PAINT_PX}" fill="none" stroke="${paint.roads}" stroke-linejoin="round" stroke-linecap="round">${lines.join("")}</svg>`,
  );
  const painted = await sharp(pixels, rgb).composite([{ input: await sharp(drawn, { unlimited: true }).png().toBuffer() }]).removeAlpha().raw().toBuffer();

  // Smoothed and cut again, or the coast is the squares it was mapped in.
  const coast = await sharp(shown, { raw: { ...raw, channels: 1 } })
    .blur(2.5)
    .linear(3, -255)
    // Never nought: the encoder drops the colour of what is not shown at all.
    .linear(254 / 255, 1)
    .extractChannel(0)
    .raw()
    .toBuffer();
  await sharp(painted, rgb)
    .joinChannel(coast, { raw: { ...raw, channels: 1 } })
    .webp({ quality: 75, alphaQuality: 60 })
    .toFile(join(outDir, "beyond.webp"));

  if (isNight) {
    // After dark the same roads are its lamps, and where the town is built up there are windows.
    const white = drawn.toString().replaceAll(paint.roads, "#fff");
    const lit = await sharp(Buffer.from(white), { unlimited: true }).flatten({ background: "#000" }).extractChannel(0).raw().toBuffer();
    const town = Buffer.from(kind.map((of, i) => (shown[i] && of === 1 ? 255 : 0)));
    const rooms = await sharp(town, { raw: { ...raw, channels: 1 } }).blur(2).extractChannel(0).raw().toBuffer();
    const lamps = Buffer.alloc(count * 3);
    for (let i = 0; i < count; i++) lamps.set([lit[i], rooms[i], 0], i * 3);
    await sharp(lamps, rgb).webp({ quality: 55 }).toFile(join(outDir, "beyond-lamps.webp"));
  }

  const outskirts = await bakeOutskirts(outDir, plane, paint.houses, block, roads, houses, coverAt, {
    ...(paint.hasShoals && { shoals: { seenAt, isBlockWet } }),
    hasTrees,
    isCountry: paint.hasFields,
    town,
  });
  return { heights: "beyond.bin", paint: "beyond.webp", ...(isNight && { lamps: "beyond-lamps.webp" }), ...(paint.hasFields && { hasFields: true }), reachM: REACH_M, cellM: HEIGHT_CELL_M, outskirts };
}
