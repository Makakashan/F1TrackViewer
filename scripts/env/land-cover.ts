/** What covers the ground anywhere on Earth: ESA WorldCover 2021, CC BY 4.0, one TIFF to three degrees. */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { openCog, type Cog } from "./cog";

const CACHE_DIR = join(new URL("../..", import.meta.url).pathname, "data", "cache", "worldcover");
const BASE = "https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map";

const TILE_DEG = 3;
/** Pixels to a side of the 20 m overview, and of the squares it is stored in. */
const SIDE = 18000;
const BLOCK = 1024;

/** The product's own codes, and one of ours: sand beside the sea, where a height model tells the two apart. */
export const COVER = { none: 0, trees: 10, scrub: 20, grass: 30, crops: 40, built: 50, bare: 60, water: 80, beach: 1 };
export const isSea = (cover: number) => cover === COVER.water || cover === COVER.none;

const files = new Map<string, Promise<Cog>>();
const blocks = new Map<string, Promise<Uint8Array>>();

async function loadBlock(name: string, index: number): Promise<Uint8Array> {
  const path = join(CACHE_DIR, `${name}.${index}.bin`);
  const cached = await readFile(path).catch(() => null);
  if (cached) return cached;
  if (!files.has(name)) files.set(name, openCog(`${BASE}/${name}`, SIDE));
  const pixels = await (await files.get(name)!).block(index);
  await mkdir(CACHE_DIR, { recursive: true });
  await writeFile(path, pixels);
  return pixels;
}

export async function landCoverAt(lon: number, lat: number): Promise<number> {
  const south = Math.floor(lat / TILE_DEG) * TILE_DEG;
  const west = Math.floor(lon / TILE_DEG) * TILE_DEG;
  const pad = (value: number, digits: number) => String(Math.abs(value)).padStart(digits, "0");
  const corner = `${south < 0 ? "S" : "N"}${pad(south, 2)}${west < 0 ? "W" : "E"}${pad(west, 3)}`;
  const name = `ESA_WorldCover_10m_2021_v200_${corner}_Map.tif`;
  const col = Math.floor(((lon - west) / TILE_DEG) * SIDE);
  const row = Math.floor(((south + TILE_DEG - lat) / TILE_DEG) * SIDE);
  const index = Math.floor(row / BLOCK) * Math.ceil(SIDE / BLOCK) + Math.floor(col / BLOCK);
  const key = `${name}.${index}`;
  if (!blocks.has(key)) blocks.set(key, loadBlock(name, index));
  return (await blocks.get(key)!)[(row % BLOCK) * BLOCK + (col % BLOCK)];
}
