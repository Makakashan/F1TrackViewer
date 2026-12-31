import { describe, expect, test } from "bun:test";
import { boxHouses, HOUSES_M, scatterTrees, shelterOf } from "./outskirts";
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

  test("a tower is not of the brick the town under it is", () => {
    const town = [house(200, 50, SQUARE, { height: "90" }), house(300, 50, SQUARE, { height: "9" })];
    const packed = boxHouses(town, PLANE, { ...structuredClone(PAINT), towers: ["#444444"] } as never, BLOCK, () => false);
    expect([packed[6] % 256, packed[13] % 256]).toEqual([1, 0]);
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

describe("trees past the block", () => {
  const past = ({ x, z }: { x: number; z: number }) => Math.max(Math.abs(x), Math.abs(z)) - 100;
  const trees = scatterTrees(BLOCK, new Int16Array(), () => 1);

  test("they start at its edge and thin out", () => {
    expect(Math.min(...trees.map(past))).toBeGreaterThan(0);
    const per = (from: number, to: number) =>
      trees.filter((tree) => past(tree) > from && past(tree) <= to).length / ((100 + to) ** 2 - (100 + from) ** 2);
    expect(per(0, 200)).toBeGreaterThan(2 * per(400, 600));
  });

  test("none stands in a house or where nothing grows", () => {
    const [x, z] = [300, 0];
    const house = Int16Array.from([x * 2, z * 2, 2000, 1000, 100, 0, 0]);
    const inside = (tree: { x: number; z: number }) => Math.abs(tree.x - x) < 100 && Math.abs(tree.z - z) < 50;
    expect(trees.some(inside)).toBe(true);
    expect(scatterTrees(BLOCK, house, () => 1).some(inside)).toBe(false);
    expect(scatterTrees(BLOCK, new Int16Array(), () => 0)).toHaveLength(0);
  });
});

test("water is calm between quays and not off an open shore", () => {
  // Land down the left with a basin in it, open to the sea through a gap.
  const [width, height] = [60, 40];
  const isWet = (col: number, row: number) => col >= 30 || (col >= 10 && row >= 12 && row < 28 && !(col === 29 && (row < 18 || row > 21)));
  const wet = Uint8Array.from({ length: width * height }, (_, i) => Number(isWet(i % width, Math.floor(i / width))));
  const calm = shelterOf(wet, width, height, 25);
  const at = (col: number, row: number) => calm[row * width + col];
  expect(at(16, 20)).toBeGreaterThan(0.9);
  expect(at(34, 20)).toBe(0);
  expect(at(58, 20)).toBe(0);
  expect(at(2, 2)).toBe(0);
});
