/**
 * Just enough of a cloud-optimised GeoTIFF to read a few of its squares over HTTP: deflated,
 * one band, tiled. Without GDAL.
 */

import { inflateSync } from "node:zlib";

const TAG = { width: 256, predictor: 317, blockSide: 322, offsets: 324, byteCounts: 325, tiepoint: 33922 };

export interface Cog {
  /** Pixels to a side of the picture, and of the squares it is stored in. */
  side: number;
  blockSide: number;
  /** The projected easting and northing of its top left corner. */
  corner: [number, number];
  /** One square's bytes, row after row. */
  block(index: number): Promise<Buffer>;
}

async function range(url: string, from: number, length: number): Promise<Buffer> {
  const res = await fetch(url, { headers: { Range: `bytes=${from}-${from + length - 1}` } });
  if (res.status !== 206) throw new Error(`${url}: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/** Opens the picture itself, or the overview of it that is `side` pixels wide. */
export async function openCog(url: string, side?: number): Promise<Cog> {
  const head = await range(url, 0, 1 << 16);
  const tagsAt = (ifd: number) => {
    const count = head.readUInt16LE(ifd);
    const tags = new Map<number, number>();
    for (let i = 0; i < count; i++) {
      const at = ifd + 2 + i * 12;
      const short = head.readUInt16LE(at + 2) === 3 && head.readUInt32LE(at + 4) === 1;
      tags.set(head.readUInt16LE(at), short ? head.readUInt16LE(at + 8) : head.readUInt32LE(at + 8));
    }
    return { tags, next: head.readUInt32LE(ifd + 2 + count * 12) };
  };
  const first = tagsAt(head.readUInt32LE(4));
  let level = first;
  while (side && level.tags.get(TAG.width) !== side) {
    if (!level.next) throw new Error(`${url}: no ${side} px overview`);
    level = tagsAt(level.next);
  }
  const tag = (id: number) => level.tags.get(id)!;
  const tiepoint = first.tags.get(TAG.tiepoint)!;
  const blockSide = tag(TAG.blockSide);

  return {
    side: tag(TAG.width),
    blockSide,
    corner: [head.readDoubleLE(tiepoint + 24), head.readDoubleLE(tiepoint + 32)],
    async block(index) {
      const [from, length] = [TAG.offsets, TAG.byteCounts].map((id) => head.readUInt32LE(tag(id) + index * 4));
      const bytes = inflateSync(await range(url, from, length));
      // The horizontal predictor keeps each sixteen-bit pixel as its step from the one before.
      if (tag(TAG.predictor) === 2) {
        for (let i = 0; i < bytes.length; i += 2) {
          if ((i / 2) % blockSide) bytes.writeUInt16LE((bytes.readUInt16LE(i) + bytes.readUInt16LE(i - 2)) & 0xffff, i);
        }
      }
      return bytes;
    },
  };
}
