import { describe, expect, it } from "bun:test";

import { clipTiff, toBelgianLambert } from "./spw";

/** LZW that never makes use of a code, cleared before the codes grow. */
function packed(bytes: Uint8Array): Buffer {
  const codes = [...bytes].flatMap((byte, i) => (i % 200 ? [byte] : [256, byte]));
  const bits = [...codes, 257].map((code) => code.toString(2).padStart(9, "0")).join("");
  return Buffer.from((bits.match(/.{1,8}/g) ?? []).map((byte) => Number.parseInt(byte.padEnd(8, "0"), 2)));
}

/** A picture of 8 x 6 metres whose heights tell their own row and column, in strips of two rows. */
function picture(): Buffer {
  const strips = [0, 2, 4].map((first) =>
    packed(new Uint8Array(new Float32Array(16).map((_, i) => (first + Math.floor(i / 8)) * 10 + (i % 8)).buffer)));
  const lists = 16 + 8 + 6 * 20;
  const body = lists + 3 * 8 * 2 + 6 * 8;
  const front = Buffer.alloc(body);
  front.writeBigUInt64LE(BigInt(16), 8);
  front.writeBigUInt64LE(BigInt(6), 16);
  const tag = (i: number, id: number, type: number, count: number, value: number) => {
    const at = 24 + i * 20;
    front.writeUInt16LE(id, at);
    front.writeUInt16LE(type, at + 2);
    front.writeBigUInt64LE(BigInt(count), at + 4);
    front.writeBigUInt64LE(BigInt(value), at + 12);
  };
  tag(0, 256, 4, 1, 8);
  tag(1, 257, 4, 1, 6);
  tag(2, 278, 4, 1, 2);
  tag(3, 273, 16, 3, lists);
  tag(4, 279, 16, 3, lists + 24);
  tag(5, 33922, 12, 6, lists + 48);
  let from = body;
  strips.forEach((strip, i) => {
    front.writeBigUInt64LE(BigInt(from), lists + i * 8);
    front.writeBigUInt64LE(BigInt(strip.length), lists + 24 + i * 8);
    from += strip.length;
  });
  [0, 0, 0, 1000, 2000, 0].forEach((value, i) => front.writeDoubleLE(value, lists + 48 + i * 8));
  return Buffer.concat([front, ...strips]);
}

describe("wallonia's laser scan", () => {
  it("puts Spa where PROJ does", () => {
    const [x, y] = toBelgianLambert(5.9714, 50.4372);
    expect(x).toBeCloseTo(763846.5143, 3);
    expect(y).toBeCloseTo(626392.6928, 3);
  });

  it("cuts a window out of a picture that comes in pieces", async () => {
    const file = picture();
    async function* pieces() {
      for (let i = 0; i < file.length; i += 7) yield file.subarray(i, i + 7);
    }
    expect([...(await clipTiff(pieces(), 1002, 1999, 3))]).toEqual([12, 13, 14, 22, 23, 24, 32, 33, 34]);
  });
});
