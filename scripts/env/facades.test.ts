import { describe, expect, test } from "bun:test";
import { FACADE_KINDS, FACADE_LEAD, FACADE_SPAN, facadeCode } from "../../src/lib/env/facade-paint";
import { baysAlong, dressWall, facadeFor } from "./facades";
import { createMesh } from "./mesh";

const house = { building: "yes", isTiled: false, heightM: 12, baseM: 0, seed: 1 };

describe("facadeFor", () => {
  test("nobody lives in a church", () => {
    expect(facadeFor({ ...house, building: "church" })).toBeNull();
  });
  test("a tiled house has shutters, whatever its height", () => {
    for (const heightM of [6, 30]) expect(facadeFor({ ...house, isTiled: true, heightM })!.code % 8).toBe(FACADE_KINDS.shutters);
  });
  test("what a photograph shows wins over the guess", () => {
    expect(facadeFor({ ...house, building: "church", surveyed: "palace" })!.code % 8).toBe(FACADE_KINDS.palace);
    expect(facadeFor({ ...house, surveyed: "bare" })).toBeNull();
  });
  test("storeys fill the wall and none is a crawl space", () => {
    for (let heightM = 3; heightM < 60; heightM += 0.1) {
      const { storeyM } = facadeFor({ ...house, heightM })!;
      const storeys = heightM / storeyM;
      expect(Math.abs(storeys - Math.round(storeys))).toBeLessThan(1e-6);
      expect(storeyM).toBeGreaterThan(2.4);
      expect(storeyM).toBeLessThan(5);
    }
  });
});

describe("baysAlong", () => {
  test("every wall of a box holds whole bays", () => {
    const box = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 7 }, { x: 0, z: 7 }];
    expect(baysAlong(box, 3)).toEqual([[0, 3], [0, 2], [0, 3], [0, 2]]);
  });
  test("a wall cut into pieces counts on across the cuts", () => {
    const cut = [{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 7 }, { x: 0, z: 7 }];
    const [first, second] = baysAlong(cut, 3) as [number, number][];
    expect(first[1]).toBe(second[0]);
    expect(second[1]).toBeCloseTo(3);
  });
  test("a wall too short for a window has none", () => {
    const sliver = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 1 }, { x: 0, z: 1 }];
    expect(baysAlong(sliver, 3)).toEqual([[0, 3], null, [0, 3], null]);
  });
  test("a wall never runs into the next one's dress", () => {
    const long = [{ x: 0, z: 0 }, { x: 5000, z: 0 }, { x: 5000, z: 5 }, { x: 0, z: 5 }];
    expect(baysAlong(long, 3)[0]![1]).toBeLessThan(FACADE_SPAN - FACADE_LEAD + 1);
  });
});

test("a wall's vertices say how it is dressed, and those before it stay bare", () => {
  const mesh = createMesh();
  mesh.positions.push(9, 9, 9, 0, 5, 0, 10, 11, 0);
  dressWall(mesh, 1, { x: 0, z: 0 }, { x: 10, z: 0 }, [0, 3], { code: 6, bayM: 3, storeyM: 3, baseM: 5 });
  const start = 6 * FACADE_SPAN + FACADE_LEAD;
  expect(mesh.facade).toEqual([0, 0, start, 0, start + 3, 2]);
});

test("every dress has a code of its own", () => {
  const codes = new Set<number>();
  for (const kind of Object.keys(FACADE_KINDS) as (keyof typeof FACADE_KINDS)[])
    for (let shade = 0; shade < 8; shade++)
      for (const hasShops of [false, true]) codes.add(facadeCode({ kind, shade, hasShops }));
  expect(codes.size).toBe(16 * Object.keys(FACADE_KINDS).length);
});
