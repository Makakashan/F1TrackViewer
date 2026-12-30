import { expect, test } from "bun:test";

import { buildLandmarks, type Landmark } from "./landmarks";
import type { ScenePlane } from "./plane";

// Metres straight through: lon is x, lat is z. The ground is level at zero.
const plane = { x: (lon: number) => lon, z: (lat: number) => lat } as ScenePlane;

function built(landmark: Landmark) {
  const { positions } = buildLandmarks([landmark], plane, () => 0);
  expect(positions.every(Number.isFinite)).toBe(true);
  return Array.from({ length: positions.length / 3 }, (_, i) => ({ x: positions[i * 3], y: positions[i * 3 + 1], z: positions[i * 3 + 2] }));
}
const top = (points: { y: number }[]) => Math.max(...points.map(({ y }) => y));

test("the box on the stand's roof lies over its own stretch of it and nowhere else", () => {
  const points = built({ kind: "pleated-stand", front: [[0, 0], [300, 0]], depthM: 18, baseM: 0, seatsM: [3, 9], eaveM: 13.5, wing: [100, 196] });
  expect(top(points)).toBeGreaterThan(25);
  expect(top(points.filter(({ x }) => x < 96 || x > 200))).toBeLessThan(17);
});

test("a stand without one is only its roof", () => {
  expect(top(built({ kind: "pleated-stand", front: [[0, 0], [60, 0]], depthM: 26, baseM: 0, seatsM: [3, 10], eaveM: 14 }))).toBeLessThan(18);
});

test("the pit building leaves the teams' stretch of its ground floor to the pit lane's garages", () => {
  const points = built({ kind: "ring-pits", front: [[0, 0], [291, 0]], depthM: 23.6, teams: [[95, 175], [181, 261]] });
  const doors = points.filter(({ x, y, z }) => y < 4 && z > 1 && z < 2.5 && x > 68);
  expect(doors.length).toBeGreaterThan(0);
  expect(doors.some(({ x }) => (x > 96 && x < 174) || (x > 182 && x < 260))).toBe(false);
});

test("race control leans out over the lane as it rises", () => {
  const tower = built({ kind: "ring-pits", front: [[0, 0], [291, 0]], depthM: 23.6, teams: [] }).filter(({ x }) => Math.abs(x - 17) < 1e-6);
  const reach = (of: typeof tower) => Math.min(...of.map(({ z }) => z));
  expect(reach(tower.filter(({ y }) => y > 13))).toBeLessThan(reach(tower.filter(({ y }) => y < 4)) - 5);
});

test("the bull is inside its arch, on the bearing it is given", () => {
  const points = built({ kind: "bull", centre: [0, 0], headingDeg: 90 });
  expect(top(points)).toBeGreaterThan(15);
  // Nothing of it but the horns reaches further ahead than the muzzle, and the arch spans it from side to side.
  expect(Math.max(...points.map(({ x }) => x))).toBeLessThan(10.5);
  expect(Math.max(...points.map(({ z }) => z)) - Math.min(...points.map(({ z }) => z))).toBeGreaterThan(25);
});

test("letters on the grass read from left to right to whoever faces them", () => {
  // Walked with the letters on the right: whoever faces them has the front's end on the left.
  const front: [[number, number], [number, number]] = [[0, 0], [20, 0]];
  const one = built({ kind: "letters", front, depthM: 0.3, text: "I ", color: "#ffffff" });
  expect(Math.min(...one.map(({ x }) => x))).toBeGreaterThan(10);
});

test("a big screen hangs clear of the ground on its poles", () => {
  const points = built({ kind: "big-screen", front: [[0, 0], [10, 0]], depthM: 1.4, widthM: 10, heightM: 6, footM: 5 });
  expect(top(points)).toBeCloseTo(10.9, 1);
});
