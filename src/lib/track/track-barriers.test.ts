import { describe, expect, test } from "bun:test";
import * as THREE from "three";
import { fullApronRoom } from "@/lib/track/track-apron";
import {
  BARRIER_MIN_CLEARANCE_M,
  besideRunOff,
  buildBarrierGeometry,
  buildRunOffFloor,
  buildRunOffPaint,
  type RunOffWall,
} from "@/lib/track/track-barriers";

const RADIUS_M = 200;
const HALF_WIDTH_M = 5;
const SAMPLES = 400;

function ring(): THREE.CatmullRomCurve3 {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(a) * RADIUS_M, 0, Math.sin(a) * RADIUS_M));
  }
  return new THREE.CatmullRomCurve3(points, true);
}

/** How far each wall vertex stands from the centreline of the ring, in metres. */
function lateralDistances(geometry: THREE.BufferGeometry): number[] {
  const position = geometry.getAttribute("position");
  const out: number[] = [];
  for (let i = 0; i < position.count; i++) {
    out.push(Math.abs(Math.hypot(position.getX(i), position.getZ(i)) - RADIUS_M));
  }
  return out;
}

describe("buildBarrierGeometry", () => {
  test("the wall stands clear of the road on both sides", () => {
    const result = buildBarrierGeometry(ring(), HALF_WIDTH_M, 1, SAMPLES, null);
    expect(result).not.toBeNull();
    const distances = lateralDistances(result!.wall);
    // The curve is a polygon through the ring, so allow its sag between control points.
    expect(Math.min(...distances)).toBeGreaterThan(HALF_WIDTH_M + BARRIER_MIN_CLEARANCE_M - 0.2);
  });

  test("the wall stands behind the paving, not on the road side of it", () => {
    const room = fullApronRoom(SAMPLES, 4);
    const result = buildBarrierGeometry(ring(), HALF_WIDTH_M, 1, SAMPLES, room);
    const distances = lateralDistances(result!.wall);
    expect(Math.min(...distances)).toBeGreaterThan(HALF_WIDTH_M + 4 - 0.2);
  });

  test("nothing is built where the ribbon is hidden", () => {
    expect(buildBarrierGeometry(ring(), HALF_WIDTH_M, 1, SAMPLES, null, { hiddenAt: () => true })).toBeNull();
  });

  test("a run-off's own wall takes over from the road's", () => {
    const lapLengthM = ring().getLength();
    const runOffs = [{ points: [[100, 6], [120, 20], [160, 20], [180, 6]] as [number, number][] }];
    expect(besideRunOff(runOffs, 140 / lapLengthM, 1, lapLengthM)).toBe(true);
    expect(besideRunOff(runOffs, 140 / lapLengthM, -1, lapLengthM)).toBe(false);
    expect(besideRunOff(runOffs, 300 / lapLengthM, 1, lapLengthM)).toBe(false);

    const position = buildBarrierGeometry(ring(), HALF_WIDTH_M, 1, SAMPLES, null, { runOffs })!.wall.getAttribute("position");
    const middle = 140 / RADIUS_M;
    const beside: number[] = [];
    for (let i = 0; i < position.count; i++) {
      const [x, z] = [position.getX(i), position.getZ(i)];
      const away = Math.hypot(x, z) - RADIUS_M;
      if (Math.abs(Math.atan2(z, x) - middle) < 0.02) beside.push(away);
    }
    // The other side keeps its own; on this one nothing is left at the road's edge.
    const near = beside.filter((away) => Math.abs(away) < 12);
    expect(beside.some((away) => Math.abs(away) > 18)).toBe(true);
    expect(near.length).toBeGreaterThan(0);
    expect(new Set(near.map(Math.sign)).size).toBe(1);
  });

  test("a run-off that starts before the line holds past it", () => {
    const runOffs = [{ points: [[-50, 6], [0, 12], [50, 6]] as [number, number][] }];
    expect(besideRunOff(runOffs, 0.99, 1, 1200)).toBe(true);
    expect(besideRunOff(runOffs, 0.02, 1, 1200)).toBe(true);
    expect(besideRunOff(runOffs, 0.5, 1, 1200)).toBe(false);
  });

  test("a street leads out of a run-off, and the road's barrier starts again past it", () => {
    const lapLengthM = ring().getLength();
    const runOff: RunOffWall = {
      points: [[100, 6], [120, 10], [122, 30], [122, 50]],
      street: { fromM: 140, points: [[136, 10], [135, 30], [135, 50]], stripedM: 3 },
    };
    expect(besideRunOff([runOff], 130 / lapLengthM, 1, lapLengthM)).toBe(true);
    expect(besideRunOff([runOff], 145 / lapLengthM, 1, lapLengthM)).toBe(false);

    const position = buildBarrierGeometry(ring(), HALF_WIDTH_M, 1, SAMPLES, null, { runOffs: [runOff] })!.wall.getAttribute("position");
    let inMouth = 0;
    let far = 0;
    for (let i = 0; i < position.count; i++) {
      const [x, z] = [position.getX(i), position.getZ(i)];
      const [m, away] = [Math.atan2(z, x) * RADIUS_M, Math.abs(Math.hypot(x, z) - RADIUS_M)];
      if (away > 45) far++;
      if (m > 125 && m < 132 && away > 12) inMouth++;
    }
    expect(far).toBeGreaterThan(0);
    expect(inMouth).toBe(0);
  });

  test("a run-off's floor lies level with the road, faces up and reaches its wall", () => {
    const runOff: RunOffWall = { points: [[100, 6], [120, 20], [160, 20], [180, 6]] };
    const floor = buildRunOffFloor(ring(), HALF_WIDTH_M, 1, null, null, [runOff]);
    const position = floor.getAttribute("position");
    const index = floor.getIndex()!;
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    let areaM2 = 0;
    for (let i = 0; i < index.count; i += 3) {
      [a, b, c].forEach((p, k) => p.fromBufferAttribute(position, index.getX(i + k)));
      const up = b.clone().sub(a).cross(c.clone().sub(a)).y;
      expect(up).toBeGreaterThanOrEqual(0);
      areaM2 += up / 2;
    }
    expect(Array.from({ length: position.count }, (_, i) => position.getY(i)).every((y) => Math.abs(y - 1) < 1e-6)).toBe(true);
    // Forty metres at fifteen deep, and the two slants beside them.
    expect(areaM2).toBeGreaterThan(750);
    expect(areaM2).toBeLessThan(1100);
    expect(Math.max(...lateralDistances(floor))).toBeGreaterThan(19.5);
  });

  test("paint lies just over the run-off's floor", () => {
    expect(buildRunOffPaint(ring(), [{ points: [[0, 6], [20, 6]] }], 1)).toBeNull();
    const paint = buildRunOffPaint(ring(), [
      { points: [[0, 6], [20, 6]], paint: [[[5, 8], [7, 8], [7, 12], [5, 12]]] },
    ], 1)!.getAttribute("position");
    expect(paint.count).toBe(6);
    expect(paint.getY(0)).toBeGreaterThan(1);
    expect(paint.getY(0)).toBeLessThan(1.1);
  });

  test("a hump behind the kerb rises off the floor and comes down to it at both ends", () => {
    const hump = buildRunOffPaint(ring(), [{ points: [[0, 6], [20, 6]], hump: [[4, 7], [10, 7], [16, 7]] }], 1)!;
    const position = hump.getAttribute("position");
    const heights = Array.from({ length: position.count }, (_, i) => position.getY(i));
    expect(Math.max(...heights)).toBeGreaterThan(1.12);
    expect(Math.max(...heights)).toBeLessThan(1.3);
    expect(heights[0]).toBeLessThan(1.05);
    expect(heights[heights.length - 1]).toBeLessThan(1.05);
    expect(hump.getAttribute("color").count).toBe(position.count);
  });
});
