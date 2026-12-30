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
const reach = (points: { z: number }[]) => Math.min(...points.map(({ z }) => z));

test("the pit building leaves the teams' stretch of its ground floor to the pit lane's garages", () => {
  const points = built({ kind: "tented-pits", front: [[0, 0], [296, 0]], depthM: 23, teams: [[58.9, 97], [101, 146]] });
  const doors = points.filter(({ y, z }) => y < 3.95 && z < 2);
  expect(doors.length).toBeGreaterThan(0);
  expect(doors.some(({ x }) => (x > 60 && x < 96) || (x > 102 && x < 145))).toBe(false);
});

test("its middle stands out over the pit lane, above the cars", () => {
  const points = built({ kind: "tented-pits", front: [[0, 0], [296, 0]], depthM: 23, teams: [] });
  const middle = points.filter(({ x }) => x > 85 && x < 155);
  expect(reach(middle.filter(({ y }) => y > 4))).toBeLessThan(-2.5);
  expect(reach(middle.filter(({ y }) => y < 3.8))).toBeGreaterThanOrEqual(0);
});

test("the white beams reach out behind the roof they carry", () => {
  const points = built({ kind: "beam-stand", front: [[0, 0], [126, 0]], depthM: 27, baseM: 0, seatsM: [7.2, 17], roofM: [20.6, 20], beams: 14, floors: 2 });
  const over = points.filter(({ y }) => y > 20.2);
  expect(Math.max(...over.map(({ z }) => z))).toBeGreaterThan(30);
  expect(Math.max(...points.map(({ y }) => y))).toBeLessThan(23);
});

test("a tent over a stand is open towards the road", () => {
  const points = built({ kind: "open-tent", front: [[0, 0], [30, 0]], depthM: 18, baseM: 0, heightM: 12, ridgeM: 2.5 });
  expect(Math.max(...points.map(({ y }) => y))).toBeCloseTo(14.6, 0);
  // In front of the seats there are only its posts.
  expect(points.filter(({ y, z }) => y < 11 && z < 1).every(({ x }) => Math.abs(x - Math.round(x / 5) * 5) < 0.2)).toBe(true);
});

test("the half-timbered house keeps its ridge inside its walls and its terraces past the far gable", () => {
  const points = built({ kind: "timbered-house", front: [[0, 0], [13, 0]], depthM: 8, baseM: 0, eaveM: 6.5, ridgeM: 3, terraceM: 9 });
  const ridge = points.filter(({ y, x }) => y > 9.4 && y < 9.6 && x < 9);
  expect(ridge.every(({ z }) => Math.abs(z - 4) < 0.6)).toBe(true);
  expect(Math.max(...points.map(({ x }) => x))).toBeCloseTo(22, 0);
});

test("the timekeepers' tower is widest under its roof", () => {
  const points = built({ kind: "race-tower", centre: [0, 0], radiusM: 7, heightM: 21 });
  const widest = points.reduce((a, c) => (Math.hypot(c.x, c.z) > Math.hypot(a.x, a.z) ? c : a));
  expect(widest.y).toBeCloseTo(18.4, 1);
  expect(Math.max(...points.map(({ y }) => y))).toBeCloseTo(21, 1);
});
