import { describe, expect, it } from "bun:test";

import { unpackLzw } from "./cog";
import { toAtlasLambert } from "./hrdem";

describe("the height archive's own formats", () => {
  it("unpacks a text whose codes are used the moment they are made", () => {
    // 7 7 7 7 8 8, as TIFF 6.0 packs it: clear, 7, the text just made, 7, 8, 8, end.
    const codes = [256, 7, 258, 7, 8, 8, 257].map((code) => code.toString(2).padStart(9, "0")).join("");
    const packed = Buffer.from((codes.padEnd(64, "0").match(/.{8}/g) ?? []).map((byte) => Number.parseInt(byte, 2)));
    expect([...unpackLzw(packed, 6)]).toEqual([7, 7, 7, 7, 8, 8]);
  });

  it("puts Montreal where PROJ does, from the same datum", () => {
    const [x, y] = toAtlasLambert(-73.5259445, 45.505679);
    expect(x).toBeCloseTo(1671228.1928, 3);
    expect(y).toBeCloseTo(-106482.46, 3);
  });
});
