import { describe, expect, test } from "bun:test";
import * as THREE from "three";
import { PIT_LANES } from "@/data/pit-lanes";
import { besidePitLane, buildPitLaneGeometry, opensToPitLane } from "@/lib/track/pit-lane";

const HALF_WIDTH_M = 7.5;
const RAISE_M = 1;
const pit = PIT_LANES["bh-2002"];

/** A lap big enough that the lane beside it is nearly straight. */
function lap(): THREE.CatmullRomCurve3 {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < 128; i++) {
    const a = (i / 128) * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(a) * 860, 0, Math.sin(a) * 860));
  }
  return new THREE.CatmullRomCurve3(points, true);
}

describe("the pit lane", () => {
  const curve = lap();
  const { surface, solids } = buildPitLaneGeometry(pit, curve, HALF_WIDTH_M, RAISE_M);
  const lapLengthM = curve.getLength();

  test("faces up and lies on the road's level or just over it", () => {
    const normal = surface.getAttribute("normal");
    const position = surface.getAttribute("position");
    for (let i = 0; i < position.count; i++) {
      expect(normal.getY(i)).toBeGreaterThan(0.9);
      expect(position.getY(i)).toBeGreaterThan(RAISE_M - 0.01);
      expect(position.getY(i)).toBeLessThan(RAISE_M + 0.5);
    }
  });

  test("puts nothing standing on the road", () => {
    const position = solids.getAttribute("position");
    for (let i = 0; i < position.count; i++) {
      if (position.getY(i) <= RAISE_M + 0.1) continue;
      const offset = Math.abs(Math.hypot(position.getX(i), position.getZ(i)) - 860);
      expect(offset).toBeGreaterThan(HALF_WIDTH_M);
    }
  });

  test("opens at both ends and is walled off between them", () => {
    const at = (m: number) => ((m / lapLengthM) % 1 + 1) % 1;
    expect(opensToPitLane(pit, at(-340), lapLengthM)).toBe(true);
    expect(opensToPitLane(pit, at(360), lapLengthM)).toBe(true);
    expect(opensToPitLane(pit, at(0), lapLengthM)).toBe(false);
    expect(besidePitLane(pit, at(0), lapLengthM)).toBe(true);
    expect(besidePitLane(pit, at(1500), lapLengthM)).toBe(false);
  });
});
