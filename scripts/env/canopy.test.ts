import { expect, test } from "bun:test";

import { TREE_STRIDE } from "../../src/lib/env/trees";
import { loadCircuitCoords } from "./circuit";
import { findTrees, guessCanopy, packTrees, pitGround, woodFloor } from "./canopy";
import { COVER } from "./land-cover";
import type { StreetWay } from "./overpass";
import type { ScenePlane } from "./plane";
import type { Raster } from "./raster";

// Metres straight through, north up: lon is x and lat is -z.
const plane = { x: (lon: number) => lon, z: (lat: number) => -lat } as ScenePlane;
const CELL = 4;
const SIDE = 51;
const reach = CELL * (SIDE - 1);

/** Ten metres of leaves everywhere. */
const forest = (tall = 10) =>
  ({ header: { bbox: { minLon: 0, maxLon: reach, minLat: -reach, maxLat: 0 }, width: SIDE, height: SIDE }, data: new Float32Array(SIDE * SIDE).fill(tall) }) as unknown as Raster;

const find = (over: Partial<{ mnh: Raster; roofs: { x: number; z: number }[][]; streets: StreetWay[]; isTaken: (x: number, z: number) => boolean; ground: (x: number, z: number) => number; spruces: { fromM: number; toM: number } }> = {}) =>
  findTrees(over.mnh ?? forest(), plane, over.roofs ?? [], over.streets ?? [], over.isTaken ?? (() => false), over.ground ?? (() => 3), (x) => x, 10, undefined, over.spruces);

test("a wood is trees a crown apart, clear of the lap, nearest first", async () => {
  const trees = await find();
  expect(trees.length).toBeGreaterThan(300);
  trees.forEach((tree, i) => {
    expect(tree.x).toBeGreaterThanOrEqual(10);
    expect(tree.y).toBe(3);
    if (i) expect(tree.x).toBeGreaterThanOrEqual(trees[i - 1].x);
    for (const other of trees.slice(i + 1)) expect(Math.hypot(tree.x - other.x, tree.z - other.z)).toBeGreaterThanOrEqual(5);
  });
  expect(await find()).toEqual(trees);
});

test("a roof, a road, a stand and a mast over the water are not trees", async () => {
  const roof = [[60, 60], [100, 60], [100, 100], [60, 100]].map(([x, z]) => ({ x, z }));
  const street = { points: [[0, -150], [reach, -150]], lanes: 8 } as unknown as StreetWay;
  const isJetty = (z: number) => z > 26 && z < 34;
  const trees = await find({
    roofs: [roof],
    streets: [street],
    isTaken: (x) => x > 180,
    ground: (_, z) => (z < 50 && !isJetty(z) ? Number.NaN : 3),
  });
  expect(trees.length).toBeGreaterThan(50);
  for (const { x, z } of trees) {
    expect(x > 60 && x < 100 && z > 60 && z < 100).toBe(false);
    expect(Math.abs(z - 150)).toBeGreaterThan(2);
    expect(x).toBeLessThanOrEqual(180);
    expect(z).toBeGreaterThan(48);
  }
});

test("hedges and cranes are left out", async () => {
  expect(await find({ mnh: forest(1.5) })).toEqual([]);
  expect(await find({ mnh: forest(60) })).toEqual([]);
});

test("where spruces grow, a tree of 35 metres is one, and slim", async () => {
  const spruces = await find({ mnh: forest(35), spruces: { fromM: 13, toM: 42 } });
  expect(spruces.length).toBeGreaterThan(100);
  for (const { crownM, heightM } of spruces) expect(crownM / heightM).toBeLessThan(0.2);
});

test("grass grows under a wood and not under a tree in a street", async () => {
  const wood = await find();
  expect(woodFloor(wood).length).toBeGreaterThan(wood.length * 0.9);
  expect(woodFloor([wood[0]])).toEqual([]);
});

test("trees are packed in decimetres", () => {
  const packed = packTrees([{ x: -12.34, y: 5, z: 300.06, heightM: 9.5, crownM: 3.2 }]);
  expect([...packed]).toEqual([-123, 50, 3001, 95, 32]);
  expect(packed.length).toBe(TREE_STRIDE);
});

test("the pits' ground reaches from the lap to the far edge of the lane, and is nobody's where there are no pits", async () => {
  const ring = pitGround("mc-1929", await loadCircuitCoords("mc-1929"));
  const area = Math.abs(ring.reduce((sum, { x, z }, i) => sum + x * ring[(i + 1) % ring.length].z - ring[(i + 1) % ring.length].x * z, 0)) / 2;
  expect(area).toBeGreaterThan(8000);
  expect(area).toBeLessThan(18000);
  expect(pitGround("nowhere", [[0, 0]])).toEqual([]);
});

test("with no laser, the satellite's woods and the map's own trees get a height, and open ground none", async () => {
  const at = { ...plane, lon: (x: number) => x, lat: (z: number) => -z } as ScenePlane;
  const bbox = { minLon: 0, maxLon: 400, minLat: -200, maxLat: 0 };
  const ways = [{ kind: "tree", points: [[40, -40]] }, { kind: "tree_row", points: [[100, -50], [190, -50]] }] as Parameters<typeof guessCanopy>[0];
  const { header, data } = await guessCanopy(ways, bbox, at, async (lon) => (lon > 300 ? COVER.trees : 30));
  const tall = Array.from(data, (metres, i) => ({ x: (i % header.width) * 5, metres })).filter(({ metres }) => metres > 0);
  expect(tall.filter(({ x }) => x < 280).length).toBe(1 + 10);
  expect(tall.some(({ x }) => x > 380)).toBe(true);
  for (const { metres } of tall) expect(metres).toBeGreaterThan(6);
});
