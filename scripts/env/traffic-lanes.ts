/**
 * The lanes a town's traffic drives: streets of the map joined end to end into through roads, each lane of
 * them a line of its own, with the places it waits at where it crosses another.
 */

import type { TrafficLane } from "../../src/lib/env/town-traffic";
import type { Row } from "./bays";
import { pieces, straightened } from "./polyline";

type Point = { x: number; z: number };

export interface DrivenStreet {
  points: Point[];
  highway: string;
  widthM: number;
  isOneWay: boolean;
}

/** How fast each kind is driven, in metres a second, and how many metres of lane there are to a car. */
const KINDS: Record<string, { speedMs: number; everyM: number }> = {
  trunk: { speedMs: 21, everyM: 85 },
  primary: { speedMs: 18, everyM: 85 },
  secondary: { speedMs: 15, everyM: 68 },
  tertiary: { speedMs: 12, everyM: 110 },
  residential: { speedMs: 9, everyM: 250 },
};
const LANE_M = 3.2;
/** A road shorter than this has nowhere to go to. */
const LEAST_M = 260;
/** A road goes on into the next way no more than this far off straight, and rather into one of its own kind. */
const BEND = (50 * Math.PI) / 180;
const OTHER_KIND = (18 * Math.PI) / 180;
/** Roads at less of an angle than this join, and do not cross. */
const CROSSING = (28 * Math.PI) / 180;
/** Crossings this near one another are one junction, as where either half of a road has its own. */
const JUNCTION_M = 42;
/** From the middle of the first road crossed back to where one waits for it. */
const WAIT_M = 13;
/** A road that only comes to another stops this far short of its middle. */
const SHORT_M = 11;
/** Off the lap's middle: walls, and its own people. */
const LAP_CLEAR_M = 16;
/** Heights are read this often along a lane. */
const STEP_M = 24;

interface Edge {
  points: Point[];
  kind: string;
  lanes: number;
  /** From the line of the map to the middle of the lane nearest its left. */
  firstM: number;
  laneM: number;
  /** The same piece of road the other way. */
  twin?: Edge;
}

const keyOf = ({ x, z }: Point) => `${x.toFixed(1)},${z.toFixed(1)}`;
const turn = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const bearing = (a: Point, b: Point) => Math.atan2(b.x - a.x, b.z - a.z);
const leaves = ({ points }: Edge) => bearing(points[0], points[1]);
const arrives = ({ points }: Edge) => bearing(points[points.length - 2], points[points.length - 1]);

/** Streets cut at every node they share, once for each way they are driven. */
function edgesOf(streets: DrivenStreet[]): Edge[] {
  const uses = new Map<string, number>();
  for (const { points } of streets) for (const key of new Set(points.map(keyOf))) uses.set(key, (uses.get(key) ?? 0) + 1);
  return streets.flatMap(({ points, highway, widthM, isOneWay }) => {
    const kind = highway.replace(/_link$/, "");
    const lanes = Math.max(1, Math.round(widthM / LANE_M / (isOneWay ? 1 : 2)));
    const laneM = widthM / (lanes * (isOneWay ? 1 : 2));
    const cuts = points.flatMap((p, i) => (i === 0 || i === points.length - 1 || uses.get(keyOf(p))! > 1 ? [i] : []));
    return cuts.slice(1).flatMap((to, c): Edge[] => {
      const piece = points.slice(cuts[c], to + 1);
      // Driven on the right: the middle of the road, or its left kerb, is to the left of the first lane.
      const along: Edge = { points: piece, kind, lanes, laneM, firstM: laneM / 2 - (isOneWay ? widthM / 2 : 0) };
      if (isOneWay) return [along];
      const back: Edge = { ...along, points: [...piece].reverse(), twin: along };
      along.twin = back;
      return [along, back];
    });
  });
}

/** Every edge with the one that carries it on, where each is the other's first choice. */
function joined(edges: Edge[]): Edge[][] {
  const [out, into] = [new Map<string, Edge[]>(), new Map<string, Edge[]>()];
  const file = (map: Map<string, Edge[]>, key: string, edge: Edge) => map.set(key, [...(map.get(key) ?? []), edge]);
  for (const edge of edges) {
    file(out, keyOf(edge.points[0]), edge);
    file(into, keyOf(edge.points[edge.points.length - 1]), edge);
  }
  const cost = (a: Edge, b: Edge) => (a.twin === b ? Infinity : turn(arrives(a), leaves(b)) + (a.kind === b.kind ? 0 : OTHER_KIND));
  const best = (all: Edge[] = [], of: (edge: Edge) => number) => all.reduce<Edge | null>((found, edge) => (of(edge) < (found ? of(found) : BEND) ? edge : found), null);
  const next = (a: Edge) => {
    const b = best(out.get(keyOf(a.points[a.points.length - 1])), (edge) => cost(a, edge));
    return b && best(into.get(keyOf(b.points[0])), (edge) => cost(edge, b)) === a ? b : null;
  };
  const following = new Map(edges.map((edge) => [edge, next(edge)]));
  const followed = new Set(following.values());
  const taken = new Set<Edge>();
  const chains: Edge[][] = [];
  // From where a road begins; what is left after those are rings.
  for (const start of [...edges.filter((edge) => !followed.has(edge)), ...edges]) {
    const chain: Edge[] = [];
    for (let at: Edge | null = start; at && !taken.has(at); at = following.get(at) ?? null) {
      taken.add(at);
      chain.push(at);
    }
    if (chain.length) chains.push(chain);
  }
  return chains;
}

interface Road {
  line: Point[];
  /** To the right of the line, at each of its points, for the first lane. */
  offs: number[];
  laneM: number;
  lanes: number;
  kind: string;
}

function roadOf(chain: Edge[]): Road {
  const line = [chain[0].points[0]];
  const offs = [chain[0].firstM];
  for (const { points, firstM } of chain) {
    offs[offs.length - 1] = (offs[offs.length - 1] + firstM) / 2;
    for (const point of points.slice(1)) {
      line.push(point);
      offs.push(firstM);
    }
  }
  const lengthOf = (edge: Edge) => pieces(edge.points).reduce((sum, { lengthM }) => sum + lengthM, 0);
  return { line, offs, lanes: Math.min(...chain.map(({ lanes }) => lanes)), laneM: chain[0].laneM, kind: chain.reduce((a, b) => (lengthOf(b) > lengthOf(a) ? b : a)).kind };
}

/** The line without so much of either end. */
function shortened(line: Point[], fromM: number, toM: number): Point[] {
  const cut = (points: Point[], metres: number): Point[] => {
    let left = metres;
    for (const [i, { from, lengthM, along }] of pieces(points).entries()) {
      if (left < lengthM) return left > 0 ? [{ x: from.x + along.x * left, z: from.z + along.z * left }, ...points.slice(i + 1)] : points;
      left -= lengthM;
    }
    return [];
  };
  return cut(cut(line, fromM).reverse(), toM).reverse();
}

/** The line moved to its right, by so much at each point. */
function beside(line: Point[], offs: number[]): Point[] {
  return line.map((p, i) => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
    const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { x: p.x - ((b.z - a.z) / length) * offs[i], z: p.z + ((b.x - a.x) / length) * offs[i] };
  });
}

interface Junction extends Point {
  /** The way its first road lies. */
  axis: number;
}

/** The streets joined into roads long enough to drive, either way of each a road of its own. */
export const throughRoads = (streets: DrivenStreet[]): Road[] =>
  joined(edgesOf(streets.filter(({ highway, points }) => points.length > 1 && KINDS[highway.replace(/_link$/, "")])))
    .map(roadOf)
    .filter(({ line }) => pieces(line).reduce((sum, { lengthM }) => sum + lengthM, 0) >= LEAST_M);

/** Where the dashes go: between the lanes of a road, and down the middle where the other way is beside it. */
export function laneMarks(roads: Road[], lapDistance: (x: number, z: number) => number): Row[] {
  return roads.flatMap(({ line, offs, lanes, laneM }) => {
    // Driven both ways the first lane is right of the middle; each of the two would draw that line, so one does.
    const isTwoWay = offs.every((off) => off > 0);
    const isFirst = bearing(line[0], line[line.length - 1]) > 0;
    const first = isTwoWay && isFirst ? 0 : 1;
    return Array.from({ length: lanes - first }, (_, i) => beside(line, offs.map((off) => off + (i + first - 0.5) * laneM)))
      .flatMap((path) => pieces(straightened(path, 0.12)))
      .map(({ from, lengthM, along }): Row => [from, { x: from.x + along.x * lengthM, z: from.z + along.z * lengthM }])
      .filter((ends) => ends.every(({ x, z }) => lapDistance(x, z) > LAP_CLEAR_M));
  });
}

export function trafficLanes(roads: Road[], footAt: (x: number, z: number) => number, lapDistance: (x: number, z: number) => number): TrafficLane[] {

  // Where two of them meet at an angle, somebody has to wait.
  const passing = new Map<string, { road: number; way: number; isEnd: boolean }[]>();
  roads.forEach(({ line }, road) => line.forEach((p, i) => {
    const way = bearing(line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]);
    passing.set(keyOf(p), [...(passing.get(keyOf(p)) ?? []), { road, way, isEnd: i === 0 || i === line.length - 1 }]);
  }));
  const axes = (a: number, b: number) => Math.min(turn(a, b), Math.PI - turn(a, b));
  const junctions: Junction[] = [];
  const waits = roads.map(() => new Map<number, { at: Point; way: number }[]>());
  for (const { line } of roads) {
    for (const p of line) {
      const here = passing.get(keyOf(p))!.filter(({ isEnd }) => !isEnd);
      if (!here.some((a) => here.some((b) => axes(a.way, b.way) > CROSSING))) continue;
      let junction = junctions.findIndex(({ x, z }) => Math.hypot(x - p.x, z - p.z) < JUNCTION_M);
      if (junction < 0) junction = junctions.push({ ...p, axis: here[0].way }) - 1;
      for (const { road, way } of here) waits[road].set(junction, [...(waits[road].get(junction) ?? []), { at: p, way }]);
    }
  }

  return roads.flatMap(({ line, offs, lanes, laneM, kind }, road) => {
    const shortOf = (end: number) => (passing.get(keyOf(line.at(end)!))!.some((other) => !other.isEnd) ? SHORT_M : 0);
    return Array.from({ length: lanes }, (_, lane) => shortened(beside(line, offs.map((off) => off + lane * laneM)), shortOf(0), shortOf(-1))).flatMap((path) => {
      // Stood on the ground, and cut where there is none or where the lap is.
      const runs: [number, number, number][][] = [[]];
      for (const { from, lengthM, along } of pieces(straightened(path, 0.25))) {
        const steps = Math.ceil(lengthM / STEP_M);
        for (let i = 0; i <= steps; i++) {
          const [x, z] = [from.x + (along.x * lengthM * i) / steps, from.z + (along.z * lengthM * i) / steps];
          const y = footAt(x, z);
          const run = runs[runs.length - 1];
          if (Number.isNaN(y) || lapDistance(x, z) < LAP_CLEAR_M) {
            if (run.length) runs.push([]);
          } else if (!run.length || Math.hypot(run[run.length - 1][0] - x, run[run.length - 1][2] - z) > 0.5) run.push([x, y, z]);
        }
      }
      return runs.flatMap((run): TrafficLane[] => {
        const far = run.slice(1).reduce<number[]>((sums, [x, , z], i) => [...sums, sums[i] + Math.hypot(x - run[i][0], z - run[i][2])], [0]);
        const lengthM = far[far.length - 1] ?? 0;
        if (lengthM < LEAST_M) return [];
        const alongOf = ({ x, z }: Point) => {
          let [near, at] = [Infinity, 0];
          run.slice(1).forEach(([bx, , bz], i) => {
            const [ax, , az] = run[i];
            const pieceM = far[i + 1] - far[i];
            const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / pieceM ** 2));
            const off = Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z);
            if (off < near) [near, at] = [off, far[i] + pieceM * t];
          });
          return near < 25 ? at : null;
        };
        const stops = [...waits[road]].flatMap(([junction, met]): TrafficLane["stops"] => {
          const places = met.flatMap(({ at }) => alongOf(at) ?? []);
          const atM = Math.min(...places) - WAIT_M;
          return places.length && atM > 20 && atM < lengthM - 10 ? [[Math.round(atM), junction, axes(met[0].way, junctions[junction].axis) < Math.PI / 4 ? 0 : 1]] : [];
        });
        return [{ ...KINDS[kind], at: run.flat().map((v) => Math.round(v * 10)), stops: stops.sort((a, b) => a[0] - b[0]) }];
      });
    });
  });
}
