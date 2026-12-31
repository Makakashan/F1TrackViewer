/** A country's height model kept as one cloud-optimised picture: its cells for a box of ours, without data as NaN. */

import { openCog, type Cog } from "./cog";
import type { RasterBBox } from "./raster";

interface HeightPicture {
  /** Metres to a side, a pixel each. */
  sideM: number;
  /** Its overviews halve, and past this one a cell is wider than a house. */
  coarsest: number;
  /** Anything under it is the picture's own mark for no data. */
  lowestM: number;
  project(lon: number, lat: number): [number, number];
}

export function cogModels({ sideM, coarsest, lowestM, project }: HeightPicture) {
  const files = new Map<string, Promise<Cog>>();
  return async (url: string, bbox: RasterBBox, width: number, height: number): Promise<Float32Array> => {
    // The finest overview whose cells are no wider than a pixel of what was asked for.
    const pixelM = ((bbox.maxLat - bbox.minLat) * 111_320) / height;
    let shrink = 1;
    while (shrink * 2 <= pixelM && shrink < coarsest) shrink *= 2;
    const key = `${url}-${shrink}`;
    if (!files.has(key)) files.set(key, openCog(url, Math.floor(sideM / shrink)));
    const cog = await files.get(key)!;
    const { side, blockSide, corner } = cog;
    const cellM = sideM / side;
    const blocksAcross = Math.ceil(side / blockSide);

    const cells = new Int32Array(width * height);
    const wanted = new Map<number, number[]>();
    for (let i = 0; i < cells.length; i++) {
      const lon = bbox.minLon + ((bbox.maxLon - bbox.minLon) * ((i % width) + 0.5)) / width;
      const lat = bbox.maxLat - ((bbox.maxLat - bbox.minLat) * (Math.floor(i / width) + 0.5)) / height;
      const [x, y] = project(lon, lat);
      const [col, row] = [Math.floor((x - corner[0]) / cellM), Math.floor((corner[1] - y) / cellM)];
      cells[i] = (row % blockSide) * blockSide + (col % blockSide);
      const index = Math.floor(row / blockSide) * blocksAcross + Math.floor(col / blockSide);
      if (!wanted.has(index)) wanted.set(index, []);
      wanted.get(index)!.push(i);
    }
    const heights = new Float32Array(width * height);
    // A few at a time: the archive is a public one.
    const queue = [...wanted];
    const work = async () => {
      for (let next = queue.pop(); next; next = queue.pop()) {
        const [index, pixels] = next;
        const block = await cog.block(index);
        for (const i of pixels) {
          const value = block.readFloatLE(cells[i] * 4);
          heights[i] = value > lowestM ? value : Number.NaN;
        }
      }
    };
    await Promise.all(Array.from({ length: 6 }, work));
    return heights;
  };
}
