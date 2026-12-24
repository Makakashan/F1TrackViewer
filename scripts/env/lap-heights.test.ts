import { expect, test } from "bun:test";

import { settleOnLap } from "./lap-heights";
import type { ScenePlane } from "./plane";
import { sampleRaster, type Raster } from "./raster";

const M_PER_DEG = 111_320;
const plane = { x: (lon: number) => lon * M_PER_DEG, z: (lat: number) => -lat * M_PER_DEG, lon: (x: number) => x / M_PER_DEG, lat: (z: number) => -z / M_PER_DEG } as ScenePlane;
const half = 1500 / M_PER_DEG;
const SIDE = 101;

test("the ground comes to the lap's heights beside it, keeps its level, and is left alone far away", () => {
  // Flat at 100 m, with a lap that climbs four metres and comes back down.
  const flat = {
    header: { bbox: { minLon: -half, maxLon: half, minLat: -half, maxLat: half }, width: SIDE, height: SIDE, pixelSizeM: { x: 30, y: 30 } },
    data: new Float32Array(SIDE * SIDE).fill(100),
  } as unknown as Raster;
  const coords = Array.from({ length: 121 }, (_, i): [number, number] => {
    const a = (i / 120) * 2 * Math.PI;
    return [(300 * Math.cos(a)) / M_PER_DEG, (300 * Math.sin(a)) / M_PER_DEG];
  });
  const heights = Array.from({ length: 240 }, (_, i) => 500 + 2 * Math.sin((i / 240) * 2 * Math.PI));
  const settled = settleOnLap(flat, coords, plane, { source: "test", heights });
  const at = (x: number, y: number) => sampleRaster(settled, x / M_PER_DEG, y / M_PER_DEG);
  expect(at(0, 300)).toBeCloseTo(102, 0);
  expect(at(0, -300)).toBeCloseTo(98, 0);
  expect(at(300, 0)).toBeCloseTo(100, 0);
  expect(Math.abs(at(0, 1400) - 100)).toBeLessThan(0.2);
});
