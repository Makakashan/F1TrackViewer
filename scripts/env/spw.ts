/**
 * Wallonia's laser scan of 2021 and 2022 (© SPW, CC BY 4.0): a metre of ground and surface, given out only as
 * one zip a province, eleven gigabytes unpacked, and never a part of it. So it is read once as it comes, and
 * the few kilometres round Spa are kept.
 */

import { existsSync, readFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import type { IncomingMessage } from "node:http";
import { get } from "node:https";
import { join } from "node:path";
import { Readable, pipeline } from "node:stream";
import { rootCertificates } from "node:tls";
import { createInflateRaw } from "node:zlib";

import { unpackLzw } from "./cog";
import type { ElevationProvider, RasterBBox } from "./raster";

/** What is kept, in the Belgian grid by its north-west corner; no other circuit here is in Wallonia. */
const [WEST, NORTH, SIDE_M] = [761_350, 628_900, 5_000];
const FILES = { dtm: ["fe13bc84-e371-46ca-9632-8ad4139f1ee5", "MNT"], dsm: ["e82665e2-4f89-4b7b-87a0-e77a4d4d9c5b", "MNS"] } as const;
const CACHE_DIR = join(process.cwd(), "data", "cache", "spw");
const LOWEST_M = -500;

/** The server leaves out the middle of its own chain of certificates. */
const MISSING_LINK = join(import.meta.dirname, "spw-ca.pem");

const TAG = { width: 256, height: 257, offsets: 273, rowsPerStrip: 278, byteCounts: 279, tiepoint: 33922 };
const DOUBLE = 12;
/** Bytes of a value, by the format's own number for its type. */
const TYPE_BYTES: Record<number, number> = { 3: 2, 4: 4, [DOUBLE]: 8, 16: 8 };
/** The tags and their lists all lie at the front. */
const HEAD_BYTES = 4 << 20;
const [ZIP_MARK, ZIP_HEADER_BYTES] = [0x04034b50, 30];

const RAD = Math.PI / 180;
/** Belgian Lambert 2008 (EPSG:3812): a conformal cone through two parallels, on GRS 80. */
const [A, E] = [6378137, Math.sqrt(0.00669438002290079)];
const [LAT_0, LON_0, LAT_1, LAT_2] = [50.797815, 4.359215833333333, 49.833333333333336, 51.166666666666664].map((deg) => deg * RAD);
const [FALSE_EAST, FALSE_NORTH] = [649_328, 665_262];
const narrowing = (lat: number) => Math.cos(lat) / Math.sqrt(1 - (E * Math.sin(lat)) ** 2);
const along = (lat: number) => Math.tan(Math.PI / 4 - lat / 2) / ((1 - E * Math.sin(lat)) / (1 + E * Math.sin(lat))) ** (E / 2);
const CONE = Math.log(narrowing(LAT_1) / narrowing(LAT_2)) / Math.log(along(LAT_1) / along(LAT_2));
const radius = (lat: number) => (A * narrowing(LAT_1) * (along(lat) / along(LAT_1)) ** CONE) / CONE;

export function toBelgianLambert(lon: number, lat: number): [number, number] {
  const turn = CONE * (lon * RAD - LON_0);
  const r = radius(lat * RAD);
  return [FALSE_EAST + r * Math.sin(turn), FALSE_NORTH + radius(LAT_0) - r * Math.cos(turn)];
}

/** Bytes as they come, taken in order by the count that is needed. */
class ByteReader {
  at = 0;
  private held: Buffer = Buffer.alloc(0);
  private readonly source: AsyncIterator<Buffer>;

  constructor(chunks: AsyncIterable<Buffer>) {
    this.source = chunks[Symbol.asyncIterator]();
  }

  /** The next bytes, left where they are; fewer when the source runs out. */
  async peek(count: number): Promise<Buffer> {
    const parts = [this.held];
    for (let length = this.held.length; length < count; ) {
      const { value, done } = await this.source.next();
      if (done) break;
      parts.push(value);
      length += value.length;
    }
    if (parts.length > 1) this.held = Buffer.concat(parts);
    return this.held.subarray(0, count);
  }

  async take(count: number): Promise<Buffer> {
    const bytes = await this.peek(count);
    if (bytes.length < count) throw new Error("the file ends too soon");
    this.held = this.held.subarray(count);
    this.at += count;
    return bytes;
  }

  async skip(count: number): Promise<void> {
    for (let left = count; left > 0; ) {
      const step = Math.min(left, Math.max(1, this.held.length));
      await this.take(step);
      left -= step;
    }
  }

  async *rest(): AsyncGenerator<Buffer> {
    if (this.held.length) yield this.held;
    for (let next = await this.source.next(); !next.done; next = await this.source.next()) yield next.value;
  }
}

/** One tag's values in a big TIFF, whose front is all here. */
function tagValues(head: Buffer, id: number): number[] {
  const ifd = Number(head.readBigUInt64LE(8));
  for (let i = 0; i < Number(head.readBigUInt64LE(ifd)); i++) {
    const at = ifd + 8 + i * 20;
    if (head.readUInt16LE(at) !== id) continue;
    const [type, count] = [head.readUInt16LE(at + 2), Number(head.readBigUInt64LE(at + 4))];
    const size = TYPE_BYTES[type];
    const from = count * size > 8 ? Number(head.readBigUInt64LE(at + 12)) : at + 12;
    return Array.from({ length: count }, (_, k) => {
      const p = from + k * size;
      if (type === DOUBLE) return head.readDoubleLE(p);
      return size === 8 ? Number(head.readBigUInt64LE(p)) : head.readUIntLE(p, size);
    });
  }
  throw new Error(`TIFF without tag ${id}`);
}

/** A square out of a picture with a pixel a metre, off its bytes in the order they come. */
export async function clipTiff(chunks: AsyncIterable<Buffer>, west: number, north: number, sideM: number): Promise<Float32Array> {
  const bytes = new ByteReader(chunks);
  const head = await bytes.peek(HEAD_BYTES);
  const [[width], [height], [rowsPerStrip], corner] = [TAG.width, TAG.height, TAG.rowsPerStrip, TAG.tiepoint].map((id) => tagValues(head, id));
  const [offsets, byteCounts] = [tagValues(head, TAG.offsets), tagValues(head, TAG.byteCounts)];
  const [left, top] = [west - Math.round(corner[3]), Math.round(corner[4]) - north];
  const cells = new Float32Array(sideM * sideM);
  for (let strip = Math.floor(top / rowsPerStrip); strip * rowsPerStrip < top + sideM; strip++) {
    await bytes.skip(offsets[strip] - bytes.at);
    const first = strip * rowsPerStrip;
    const rows = Math.min(rowsPerStrip, height - first);
    const floats = unpackLzw(await bytes.take(byteCounts[strip]), rows * width * 4);
    for (let row = Math.max(top, first); row < Math.min(top + sideM, first + rows); row++) {
      for (let c = 0; c < sideM; c++) cells[(row - top) * sideM + c] = floats.readFloatLE(((row - first) * width + left + c) * 4);
    }
  }
  return cells;
}

/** The picture inside a zip, unpacked as it comes; the terms of use lie before it. */
async function* pictureIn(chunks: AsyncIterable<Buffer>): AsyncGenerator<Buffer> {
  const bytes = new ByteReader(chunks);
  for (let name = ""; !name.endsWith(".tif"); ) {
    const header = await bytes.take(ZIP_HEADER_BYTES);
    if (header.readUInt32LE(0) !== ZIP_MARK) throw new Error("no picture in the zip");
    name = (await bytes.take(header.readUInt16LE(26))).toString("latin1");
    await bytes.skip(header.readUInt16LE(28));
    if (!name.endsWith(".tif")) await bytes.skip(header.readUInt32LE(18));
  }
  // The pipeline hands an error of the source on to whoever reads the end.
  yield* pipeline(Readable.from(bytes.rest()), createInflateRaw(), () => {});
}

async function clipOf(kind: keyof typeof FILES): Promise<Float32Array> {
  const cached = join(CACHE_DIR, `${kind}-${WEST}-${NORTH}-${SIDE_M}.f32`);
  if (existsSync(cached)) return new Float32Array((await readFile(cached)).buffer);
  const [folder, model] = FILES[kind];
  const url = `https://geoservices.wallonie.be/geotraitement/spwdatadownload/results/${folder}/RELIEF_WALLONIE_${model}_1M_2021_2022_GEOTIFF_3812_PROV_LIEGE.zip`;
  console.log(`  spw ${kind}: reading the whole province once, about an hour`);
  const answer = await new Promise<IncomingMessage>((resolve, reject) => {
    get(url, { ca: [...rootCertificates, readFileSync(MISSING_LINK, "utf8")], headers: { "User-Agent": "circuit-bake/1.0" } }, resolve).on("error", reject);
  });
  if (answer.statusCode !== 200) throw new Error(`${url}: ${answer.statusCode}`);
  const cells = await clipTiff(pictureIn(answer), WEST, NORTH, SIDE_M);
  answer.destroy();
  await mkdir(CACHE_DIR, { recursive: true });
  await writeFile(cached, new Uint8Array(cells.buffer));
  return cells;
}

const clips = new Map<keyof typeof FILES, Promise<Float32Array>>();

/** The clip on a grid of ours. */
async function sampled(kind: keyof typeof FILES, bbox: RasterBBox, width: number, height: number): Promise<Float32Array> {
  if (!clips.has(kind)) clips.set(kind, clipOf(kind));
  const cells = await clips.get(kind)!;
  return new Float32Array(width * height).map((_, i) => {
    const lon = bbox.minLon + ((bbox.maxLon - bbox.minLon) * ((i % width) + 0.5)) / width;
    const lat = bbox.maxLat - ((bbox.maxLat - bbox.minLat) * (Math.floor(i / width) + 0.5)) / height;
    const [x, y] = toBelgianLambert(lon, lat);
    const value = cells[Math.floor(NORTH - y) * SIDE_M + Math.floor(x - WEST)];
    return value > LOWEST_M ? value : Number.NaN;
  });
}

export const SPW_PROVIDER: ElevationProvider = {
  id: "spw",
  // A metre is there, but the ground is meshed at four.
  nativeCellM: 2,
  maxPixels: 6000,
  minRequestIntervalMs: 0,
  layerFor: (kind) => (kind === "dsm" ? null : kind),
  covers: ({ minLon, maxLon, minLat, maxLat }) =>
    [[minLon, minLat], [minLon, maxLat], [maxLon, minLat], [maxLon, maxLat]].every(([lon, lat]) => {
      const [x, y] = toBelgianLambert(lon, lat);
      return x > WEST && x < WEST + SIDE_M && y < NORTH && y > NORTH - SIDE_M;
    }),
  grid: async (layer, bbox, width, height) => {
    const ground = await sampled("dtm", bbox, width, height);
    if (layer === "dtm") return ground;
    const surface = await sampled("dsm", bbox, width, height);
    return surface.map((top, i) => top - ground[i]);
  },
};
