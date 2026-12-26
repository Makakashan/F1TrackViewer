import { expect, test } from "bun:test";
import * as THREE from "three";

import { FOOT_M } from "./gantry-parts";
import { buildFootbridge, FOOTBRIDGE } from "./footbridge";

test("a footbridge sinks its feet beside the road and leaves the road clear under it", () => {
  const bridge = buildFootbridge(-7, 9, (across, over, along) => new THREE.Vector3(across, over, along));
  const { array, count } = bridge.getAttribute("position");
  let [lowest, lowestOverRoad] = [Infinity, Infinity];
  for (let i = 0; i < count; i++) {
    const [across, over] = [array[i * 3], array[i * 3 + 1]];
    lowest = Math.min(lowest, over);
    if (across > -6.5 && across < 8.5) lowestOverRoad = Math.min(lowestOverRoad, over);
  }
  expect(lowest).toBeCloseTo(FOOT_M, 5);
  expect(lowestOverRoad).toBeGreaterThan(FOOTBRIDGE.bottomM - 0.5);
});
