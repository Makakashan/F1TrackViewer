import { expect, test } from "bun:test";
import { sealedShare, TOWN } from "./gardens";
import type { BuildingWay, StreetWay } from "./overpass";
import type { ScenePlane } from "./plane";

const PLANE = { x: (lon: number) => lon, z: (lat: number) => lat } as ScenePlane;
const AREA = { minX: 0, minZ: 0, widthM: 400, depthM: 400 };
const CELL_M = 8;
const STREET = { points: [[0, 200], [400, 200]], lanes: 7, area: false } as unknown as StreetWay;

/** Houses 12 m square, one to every `gap` metres each way. */
const rows = (gap: number): BuildingWay[] => {
  const houses: BuildingWay[] = [];
  for (let x = 0; x < 400; x += gap) {
    for (let z = 0; z < 400; z += gap) {
      houses.push({ id: `way/${x}-${z}`, footprint: [[x, z], [x + 12, z], [x + 12, z + 12], [x, z + 12]], tags: {} });
    }
  }
  return houses;
};
const shareWith = async (gap: number) => {
  const share = await sealedShare(AREA, CELL_M, TOWN.spreadM, PLANE, rows(gap), [STREET]);
  return share[25 * 50 + 25] / 255;
};

test("villas stand in gardens and a town's street does not", async () => {
  expect(await shareWith(30)).toBeLessThan(TOWN.share);
  expect(await shareWith(15)).toBeGreaterThan(TOWN.share);
});
