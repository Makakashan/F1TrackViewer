import { describe, expect, test } from "bun:test";
import * as THREE from "three";
import { buildRacingLine } from "@/lib/track/racing-line";

const HALF_WIDTH_M = 7;
const SAMPLES = 700;

/** Two 900 m straights joined by two half circles, all of them turning right. */
function oval(): THREE.CatmullRomCurve3 {
  const [length, radius] = [900, 60];
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < 45; i++) points.push(new THREE.Vector3((i / 45) * length, 0, 0));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI;
    points.push(new THREE.Vector3(length + Math.sin(a) * radius, 0, radius - Math.cos(a) * radius));
  }
  for (let i = 0; i < 45; i++) points.push(new THREE.Vector3(length - (i / 45) * length, 0, radius * 2));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI;
    points.push(new THREE.Vector3(-Math.sin(a) * radius, 0, radius + Math.cos(a) * radius));
  }
  return new THREE.CatmullRomCurve3(points, true);
}

describe("the racing line", () => {
  const curve = oval();
  const { offsets, totalLength } = buildRacingLine(curve, SAMPLES, HALF_WIDTH_M)!;
  const at = (m: number) => offsets[Math.round((m / totalLength) * SAMPLES) % SAMPLES];
  const bend = Math.PI * 60;

  test("goes in from the outside, over the inside, and out again", () => {
    // +side is the right, which is the inside here.
    expect(at(900 + bend / 2)).toBeGreaterThan(3);
    const furthestOut = (from: number, to: number) => {
      let out = 0;
      for (let m = from; m < to; m += 5) out = Math.min(out, at(m));
      return out;
    };
    expect(furthestOut(800, 900)).toBeLessThan(-1);
    expect(furthestOut(900 + bend, 1000 + bend)).toBeLessThan(-1);
  });

  test("keeps the car on the road, and off its edge down a straight", () => {
    for (const offset of offsets) expect(Math.abs(offset)).toBeLessThanOrEqual(HALF_WIDTH_M - 1);
    expect(Math.abs(at(450))).toBeLessThan(1);
  });
});
