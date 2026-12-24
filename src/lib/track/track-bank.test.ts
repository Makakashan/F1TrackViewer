import { describe, expect, test } from "bun:test";
import * as THREE from "three";
import { buildBankGeometry, fullApronRoom } from "@/lib/track/track-apron";

const ring = new THREE.CatmullRomCurve3(
  Array.from({ length: 64 }, (_, i) => {
    const a = (i / 64) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(a) * 200, 0, Math.sin(a) * 200);
  }),
  true,
);

describe("buildBankGeometry", () => {
  const bank = buildBankGeometry(ring, 5, 1, 200, fullApronRoom(200, 2), null);

  test("runs from the paving's edge down into the ground", () => {
    const { min, max } = new THREE.Box3().setFromBufferAttribute(bank.getAttribute("position") as THREE.BufferAttribute);
    expect(max.y).toBeCloseTo(1);
    expect(min.y).toBeLessThan(0);
    expect(max.x).toBeGreaterThan(207);
  });

  test("both sides face up", () => {
    const position = bank.getAttribute("position");
    const index = bank.getIndex()!;
    const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3());
    for (let i = 0; i < index.count; i += 3) {
      a.fromBufferAttribute(position, index.getX(i));
      b.fromBufferAttribute(position, index.getX(i + 1)).sub(a);
      c.fromBufferAttribute(position, index.getX(i + 2)).sub(a);
      expect(b.cross(c).y).toBeGreaterThan(0);
    }
  });
});
