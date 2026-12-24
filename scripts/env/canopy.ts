/**
 * Trees where the laser saw them. The survey's height over ground is a roof, a boat or a
 * crown; off the houses, the roads and the water, it is a crown.
 */

import sharp from "sharp";
import { Vector3 } from "three";

import { PIT_LANES } from "../../src/data/pit-lanes";
import { buildTrackCurve, computeBounds } from "../../src/lib/geo-utils";
import { TREE_STRIDE } from "../../src/lib/env/trees";
import type { StreetWay } from "./overpass";
import type { ScenePlane } from "./plane";
import type { Raster } from "./raster";

type Point = { x: number; z: number };

export interface Tree extends Point {
  /** Of the ground it stands on. */
  y: number;
  heightM: number;
  crownM: number;
}

/** Lower is a hedge or a car; higher in this town is a crane or a cliff's overhang. */
const HEIGHT_M = { from: 3, to: 26 };
/** Trunks stand this share of their height apart, within limits. */
const SPACING = { share: 0.5, minM: 4.5, maxM: 8 };
/** No wider than this of its height, or a low tree is a dish. */
const CROWN_SHARE = 0.55;
/** Past this from the lap a crown stands for its neighbours too. */
const FAR_M = 450;
const FAR_SPACING_M = 11;
/** A roof's edge is read this far past its outline. */
const ROOF_EDGE_M = 5;
/** With water this near on both sides it is a mast over a jetty. */
const JETTY_M = 30;
/** With this many others about it a tree is a wood's, and grass grows under it. */
const WOOD = { reachM: 14, others: 3 };

/** The ground from the lap to the far side of its pit lane, which the bake does not draw and the survey saw trees on. */
export function pitGround(circuitId: string, coords: [number, number][]): Point[] {
  const pit = PIT_LANES[circuitId];
  if (!pit) return [];
  const curve = buildTrackCurve(coords, computeBounds(coords));
  const lapM = curve.getLength();
  const at = (atM: number, offset: number): Point => {
    const s = (((atM / lapM) % 1) + 1) % 1;
    const [point, along] = [curve.getPointAt(s), curve.getTangentAt(s)];
    const side = new Vector3().crossVectors(along, new Vector3(0, 1, 0)).normalize();
    return { x: point.x + side.x * offset, z: point.z + side.z * offset };
  };
  const far = [...(pit.entry?.points ?? []), ...pit.lane.map(({ atM, outer }): [number, number] => [atM, outer ?? 0])].sort(([a], [b]) => a - b);
  return [...far.map(([atM, offset]) => at(atM, offset)), ...far.reverse().map(([atM]) => at(atM, 0))];
}

/** A repeatable 0 to 1 for a cell. */
function chance(i: number): number {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export async function findTrees(
  mnh: Raster,
  plane: ScenePlane,
  /** Rings nothing grows in: houses, and the pits. */
  roofs: Point[][],
  streets: StreetWay[],
  /** What stands there already: stands, pits, trees planted by hand. */
  isTaken: (x: number, z: number) => boolean,
  standOn: (x: number, z: number) => number,
  lapDistance: (x: number, z: number) => number,
  lapClearM: number,
): Promise<Tree[]> {
  const { bbox, width, height } = mnh.header;
  const [west, north] = [plane.x(bbox.minLon), plane.z(bbox.maxLat)];
  const cellM = (plane.x(bbox.maxLon) - west) / (width - 1);
  const rowM = (plane.z(bbox.minLat) - north) / (height - 1);
  const path = (points: Point[]) => `M${points.map(({ x, z }) => `${((x - west) / cellM + 0.5).toFixed(2)},${((z - north) / rowM + 0.5).toFixed(2)}`).join("L")}`;
  const lanes = streets
    .filter(({ area, offGround }) => !area && !offGround)
    .map(({ points, lanes }) => `<path d="${path(points.map(([lon, lat]) => ({ x: plane.x(lon), z: plane.z(lat) })))}" stroke-width="${(lanes / cellM).toFixed(2)}"/>`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" stroke="#fff"><rect width="100%" height="100%" stroke="none"/><path d="${roofs.filter((ring) => ring.length).map((ring) => `${path(ring)}Z`).join("")}" fill="#fff" stroke-width="${((2 * ROOF_EDGE_M) / cellM).toFixed(2)}"/><g fill="none">${lanes.join("")}</g></svg>`;
  const built = await sharp(Buffer.from(svg), { unlimited: true }).extractChannel(0).raw().toBuffer();

  const crowns: { i: number; tall: number }[] = [];
  mnh.data.forEach((tall, i) => {
    if (tall >= HEIGHT_M.from && tall <= HEIGHT_M.to && built[i] < 128) crowns.push({ i, tall });
  });
  // The tallest first, so a crown is counted at its top and not at its edge.
  crowns.sort((a, b) => b.tall - a.tall || a.i - b.i);

  const cells = new Map<string, Point[]>();
  const key = (x: number, z: number) => `${Math.floor(x / FAR_SPACING_M)},${Math.floor(z / FAR_SPACING_M)}`;
  const hasNear = (x: number, z: number, reach: number) => {
    for (const dx of [-FAR_SPACING_M, 0, FAR_SPACING_M]) {
      for (const dz of [-FAR_SPACING_M, 0, FAR_SPACING_M]) {
        if (cells.get(key(x + dx, z + dz))?.some((other) => Math.hypot(other.x - x, other.z - z) < reach)) return true;
      }
    }
    return false;
  };
  const isJetty = (x: number, z: number) =>
    [[1, 0], [0, 1], [0.7, 0.7], [0.7, -0.7]].some(([dx, dz]) =>
      [-1, 1].every((side) => [0.5, 1].some((share) => Number.isNaN(standOn(x + side * dx * JETTY_M * share, z + side * dz * JETTY_M * share)))));
  const trees: (Tree & { away: number })[] = [];
  for (const { i, tall } of crowns) {
    // Off the survey's own grid, or a wood is an orchard.
    const x = west + ((i % width) + (chance(i) - 0.5) * 0.9) * cellM;
    const z = north + (Math.floor(i / width) + (chance(i + 0.5) - 0.5) * 0.9) * rowM;
    const away = lapDistance(x, z);
    if (away < lapClearM || isTaken(x, z)) continue;
    const spacing = away > FAR_M ? FAR_SPACING_M : Math.min(SPACING.maxM, Math.max(SPACING.minM, tall * SPACING.share));
    if (hasNear(x, z, spacing)) continue;
    const y = standOn(x, z);
    if (Number.isNaN(y) || isJetty(x, z)) continue;
    const at = key(x, z);
    cells.set(at, [...(cells.get(at) ?? []), { x, z }]);
    trees.push({ x, z, y, away, heightM: tall, crownM: Math.min(tall * CROWN_SHARE, spacing * (0.6 + 0.15 * chance(i + 0.25))) });
  }
  // The ones by the lap first: a slow device stops short.
  return trees.sort((a, b) => a.away - b.away);
}

/** Rounds of ground under the woods, which is green, and not under a tree in a street. */
export function woodFloor(trees: Tree[]): (Point & { acrossM: number })[] {
  const cells = new Map<string, Tree[]>();
  const cell = (x: number, z: number) => `${Math.floor(x / WOOD.reachM)},${Math.floor(z / WOOD.reachM)}`;
  for (const tree of trees) cells.set(cell(tree.x, tree.z), [...(cells.get(cell(tree.x, tree.z)) ?? []), tree]);
  return trees.flatMap(({ x, z, crownM }) => {
    let others = -1;
    for (const dx of [-1, 0, 1]) {
      for (const dz of [-1, 0, 1]) {
        for (const other of cells.get(cell(x + dx * WOOD.reachM, z + dz * WOOD.reachM)) ?? []) {
          if (Math.hypot(other.x - x, other.z - z) < WOOD.reachM) others++;
        }
      }
    }
    if (others < WOOD.others) return [];
    return [{ x, z, acrossM: 2 * (crownM + 2) }];
  });
}

/** Decimetres, as `buildTrees` reads them. */
export function packTrees(trees: Tree[]): Int16Array {
  const packed = new Int16Array(trees.length * TREE_STRIDE);
  trees.forEach(({ x, y, z, heightM, crownM }, i) => packed.set([x, y, z, heightM, crownM].map((metres) => Math.round(metres * 10)), i * TREE_STRIDE));
  return packed;
}
