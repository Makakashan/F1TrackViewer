import { expect, test } from "bun:test";
import { Vector3 } from "three";

import { floodlight, lampLight } from "../../src/lib/env/floodlight";

const LAP = [
  { x: -800, z: -500 },
  { x: 900, z: -500 },
  { x: 900, z: 600 },
  { x: -800, z: 600 },
];
const MASTS = [{ x: 60, z: 40 }];

test("the lap is fully lit, the country round it is dark, a mast lights its own ground", () => {
  const lightAt = lampLight(LAP, MASTS);
  expect(lightAt(0, -500)).toBe(1);
  expect(lightAt(0, -2000)).toBe(0);
  expect(lampLight(LAP, [])(60, 40)).toBe(0);
  expect(lightAt(60, 40)).toBeGreaterThan(0.4);
});

test("a light's picture lands where the light throws it", () => {
  const { position, target, angle, pools } = floodlight(LAP, lampLight(LAP, []), 20, 35, 52);
  const { data, width } = pools.image as { data: Uint8Array; width: number };
  // The middle of the picture is what the light is aimed at: the infield, out of reach of the lap's lamps.
  expect(target.toArray()).toEqual([50, 20, 50]);
  expect(data[(Math.floor(width / 2) * width + Math.floor(width / 2)) * 4]).toBe(0);
  const spread = (x: number, z: number) => target.clone().sub(position).angleTo(new Vector3(x, 20, z).sub(position));
  for (const { x, z } of LAP) expect(spread(x, z)).toBeLessThan(angle * 0.9);
  expect(Math.max(...data)).toBe(255);
});
