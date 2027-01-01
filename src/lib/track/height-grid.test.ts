import { expect, test } from "bun:test";
import * as THREE from "three";
import { heightsOf, meetAt, sinkUnder } from "./height-grid";

const CELL_M = 0.5;

/** A level sheet round the middle, or off it to the side. */
function sheet(widthM: number, lengthM: number, y: number, x = 0, pieces = 1) {
  return new THREE.PlaneGeometry(widthM, lengthM, pieces, pieces).rotateX(-Math.PI / 2).translate(x, y, 0).toNonIndexed();
}
const heights = (geometry: THREE.BufferGeometry) => {
  const position = geometry.getAttribute("position");
  return Array.from({ length: position.count }, (_, i) => ({ x: position.getX(i), y: position.getY(i) }));
};

test("ground goes under a floor, and a triangle wider than the floor with it", () => {
  const floor = heightsOf(sheet(6, 40, 1), CELL_M, Math.min);
  const ground = sheet(60, 60, 1.4, 0, 5);
  sinkUnder(floor, ground, 0.05);
  const over = heightsOf(ground, CELL_M, Math.max);
  for (const x of [-2, 0, 2]) expect(over.at(x, 0)!).toBeLessThan(1);
});

test("ground that goes down does not tear along its joints", () => {
  const ground = sheet(60, 60, 1.4, 0, 9);
  sinkUnder(heightsOf(sheet(6, 40, 1, 3), CELL_M, Math.min), ground, 0.05);
  const position = ground.getAttribute("position");
  const corners = new Map<string, number>();
  for (let i = 0; i < position.count; i++) {
    const at = `${position.getX(i).toFixed(3)} ${position.getZ(i).toFixed(3)}`;
    expect(position.getY(i)).toBeCloseTo(corners.get(at) ?? position.getY(i), 5);
    corners.set(at, position.getY(i));
  }
});

test("what stands well over a floor is left there", () => {
  const roof = sheet(4, 4, 6);
  sinkUnder(heightsOf(sheet(6, 40, 1), CELL_M, Math.min), roof, 0.05, undefined, 0.6);
  expect(heights(roof).every(({ y }) => y === 6)).toBe(true);
});

test("a road crossing another goes just under it, from below or from above, and meets its edge", () => {
  for (const level of [0.4, 1.1]) {
    const road = sheet(60, 8, level, 0, 40);
    meetAt(road, sheet(14, 200, 1), CELL_M, -0.08, Infinity)(road);
    for (const { x, y } of heights(road)) {
      if (Math.abs(x) < 6) expect(y).toBeCloseTo(0.92, 3);
      if (Math.abs(x) > 7.5 && Math.abs(x) < 9) expect(y).toBeGreaterThan(0.8);
    }
  }
});

test("a road beside another is left as it lies", () => {
  const road = sheet(6, 40, -1, 10, 8);
  meetAt(road, sheet(14, 200, 1), CELL_M, -0.08, Infinity)(road);
  expect(heights(road).every(({ y }) => y === -1)).toBe(true);
});
