import { expect, test } from "bun:test";
import * as THREE from "three";

import { FOOT_M } from "./gantry-parts";
import { buildTrussGantry, TRUSS } from "./truss-gantry";

test("a truss gantry sinks its feet beside the road and keeps clear of the road between its legs", () => {
  const tubes = buildTrussGantry(-18, 11, (across, over, along) => new THREE.Vector3(across, over, along));
  const { array, count } = tubes.getAttribute("position");
  let [lowest, lowestOverRoad] = [Infinity, Infinity];
  for (let i = 0; i < count; i++) {
    const [across, over] = [array[i * 3], array[i * 3 + 1]];
    lowest = Math.min(lowest, over);
    if (Math.abs(across) < 7) lowestOverRoad = Math.min(lowestOverRoad, over);
  }
  expect(Math.abs(lowest - FOOT_M)).toBeLessThan(0.3);
  expect(lowestOverRoad).toBeGreaterThan(TRUSS.bottomM - 0.3);
});
