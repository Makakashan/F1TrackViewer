/**
 * Just enough of a cloud-optimised GeoTIFF to read a few of its squares over HTTP: one band, tiled,
 * deflated or LZW, of the 32-bit kind or the big one. Without GDAL.
 */

import { inflateSync } from "node:zlib";

const TAG = { width: 256, compression: 259, predictor: 317, blockSide: 322, offsets: 324, byteCounts: 325, tiepoint: 33922 };
const [LZW, BIG_TIFF] = [5, 43];
/** Bytes of a value, by the format's own number for its type. */
const TYPE_BYTES: Record<number, number> = { 3: 2, 4: 4, 16: 8 };
const HEAD_BYTES = 1 << 16;
/** More than any one directory of tags takes. */
const DIRECTORY_BYTES = 1 << 10;

export interface Cog {
  /** Pixels to a side of the picture, and of the squares it is stored in. */
  side: number;
  blockSide: number;
  /** The projected easting and northing of its top left corner. */
  corner: [number, number];
  /** One square's bytes, row after row. */
  block(index: number): Promise<Buffer>;
}

interface Tag {
  type: number;
  /** The value itself, or where in the file its values begin. */
  value: number;
}

async function range(url: string, from: number, length: number): Promise<Buffer> {
  const res = await fetch(url, { headers: { Range: `bytes=${from}-${from + length - 1}` } });
  if (res.status !== 206) throw new Error(`${url}: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

const uint = (bytes: Buffer, at: number, size: number) => (size === 8 ? Number(bytes.readBigUInt64LE(at)) : bytes.readUIntLE(at, size));

/** TIFF's own LZW: codes from the high bit down, and each width given up one code early. */
export function unpackLzw(packed: Buffer, length: number): Buffer {
  const [clear, end] = [256, 257];
  const out = Buffer.alloc(length);
  // A code's text is where it was last written, so the table is two numbers a code.
  const from = new Int32Array(4097);
  const size = new Int32Array(4097);
  let [bits, held, at, to, width, next, last] = [0, 0, 0, 0, 9, 258, -1];
  while (to < length) {
    while (held < width) {
      bits = ((bits << 8) | packed[at++]) & 0xffffff;
      held += 8;
    }
    const code = (bits >> (held - width)) & ((1 << width) - 1);
    held -= width;
    if (code === end) break;
    if (code === clear) {
      [width, next, last] = [9, 258, -1];
      continue;
    }
    const start = to;
    if (code < 256) out[to++] = code;
    else {
      // The code being made this moment is the last text and its own first byte, which are copied as they land.
      const [text, count] = code < next ? [from[code], size[code]] : [last, start - last + 1];
      for (let i = 0; i < count; i++) out[to++] = out[text + i];
    }
    if (last >= 0) {
      from[next] = last;
      size[next] = start - last + 1;
      next++;
    }
    last = start;
    if (next >= (1 << width) - 1 && width < 12) width++;
  }
  return out;
}

/**
 * The floating point predictor: a row's bytes are steps from the one before, and lie sorted by their weight,
 * the first bytes of all its pixels ahead of all the second ones.
 */
export function floatsOf(bytes: Buffer, blockSide: number): Buffer {
  const rowBytes = blockSide * 4;
  const out = Buffer.alloc(bytes.length);
  for (let row = 0; row < bytes.length; row += rowBytes) {
    for (let i = row + 1; i < row + rowBytes; i++) bytes[i] = (bytes[i] + bytes[i - 1]) & 0xff;
    for (let i = 0; i < blockSide; i++) for (let k = 0; k < 4; k++) out[row + i * 4 + 3 - k] = bytes[row + k * blockSide + i];
  }
  return out;
}

/** Opens the picture itself, or the overview of it that is `side` pixels wide. */
export async function openCog(url: string, side?: number): Promise<Cog> {
  const head = await range(url, 0, HEAD_BYTES);
  const isBig = head.readUInt16LE(2) === BIG_TIFF;
  const [counts, entry, word] = isBig ? [8, 20, 8] : [2, 12, 4];
  const tagsAt = async (start: number) => {
    // An overview's own tags may lie past the head, behind the full picture's list of squares.
    const isIn = start + DIRECTORY_BYTES <= head.length;
    const [bytes, ifd] = isIn ? [head, start] : [await range(url, start, DIRECTORY_BYTES), 0];
    const count = uint(bytes, ifd, counts);
    const tags = new Map<number, Tag>();
    for (let i = 0; i < count; i++) {
      const at = ifd + counts + i * entry;
      const type = bytes.readUInt16LE(at + 2);
      const isOne = uint(bytes, at + 4, word) === 1;
      tags.set(bytes.readUInt16LE(at), { type, value: uint(bytes, at + 4 + word, isOne ? (TYPE_BYTES[type] ?? word) : word) });
    }
    return { tags, next: uint(bytes, ifd + counts + count * entry, word) };
  };
  const first = await tagsAt(uint(head, isBig ? 8 : 4, word));
  let level = first;
  while (side && level.tags.get(TAG.width)?.value !== side) {
    if (!level.next) throw new Error(`${url}: no ${side} px overview`);
    level = await tagsAt(level.next);
  }
  const tag = (id: number) => level.tags.get(id)?.value ?? 0;
  const tiepoint = first.tags.get(TAG.tiepoint)!.value;
  const blockSide = tag(TAG.blockSide);
  /** A large picture's list of squares runs on past the head. */
  const listed = async (id: number, index: number) => {
    const { type, value } = level.tags.get(id)!;
    const size = TYPE_BYTES[type];
    const at = value + index * size;
    return at + size <= head.length ? uint(head, at, size) : uint(await range(url, at, size), 0, size);
  };

  return {
    side: tag(TAG.width),
    blockSide,
    corner: [head.readDoubleLE(tiepoint + 24), head.readDoubleLE(tiepoint + 32)],
    async block(index) {
      const [from, length] = await Promise.all([listed(TAG.offsets, index), listed(TAG.byteCounts, index)]);
      const packed = await range(url, from, length);
      const bytes = tag(TAG.compression) === LZW ? unpackLzw(packed, blockSide * blockSide * 4) : inflateSync(packed);
      // The horizontal predictor keeps each sixteen-bit pixel as its step from the one before.
      if (tag(TAG.predictor) === 2) {
        for (let i = 0; i < bytes.length; i += 2) {
          if ((i / 2) % blockSide) bytes.writeUInt16LE((bytes.readUInt16LE(i) + bytes.readUInt16LE(i - 2)) & 0xffff, i);
        }
      }
      return tag(TAG.predictor) === 3 ? floatsOf(bytes, blockSide) : bytes;
    },
  };
}
