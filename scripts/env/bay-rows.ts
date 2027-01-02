/**
 * Where a town's car parks have bays: a row along either side of every aisle the map has in one.
 * Where nobody mapped the aisles they run along the longest side.
 */

import { buildFootprintIndex } from "../../src/lib/track/track-apron";
import { BAY_DEPTH_M, BAY_WIDTH_M, type Row } from "./bays";
import { pieces, straightened } from "./polyline";

type Point = { x: number; z: number };

/** From the middle of an aisle to the near end of the bays beside it. */
const AISLE_HALF_M = 3;
/** A row shorter than this is a corner nobody would mark. */
const LEAST_BAYS = 3;
/** Off the middle of the lap, which has walls and its own people beside it. */
const LAP_CLEAR_M = 22;
/** Bays are kept apart on cells this large. */
const CELL_M = 1;

class Ground {
  private readonly cells = new Set<string>();

  /** The cells of a rectangle about a place, `along` its length. */
  private *under({ x, z }: Point, along: Point, lengthM: number, widthM: number) {
    for (let a = -lengthM / 2; a <= lengthM / 2 + 0.01; a += CELL_M * 0.8) {
      for (let b = -widthM / 2; b <= widthM / 2 + 0.01; b += CELL_M * 0.8) {
        yield `${Math.round((x + along.x * a - along.z * b) / CELL_M)},${Math.round((z + along.z * a + along.x * b) / CELL_M)}`;
      }
    }
  }
  take(at: Point, along: Point, lengthM: number, widthM: number) {
    for (const cell of this.under(at, along, lengthM, widthM)) this.cells.add(cell);
  }
  isFree(at: Point, along: Point, lengthM: number, widthM: number) {
    for (const cell of this.under(at, along, lengthM, widthM)) if (this.cells.has(cell)) return false;
    return true;
  }
}

const footprint = (ring: Point[]) => ring.map(({ x, z }): [number, number] => [x, z]);

function guessedAisles(ring: Point[]): Point[][] {
  const sides = pieces([...straightened(ring, 2), ring[0]]);
  if (!sides.length) return [];
  const { from, along } = sides.reduce((best, side) => (side.lengthM > best.lengthM ? side : best));
  const inRing = buildFootprintIndex([footprint(ring)]);
  const [a, b] = [ring.map(({ x, z }) => (x - from.x) * along.x + (z - from.z) * along.z), ring.map(({ x, z }) => (z - from.z) * along.x - (x - from.x) * along.z)];
  const [a0, a1, b0, b1] = [Math.min(...a), Math.max(...a), Math.min(...b), Math.max(...b)];
  const pitchM = 2 * (AISLE_HALF_M + BAY_DEPTH_M);
  const lines: Point[][] = [];
  for (let off = b0 + pitchM / 2; off < b1; off += pitchM) {
    let start: Point | null = null;
    let last: Point | null = null;
    // Let out at both ends, so that one can drive from aisle to aisle.
    for (let m = a0 + AISLE_HALF_M * 2; m <= a1; m += BAY_WIDTH_M) {
      const at = { x: from.x + along.x * m - along.z * off, z: from.z + along.z * m + along.x * off };
      const isIn = m < a1 - AISLE_HALF_M * 2 && inRing(at.x, at.z);
      if (isIn) start ??= at;
      else if (start && last) lines.push([start, last]);
      if (!isIn) start = null;
      last = at;
    }
  }
  return lines;
}

interface CarParks {
  /** Every aisle and street, in scene metres; nobody parks where somebody drives. */
  aisles: Point[][];
  streets: { points: Point[]; widthM: number }[];
  carParks: Point[][];
  houses: Point[][];
  lapDistance: (x: number, z: number) => number;
}

/** The surveyed rows, and those the aisles ask for round them. */
export function rowsOfBays({ aisles, streets, carParks, houses, lapDistance }: CarParks, surveyed: Row[]): Row[] {
  const inPark = buildFootprintIndex(carParks.map(footprint));
  const inHouse = buildFootprintIndex(houses.map(footprint));
  const known = [...aisles.flat(), ...surveyed.map(([a, b]) => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }))];
  const guessed = carParks.filter((ring) => {
    const inRing = buildFootprintIndex([footprint(ring)]);
    return !known.some(({ x, z }) => inRing(x, z));
  }).flatMap(guessedAisles);
  const ways = [...aisles.map((points) => straightened(points)), ...guessed];

  const ground = new Ground();
  for (const { points, widthM } of [...ways.map((way) => ({ points: way, widthM: AISLE_HALF_M * 2 })), ...streets]) {
    for (const { from, lengthM, along } of pieces(points)) ground.take({ x: from.x + (along.x * lengthM) / 2, z: from.z + (along.z * lengthM) / 2 }, along, lengthM, widthM - 0.8);
  }

  const rows = [...surveyed];
  for (const { from, lengthM, along } of ways.flatMap(pieces)) {
    for (const side of [-1, 1]) {
      const off = side * (AISLE_HALF_M + BAY_DEPTH_M / 2);
      const at = (bay: number) => ({ x: from.x + along.x * bay * BAY_WIDTH_M - along.z * off, z: from.z + along.z * bay * BAY_WIDTH_M + along.x * off });
      const count = Math.floor(lengthM / BAY_WIDTH_M);
      let first: number | null = null;
      for (let i = 0; i <= count; i++) {
        const bay = at(i + 0.5);
        if (i < count && inPark(bay.x, bay.z) && !inHouse(bay.x, bay.z) && lapDistance(bay.x, bay.z) > LAP_CLEAR_M && ground.isFree(bay, along, BAY_WIDTH_M - 0.6, BAY_DEPTH_M - 0.6)) {
          first ??= i;
          continue;
        }
        if (first !== null && i - first >= LEAST_BAYS) {
          rows.push([at(first), at(i)]);
          ground.take(at((first + i) / 2), along, (i - first) * BAY_WIDTH_M, BAY_DEPTH_M);
        }
        first = null;
      }
    }
  }
  return rows;
}
