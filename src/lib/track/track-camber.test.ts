import { expect, test } from "bun:test";
import * as THREE from "three";

import { buildCamberLay, buildLapIndex, riseAt, type TrackCamber } from "./track-camber";

/** Clockwise from above, as x east and z south go: the outside is on the left. */
const ring = new THREE.CatmullRomCurve3(
  Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * 2 * Math.PI;
    return new THREE.Vector3(100 * Math.cos(a), 5, 100 * Math.sin(a));
  }),
  true,
);
/** A tenth down to the right over the first half of the lap, level over the second. */
const camber: TrackCamber = {
  fromM: -10,
  stepM: 5,
  rises: Array.from({ length: 80 }, (_, i) => (i <= 40 ? [1, 0.5, 0, -0.5, -1] : [0, 0, 0, 0, 0])),
};

test("a rise is read between its rows and columns, and carries on past the last", () => {
  expect(riseAt(camber, 0.25, -7.5)).toBeCloseTo(0.75);
  expect(riseAt(camber, 0.25, 40)).toBeCloseTo(-1);
  expect(riseAt(camber, 40.5 / 80, 10)).toBeCloseTo(-0.5);
  expect(riseAt(camber, 1.25, 10)).toBeCloseTo(-1);
});

test("a point finds its share of the lap and the side it lies on", () => {
  const corners: [number, number][] = [[0, 0], [100, 0], [100, 100], [0, 100]];
  const line = corners.flatMap(([x, z], i) => {
    const [toX, toZ] = corners[(i + 1) % 4];
    return Array.from({ length: 20 }, (_, k): [number, number] => [x + ((toX - x) * k) / 20, z + ((toZ - z) * k) / 20]);
  });
  const placeOf = buildLapIndex(line);
  const place = placeOf(50, 6)!;
  expect(place.s).toBeCloseTo(0.125);
  expect(place.offsetM).toBeCloseTo(6);
  expect(place.right).toEqual([-0, 1]);
  expect(placeOf(50, -6)!.offsetM).toBeCloseTo(-6);
  expect(placeOf(-300, 0)).toBeNull();
});

test("what lies on the road tilts with it, and its light too", () => {
  const plane = new THREE.PlaneGeometry(8, 2).rotateX(-Math.PI / 2).translate(0, 5, 100);
  buildCamberLay(ring, camber)(plane);
  const [position, normal] = [plane.getAttribute("position"), plane.getAttribute("normal")];
  // A quarter of the way round, where right is towards the middle.
  for (let i = 0; i < position.count; i++) expect(position.getY(i)).toBeCloseTo(5 + (position.getZ(i) - 100) * 0.1, 1);
  expect(normal.getY(0)).toBeCloseTo(1 / Math.hypot(1, 0.1), 2);
  expect(normal.getZ(0)).toBeCloseTo(-0.1, 1);
});
