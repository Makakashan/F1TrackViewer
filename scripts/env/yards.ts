/** What makes a box a house in this town: the stair's head, tanks and coolers on its flat roof, and a blind wall round its plot. */

import { buildFootprintIndex } from "../../src/lib/track/track-apron";
import { BOX, type BoxKind } from "../../src/lib/env/town-boxes";
import { groundTop } from "./greenery";
import { pieces } from "./polyline";

type Point = { x: number; z: number };

export interface Box extends Point {
  /** Its foot. */
  y: number;
  /** Along its own turn, across it, and up. */
  size: [alongM: number, acrossM: number, tallM: number];
  turn: number;
  kind: BoxKind;
}

interface House {
  ring: Point[];
  base: number;
  heightM: number;
}

interface Town {
  houses: House[];
  streets: { points: Point[]; widthM: number }[];
  lapDistance: (x: number, z: number) => number;
  standOn: (x: number, z: number) => number;
}

/** A roof smaller than this has nothing on it, and one larger is a hall's, with plant to its size. */
const ROOF_M2 = { least: 70, hall: 3500 };
/** Square metres of roof to a cooler or a tank, and no more than so many of them. */
const THING = { everyM2: 75, most: 7 };
const ON_ROOF = {
  hut: [4.6, 3, 2.5],
  tank: [1.5, 1.5, 1.7],
  cooler: [1.5, 0.9, 1],
  plant: [7, 4, 2.2],
} satisfies Record<string, Box["size"]>;
const PLANT = { everyM2: 800, most: 130 };
/** Villas have walls; flats and shops do not. */
const VILLA = { leastM2: 110, mostM2: 900, mostM: 16 };
const WALL = { awayM: 3.4, tallM: 2.5, thickM: 0.25, sunkM: 0.5, pieceM: 3.2, leastM: 5 };
/** The wall of the next plot, when there is one this near already. */
const SHARED_M = 2.6;
const PAVEMENT_M = 1.2;
const LAP_CLEAR_M = 30;
/** No further off the lap than this: from there they are less than a pixel. */
const REACH_M = 1100;

const hashed = (x: number, z: number, salt: number) => {
  const n = Math.sin(x * 127.1 + z * 311.7 + salt * 74.7) * 43758.5453;
  return n - Math.floor(n);
};
const footprint = (ring: Point[]) => ring.map(({ x, z }): [number, number] => [x, z]);

/** Points near a place, on a grid. */
class Near {
  private readonly cells = new Map<string, Point[]>();
  constructor(private readonly cellM: number) {}
  add(at: Point) {
    const key = `${Math.floor(at.x / this.cellM)},${Math.floor(at.z / this.cellM)}`;
    this.cells.set(key, [...(this.cells.get(key) ?? []), at]);
  }
  has({ x, z }: Point, withinM: number) {
    const [col, row] = [Math.floor(x / this.cellM), Math.floor(z / this.cellM)];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      if (this.cells.get(`${col + i},${row + j}`)?.some((at) => Math.hypot(at.x - x, at.z - z) < withinM)) return true;
    }
    return false;
  }
}

/** The house's own axes off its longest side, and its box along them. */
function frameOf(ring: Point[]) {
  const { along } = pieces([...ring, ring[0]]).reduce((a, b) => (b.lengthM > a.lengthM ? b : a));
  const [u, v] = [ring.map(({ x, z }) => x * along.x + z * along.z), ring.map(({ x, z }) => z * along.x - x * along.z)];
  const at = (a: number, b: number): Point => ({ x: along.x * a - along.z * b, z: along.z * a + along.x * b });
  // A turn about the scene's up goes from z to x.
  return { at, turn: Math.atan2(-along.z, along.x), u0: Math.min(...u), u1: Math.max(...u), v0: Math.min(...v), v1: Math.max(...v) };
}

export function yardBoxes({ houses, streets, lapDistance, standOn }: Town): Box[] {
  const near = houses.filter(({ ring }) => ring.length > 2 && lapDistance(ring[0].x, ring[0].z) < REACH_M);
  const inHouse = buildFootprintIndex(near.map(({ ring }) => footprint(ring)));
  const onStreet = new Near(24);
  for (const { points, widthM } of streets) {
    for (const { from, lengthM, along } of pieces(points)) {
      // Each stands for a disc as wide as the street, so near enough to hide the gaps between them.
      for (let m = 0; m <= lengthM; m += Math.max(1.5, widthM / 4)) onStreet.add({ x: from.x + along.x * m, z: from.z + along.z * m });
    }
  }
  const streetHalf = Math.max(...streets.map(({ widthM }) => widthM), 0) / 2;
  const boxes: Box[] = [];
  const walled = new Near(6);

  for (const { ring, base, heightM } of near) {
    const area = Math.abs(ring.reduce((sum, a, i) => sum + a.x * ring[(i + 1) % ring.length].z - ring[(i + 1) % ring.length].x * a.z, 0)) / 2;
    const { at, turn, u0, u1, v0, v1 } = frameOf(ring);
    const chance = (salt: number) => hashed(Math.round(ring[0].x), Math.round(ring[0].z), salt);

    if (area > ROOF_M2.least) {
      const isOver = buildFootprintIndex([footprint(ring)]);
      const taken: { u: number; v: number; half: number }[] = [];
      const put = (kind: BoxKind, [long, deep, tall]: Box["size"], salt: number) => {
        for (let attempt = 0; attempt < 5; attempt++) {
          const [u, v] = [u0 + (u1 - u0) * chance(salt + attempt * 0.13), v0 + (v1 - v0) * chance(salt + attempt * 0.17 + 40)];
          const half = Math.max(long, deep) / 2;
          const reach = [long / 2 + 0.9, deep / 2 + 0.9];
          const isClear = [[1, 1], [1, -1], [-1, 1], [-1, -1]].every(([a, b]) => {
            const corner = at(u + a * reach[0], v + b * reach[1]);
            return isOver(corner.x, corner.z);
          });
          if (!isClear || taken.some((other) => Math.hypot(other.u - u, other.v - v) < other.half + half + 0.6)) continue;
          taken.push({ u, v, half });
          boxes.push({ ...at(u, v), y: base + heightM - 0.1, size: [long, deep, tall], turn, kind });
          return;
        }
      };
      const isHall = area > ROOF_M2.hall;
      for (let i = 0; isHall && i < Math.min(PLANT.most, area / PLANT.everyM2); i++) put("cooler", ON_ROOF.plant, 50 + i * 3);
      if (heightM < 40 && !isHall) put("hut", ON_ROOF.hut, 1);
      const count = isHall ? 0 : Math.min(THING.most, Math.round((area / THING.everyM2) * (0.6 + 0.8 * chance(3))));
      for (let i = 0; i < count; i++) {
        const isTank = chance(10 + i) < 0.35;
        put(isTank ? "tank" : "cooler", isTank ? ON_ROOF.tank : ON_ROOF.cooler, 50 + i * 3);
      }
    }

    if (area < VILLA.leastM2 || area > VILLA.mostM2 || heightM > VILLA.mostM) continue;
    const [a0, a1, b0, b1] = [u0 - WALL.awayM, u1 + WALL.awayM, v0 - WALL.awayM, v1 + WALL.awayM];
    const laid: Point[] = [];
    for (const [from, to, side] of [[at(a0, b0), at(a1, b0), 0], [at(a1, b0), at(a1, b1), 1], [at(a1, b1), at(a0, b1), 2], [at(a0, b1), at(a0, b0), 3]] as const) {
      const [{ lengthM, along }] = pieces([from, to]);
      const count = Math.max(1, Math.round(lengthM / WALL.pieceM));
      const on = (m: number) => ({ x: from.x + along.x * m, z: from.z + along.z * m });
      // Somebody has to get in.
      const gate = Math.floor(chance(20 + side) * count);
      let first: number | null = null;
      for (let i = 0; i <= count; i++) {
        const middle = on(((i + 0.5) * lengthM) / count);
        const isOpen = i < count && i !== gate && lapDistance(middle.x, middle.z) > LAP_CLEAR_M && !inHouse(middle.x, middle.z)
          && !walled.has(middle, SHARED_M) && !onStreet.has(middle, streetHalf + PAVEMENT_M) && !Number.isNaN(groundTop(standOn, middle.x, middle.z));
        if (isOpen) {
          first ??= i;
          laid.push(middle);
          continue;
        }
        if (first !== null) {
          const [start, end] = [(first * lengthM) / count, (i * lengthM) / count];
          const centre = on((start + end) / 2);
          const foot = Math.min(...[on(start), centre, on(end)].map(({ x, z }) => groundTop(standOn, x, z)).filter((y) => !Number.isNaN(y)));
          if (end - start >= WALL.leastM && Number.isFinite(foot)) {
            boxes.push({ ...centre, y: foot - WALL.sunkM, size: [end - start, WALL.thickM, WALL.tallM + WALL.sunkM], turn: Math.atan2(-along.z, along.x), kind: "wall" });
          }
        }
        first = null;
      }
    }
    for (const point of laid) walled.add(point);
  }
  return boxes;
}

export const packBoxes = (boxes: Box[]): Int16Array =>
  Int16Array.from(boxes.flatMap(({ x, y, z, size, turn, kind }) => [x * 10, y * 10, z * 10, ...size.map((metres) => metres * 20), turn * 10_000, BOX.indexOf(kind)].map(Math.round)));
