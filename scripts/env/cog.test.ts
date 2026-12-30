import { describe, expect, it } from "bun:test";

import { toEuropeEqualArea } from "./bev";
import { floatsOf, unpackLzw } from "./cog";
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

  it("puts Spielberg where PROJ does", () => {
    const [x, y] = toEuropeEqualArea(14.7623585, 47.222836);
    expect(x).toBeCloseTo(4681693.7277, 3);
    expect(y).toBeCloseTo(2690402.5788, 3);
  });

  it("puts a row of floats back together from its sorted steps", () => {
    const row = Buffer.alloc(8);
    [680.25, 681.5].forEach((value, i) => row.writeFloatBE(value, i * 4));
    const sorted = [0, 1, 2, 3].flatMap((k) => [row[k], row[4 + k]]);
    const steps = Buffer.from(sorted.map((byte, i) => (i ? byte - sorted[i - 1] : byte) & 0xff));
    const back = floatsOf(steps, 2);
    expect([back.readFloatLE(0), back.readFloatLE(4)]).toEqual([680.25, 681.5]);
  });
});
