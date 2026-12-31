import { expect, test } from "bun:test";
import * as THREE from "three";

import { FOOT_M } from "./gantry-parts";
import { buildArmHoarding, buildFrameHoarding, FRAME } from "./frame-hoarding";

test("a hoarding sinks its feet beside the road and leaves the road clear under it", () => {
  const frame = buildFrameHoarding(-6, 9, (across, over, along) => new THREE.Vector3(across, over, along));
  const { array, count } = frame.getAttribute("position");
  let [lowest, lowestOverRoad] = [Infinity, Infinity];
  for (let i = 0; i < count; i++) {
    const [across, over] = [array[i * 3], array[i * 3 + 1]];
    lowest = Math.min(lowest, over);
    if (across > -5.5 && across < 8.5) lowestOverRoad = Math.min(lowestOverRoad, over);
  }
  expect(lowest).toBeCloseTo(FOOT_M, 5);
  expect(lowestOverRoad).toBeGreaterThan(FRAME.bottomM - 0.2);
});

test("an arm stands at the further side of the road, and at the pit wall over the lane", () => {
  const mastAt = (fromM: number, toM: number) => {
    const { array, count } = buildArmHoarding(fromM, toM, (across, over, along) => new THREE.Vector3(across, over, along)).getAttribute("position");
    const feet = Array.from({ length: count }, (_, i) => i * 3).filter((i) => array[i + 1] < 0).map((i) => array[i]);
    return feet.reduce((sum, across) => sum + across, 0) / feet.length;
  };
  expect(mastAt(-20, 7)).toBeCloseTo(-19.2, 5);
  expect(mastAt(-8, 16)).toBeCloseTo(15.2, 5);
  expect(mastAt(10.4, 17.6)).toBeCloseTo(11.2, 5);
  expect(mastAt(-17.6, -10.4)).toBeCloseTo(-11.2, 5);
});
