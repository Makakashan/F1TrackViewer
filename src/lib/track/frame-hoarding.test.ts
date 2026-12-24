import { expect, test } from "bun:test";
import * as THREE from "three";

import { buildFrameHoarding, FRAME } from "./frame-hoarding";

test("a hoarding stands on the ground beside the road and leaves the road clear under it", () => {
  const frame = buildFrameHoarding(-6, 9, (across, over, along) => new THREE.Vector3(across, over, along));
  const { array, count } = frame.getAttribute("position");
  let [lowest, lowestOverRoad] = [Infinity, Infinity];
  for (let i = 0; i < count; i++) {
    const [across, over] = [array[i * 3], array[i * 3 + 1]];
    lowest = Math.min(lowest, over);
    if (across > -5.5 && across < 8.5) lowestOverRoad = Math.min(lowestOverRoad, over);
  }
  expect(lowest).toBeCloseTo(0, 5);
  expect(lowestOverRoad).toBeGreaterThan(FRAME.bottomM - 0.2);
});
