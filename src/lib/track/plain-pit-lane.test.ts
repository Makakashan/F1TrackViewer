import { expect, test } from "bun:test";
import * as THREE from "three";
import { plainPitLane } from "./plain-pit-lane";

/** A lap of two long straights. */
const curve = new THREE.CatmullRomCurve3(
  [[-500, -100], [0, -100], [500, -100], [600, 0], [500, 100], [0, 100], [-500, 100], [-600, 0]].map(([x, z]) => new THREE.Vector3(x, 0, z)),
  true,
);
const reach = (id: string) => Math.max(...plainPitLane(id, curve, 6, 0.1).lane.map(({ outer }) => outer ?? 0));

test("a plain pit lane keeps off the houses of a tight town, and takes its room elsewhere", () => {
  expect(reach("")).toBe(18);
  expect(reach("br-1940")).toBeLessThanOrEqual(15);
  expect(reach("sg-2008")).toBeLessThan(14.5);
});
