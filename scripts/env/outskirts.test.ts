import { describe, expect, test } from "bun:test";
import { boxHouses, HOUSES_M } from "./outskirts";
import type { BuildingWay } from "./overpass";
import type { ScenePlane } from "./plane";

const PLANE = { x: (lon: number) => lon, z: (lat: number) => lat } as ScenePlane;
const PAINT = { roofs: { small: ["#111111"], large: ["#222222"] }, walls: ["#333333"], untaggedM: { small: [6, 6], large: [12, 12] } } as const;
const BLOCK = { minX: -100, minZ: -100, widthM: 200, depthM: 200 };
const house = (x: number, z: number, shape: [number, number][], tags = {}): BuildingWay => ({
  id: "way/1",
  footprint: [...shape, shape[0]].map(([dx, dz]) => [x + dx, z + dz]),
  tags,
});
const SQUARE: [number, number][] = [[0, 0], [10, 0], [10, 10], [0, 10]];
const boxes = (houses: BuildingWay[], isWet = () => false) =>
  boxHouses(houses, PLANE, structuredClone(PAINT) as never, BLOCK, isWet);

describe("houses past the block", () => {
  test("a house stands where it is mapped, as tall as it is tagged", () => {
    const [x, z, across, deep, tall] = boxes([house(200, 50, SQUARE, { height: "21" })]);
    expect([x / 2, z / 2, across / 10, deep / 10, tall / 10]).toEqual([205, 55, 10, 10, 21]);
  });

  test("an L keeps its own area, not its yard's", () => {
    const [, , across, deep] = boxes([house(200, 0, [[0, 0], [20, 0], [20, 10], [10, 10], [10, 20], [0, 20]])]);
    expect((across / 10) * (deep / 10)).toBeCloseTo(300, -1);
  });

  test("the block's own houses, far ones and those over water are left out", () => {
    expect(boxes([house(0, 0, SQUARE), house(200 + HOUSES_M, 0, SQUARE)])).toHaveLength(0);
    expect(boxes([house(200, 0, SQUARE)], () => true)).toHaveLength(0);
    // One across the rim is not in the block, so it is here.
    expect(boxes([house(95, 0, SQUARE)])).toHaveLength(7);
  });
});
