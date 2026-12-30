import { expect, test } from "bun:test";
import { Vector3 } from "three";

import { buildLandmarks, type Landmark } from "./landmarks";
import type { ScenePlane } from "./plane";

// Metres straight through: lon is x, lat is z.
const plane = { x: (lon: number) => lon, z: (lat: number) => lat } as ScenePlane;
const GROUND = 7;
const front: [[number, number], [number, number]] = [[0, 0], [90, 0]];

const landmarks: Landmark[] = [
  { kind: "tent-stand", front, depthM: 28, bays: 2, lanterns: true },
  { kind: "truss-stand", front, depthM: 17 },
  { kind: "tent-hall", front, depthM: 25, heightM: 10, bays: 2, masts: 3, blockM: 8 },
  { kind: "block", front, depthM: 20, heightM: 9 },
  { kind: "media-centre", front, depthM: 26 },
  { kind: "canopy-stand", front, depthM: 18 },
  { kind: "round-tower", centre: [45, 15], radiusM: 15, floors: 5 },
  { kind: "carport", front, depthM: 13, heightM: 3 },
  { kind: "air-dome", centre: [45, 15], radiusM: 16, heightM: 14 },
  { kind: "amphitheatre", centre: [45, 5], radiiM: [8, 30], bearings: [130, 230], heightM: 9 },
];

for (const landmark of landmarks) {
  test(`a ${landmark.kind} stands on its ground, behind its front, with a colour at every vertex`, () => {
    const { positions, normals, albedo, indices } = buildLandmarks([landmark], plane, () => GROUND);
    const axis = (k: number) => positions.filter((_, i) => i % 3 === k);
    expect(Math.min(...axis(1))).toBeCloseTo(GROUND - 0.1, 0);
    // A roof reaches a few metres past the walls, no more.
    expect(Math.min(...axis(2))).toBeGreaterThan(-5);
    expect(Math.max(...axis(2))).toBeLessThan(40);
    expect(normals.length).toBe(positions.length);
    expect(albedo!.length).toBe(positions.length);
    expect(Math.max(...indices)).toBeLessThan(positions.length / 3);
    expect(positions.every(Number.isFinite)).toBe(true);
  });
}

test("a carport stands where the ground cannot be read under one of its posts", () => {
  const { positions } = buildLandmarks([{ kind: "carport", front, depthM: 13, heightM: 3 }], plane, (x) => (x === 50 ? Number.NaN : GROUND));
  expect(positions.every(Number.isFinite)).toBe(true);
});

const outline: [number, number][] = [[0, 0], [30, 0], [30, 12], [0, 12]];
const heights = (landmark: Landmark) => buildLandmarks([landmark], plane, () => GROUND).positions.filter((_, i) => i % 3 === 1);

test("flats stand on their deck, on columns, floor over floor, whichever way they are walked", () => {
  for (const ring of [outline, [...outline].reverse()]) {
    const ys = heights({ kind: "storeys", outline: ring, floors: 4, floorM: 3, baseM: 5, stiltsM: 6, blank: [0] });
    expect(Math.min(...ys)).toBeCloseTo(5, 0);
    expect(Math.max(...ys)).toBeGreaterThan(5 + 6 + 4 * 3 - 0.2);
    expect(Math.max(...ys)).toBeLessThan(5 + 6 + 4 * 3 + 2);
  }
});

test("columns before the glass stand on the ground and reach the roof", () => {
  const shops: Landmark = { kind: "storeys", outline, floors: 1, floorM: 4, baseM: 5, blank: [1, 2, 3] };
  const bare = heights(shops);
  const lined = heights({ ...shops, columnsM: 5 });
  // Set in from the corners they stand along 27 m: five bays, six columns of eight triangles.
  expect(lined.length - bare.length).toBe(6 * 8 * 3);
  expect(Math.min(...lined.slice(bare.length))).toBeCloseTo(5, 0);
  expect(Math.max(...lined.slice(bare.length))).toBeCloseTo(9, 0);
});

test("a court is left open in the roof and has balconies of its own, whichever way it is walked", () => {
  const court: [number, number][] = [[10, 7], [20, 7], [20, 13], [10, 13]];
  const block: Landmark = { kind: "storeys", outline: [[0, 0], [30, 0], [30, 20], [0, 20]], floors: 3, floorM: 3, baseM: 5, blank: [0, 1, 2, 3] };
  const roofed = (landmark: Landmark) => {
    const { positions: p } = buildLandmarks([landmark], plane, () => GROUND);
    let area = 0;
    for (let i = 0; i < p.length; i += 9) {
      if ([1, 4, 7].some((k) => Math.abs(p[i + k] - 14.7) > 1e-3)) continue;
      area += Math.abs((p[i + 3] - p[i]) * (p[i + 8] - p[i + 2]) - (p[i + 6] - p[i]) * (p[i + 5] - p[i + 2])) / 2;
    }
    return area;
  };
  for (const ring of [court, [...court].reverse()]) expect(roofed({ ...block, courts: [ring] })).toBeCloseTo(600 - 60, 1);
  expect(heights({ ...block, courts: [court], finsM: 3 }).length)
    .toBeGreaterThan(heights({ ...block, courts: [court] }).length);
});

test("bushes and sunshades stand on the roof they are on, not on the ground", () => {
  for (const landmark of [
    { kind: "shrubs", line: [[0, 0], [30, 0], [60, 0]], widthM: 4, topM: 35 },
    { kind: "parasols", at: [[5, 5], [9, 5]], baseM: 33 },
  ] satisfies Landmark[]) {
    const ys = heights(landmark);
    expect(Math.min(...ys)).toBeGreaterThan(32.8);
    expect(Math.max(...ys)).toBeLessThan(36.5);
  }
});

test("a slab and a sea wall reach from under the sea to their height over it, not over the ground", () => {
  for (const landmark of [
    { kind: "slab", outline, topM: 3 },
    { kind: "sea-wall", line: [[0, 0], [30, 0]], heightM: 3 },
  ] satisfies Landmark[]) {
    const ys = heights(landmark);
    expect(Math.min(...ys)).toBeLessThan(0);
    expect(Math.max(...ys)).toBeCloseTo(3, 1);
  }
});

test("a sea wall's face stands clear of its line, and closes round a corner", () => {
  // Out along x with the sea to the north, then round the corner to the south.
  const wall: Landmark = { kind: "sea-wall", line: [[0, 0], [30, 0], [30, 30]], heightM: 3, plain: true };
  const { positions } = buildLandmarks([wall], plane, () => GROUND);
  const xs = positions.filter((_, i) => i % 3 === 0);
  const zs = positions.filter((_, i) => i % 3 === 2);
  const corner = positions.some((_, i) => i % 3 === 0 && Math.hypot(positions[i] - plane.x(30) - 1.5, positions[i + 2] - plane.z(0) + 1.5) < 0.01);
  expect(Math.min(...zs)).toBeCloseTo(plane.z(0) - 1.5, 1);
  expect(Math.max(...xs)).toBeCloseTo(plane.x(30) + 1.5, 1);
  expect(corner).toBe(true);
});

test("a slab's corners stand at their own heights, whichever way it is walked", () => {
  const tops = [3, 4, 5, 6];
  for (const [ring, topM] of [[outline, tops], [[...outline].reverse(), [...tops].reverse()]] as const) {
    const { positions } = buildLandmarks([{ kind: "slab", outline: [...ring], topM: [...topM], footM: 1 }], plane, () => GROUND);
    ring.forEach(([lon, lat], i) => {
      const [x, z] = [plane.x(lon), plane.z(lat)];
      const over = positions.filter((_, k) => k % 3 === 1 && Math.hypot(positions[k - 1] - x, positions[k + 1] - z) < 1e-3);
      expect([Math.min(...over), Math.max(...over)]).toEqual([1, topM[i]]);
    });
  }
});

test("boulders lie along their shore, from above the water to under it, the same on every bake", () => {
  const rocks: Landmark = { kind: "riprap", line: [[0, 0], [30, 0], [60, 0]], widthM: 5, topM: 1.2 };
  const { positions } = buildLandmarks([rocks], plane, () => GROUND);
  const axis = (k: number) => positions.filter((_, i) => i % 3 === k);
  expect(Math.min(...axis(1))).toBeLessThan(0);
  expect(Math.max(...axis(1))).toBeLessThan(2);
  expect(Math.min(...axis(0))).toBeGreaterThan(-2);
  expect(Math.max(...axis(0))).toBeLessThan(62);
  // The high ones are ashore: the sea is on the left, at negative z.
  const high = axis(2).filter((_, i) => axis(1)[i] > 0.9);
  expect(high.reduce((sum, z) => sum + z, 0) / high.length).toBeGreaterThan(0);
  expect(buildLandmarks([rocks], plane, () => GROUND).positions).toEqual(positions);
});

test("a slab that hangs is seen from under, and one that stands is not", () => {
  const undersides = (hangs: boolean) => {
    const { positions, normals } = buildLandmarks([{ kind: "slab", outline, topM: 9, footM: 7, hangs }], plane, () => GROUND);
    return normals.flatMap((value, i) => (i % 3 === 1 && value < -0.9 ? [positions[i]] : []));
  };
  expect(undersides(false)).toEqual([]);
  expect(new Set(undersides(true))).toEqual(new Set([7]));
});

test("every face of a slab looks the way its corners are wound", () => {
  for (const ring of [outline, [...outline].reverse()]) {
    const { positions, normals, indices } = buildLandmarks([{ kind: "slab", outline: ring, topM: 3 }], plane, () => GROUND);
    const point = (list: ArrayLike<number>, i: number) => new Vector3(list[i * 3], list[i * 3 + 1], list[i * 3 + 2]);
    for (let t = 0; t < indices.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => point(positions, indices[t + k]));
      const wound = b.sub(a).cross(c.sub(a)).normalize();
      expect(wound.dot(point(normals, indices[t]))).toBeCloseTo(1, 3);
    }
  }
});

test("a stand's seats look at the track", () => {
  const { positions, normals } = buildLandmarks([landmarks[1]], plane, () => GROUND);
  // The wall under the first row is the front-most upright face.
  const at = positions.findIndex((z, i) => i % 3 === 2 && Math.abs(z - 0.5) < 1e-6);
  expect(normals[at]).toBeCloseTo(-1);
});

test("arches stand under a climbing road, their backs behind its face, and give out where it comes down", () => {
  const arcade = (tops: number[]) =>
    buildLandmarks([{ kind: "arcade", line: [[60, 0], [0, 0]], tops, footM: 10, everyM: 6, archM: 4 }], plane, () => GROUND);
  const { positions } = arcade([20, 20]);
  const ys = positions.filter((_, i) => i % 3 === 1);
  expect(Math.min(...ys)).toBeCloseTo(10);
  expect(Math.max(...ys)).toBeCloseTo(20);
  // Open to the south, walked west.
  expect(Math.max(...positions.filter((_, i) => i % 3 === 2))).toBeLessThan(0.3);
  expect(arcade([20, 11]).positions.length).toBeLessThan(positions.length);
  expect(arcade([11, 11]).positions.length).toBeLessThan(positions.length / 3);
});

test("a dome and a belfry reach the heights they were given, over their own centre", () => {
  const over: Landmark[] = [
    { kind: "dome", centre: [40, 40], headingDeg: 37, halfM: 10, footM: 40, eaveM: 60, topM: 74, color: "#86A795" },
    { kind: "turret", centre: [40, 40], radiusM: 3, footM: 40, capM: 70, topM: 76 },
  ];
  for (const landmark of over) {
    const { positions, albedo } = buildLandmarks([landmark], plane, () => GROUND);
    const axis = (k: number) => positions.filter((_, i) => i % 3 === k);
    expect(Math.abs(Math.max(...axis(1)) - ("topM" in landmark ? Number(landmark.topM) : 0))).toBeLessThan(0.2);
    expect((Math.min(...axis(0)) + Math.max(...axis(0))) / 2).toBeCloseTo(40, 0);
    expect(positions.every(Number.isFinite)).toBe(true);
    expect(albedo!.length).toBe(positions.length);
  }
});

test("a road bridge comes down to the ground at both feet and leaves the lap its room", () => {
  const lane: Landmark = { kind: "road-bridge", front: [[0, 0], [160, 0]], depthM: 8, spanM: [65, 95] };
  const { positions, indices, albedo } = buildLandmarks([lane], plane, () => GROUND);
  expect(albedo!.length).toBe(positions.length);
  const corners = indices.map((i) => positions.slice(i * 3, i * 3 + 3));
  const over = (from: number, to: number) => corners.filter(([x, , z]) => x >= from && x <= to && z > -0.1 && z < 8.1).map(([, y]) => y - GROUND);
  // Between the columns only the girders are overhead.
  expect(Math.min(...over(73, 87))).toBeGreaterThan(5);
  expect(Math.max(...over(0, 0.1))).toBeLessThan(0.3);
  expect(Math.max(...over(159.9, 160))).toBeLessThan(0.3);
});

test("the wing's floor runs with the ground from end to end", () => {
  const slope = (x: number) => GROUND + x / 60;
  const { positions } = buildLandmarks([{ kind: "wing", front: [[0, 0], [360, 0]], depthM: 26 }], plane, slope);
  const topNear = (at: number) => Math.max(...positions.flatMap((x, i) => (i % 3 === 0 && Math.abs(x - at) < 6 ? [positions[i + 1]] : [])));
  // The roof is as high over the garages at 280 as at 343 by the drawing, less than half a metre apart.
  expect(topNear(343) - slope(343) - (topNear(268) - slope(268))).toBeLessThan(1);
  expect(topNear(343)).toBeGreaterThan(slope(343) + 9);
});

test("a shed keeps its eaves, ridges and doors where they are asked for", () => {
  const shed: Landmark = { kind: "shed", front, depthM: 24, heightM: 6, ridgeM: 2, ridges: 2, hipM: 5, rooflights: 8, seamsM: 6, bricksM: 1, doors: { front: 4 }, windows: { back: 2 } };
  const { positions, albedo } = buildLandmarks([shed], plane, () => GROUND);
  const points = Array.from({ length: positions.length / 3 }, (_, i) => positions.slice(i * 3, i * 3 + 3));
  expect(albedo!.length).toBe(positions.length);
  expect(positions.every(Number.isFinite)).toBe(true);
  // Rooflights and joints stand a hand proud of the slopes.
  expect(Math.max(...points.map(([, y]) => y))).toBeLessThan(GROUND + 8.2);
  const top = Math.max(...points.map(([, y]) => y)) - 0.12;
  const crest = points.filter(([, y]) => Math.abs(y - top) < 0.01);
  expect([...new Set(crest.map(([, , z]) => Math.round(z)))].sort((a, b) => a - b)).toEqual([6, 18]);
  expect(Math.min(...crest.map(([x]) => x))).toBeCloseTo(5);
  // Before the front are the doors, each a face and an upper edge, and the eave over them.
  expect(points.filter(([, y, z]) => z < 0 && z > -0.2 && y < GROUND + 5).length).toBe(4 * (6 + 3));
});

test("a scaffold stand starts as high as it is told to, and seats some of its blocks in other colours", () => {
  const stand = { kind: "scaffold-stand", front: [[0, 0], [40, 0]], depthM: 10, firstM: 5, topM: 9, blocks: 4, seats: ["#0000ff", "#0000ff"] } as const;
  const colours = (landmark: object) => {
    const albedo = buildLandmarks([landmark as Landmark], plane, () => 0).albedo!;
    return new Set(Array.from({ length: albedo.length / 3 }, (_, i) => albedo.slice(i * 3, i * 3 + 3).join()));
  };
  expect(colours({ ...stand, others: { seats: ["#ff0000", "#ff0000"], blocks: [1] } }).size).toBe(colours(stand).size + 1);
});
