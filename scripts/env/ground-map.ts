/**
 * The ground's paint, seen from straight above: lawns, car parks, the concrete beside the lap
 * and roads, over bare land. Each kind is a map of distances to its own edge, which the viewer
 * cuts sharp: drawn as colour, a 5 m road is three blurred texels.
 */

import { join } from "node:path";
import sharp from "sharp";

import type { GroundMap } from "../../src/lib/env/city-loader";
import type { Corridor } from "./belts";
import { DistanceField, type Point } from "./distance-field";
import type { CityOverrides, MaskKind } from "./overrides";
import type { GreenWay, StreetWay, SurfaceWay } from "./overpass";
import type { ScenePlane } from "./plane";
import type { RasterBBox } from "./raster";

interface GroundPaint {
  /** Land nothing is mapped on. */
  base: string;
  green: string;
  /** Car parks, aprons and the paved run-off. */
  paved: string;
  /** The strip on both sides of the lap. */
  concrete: string;
  /** Streets and other racing tarmac. */
  tarmac: string;
}

/** The greys lean warm because the viewer's rim lights lean violet. */
const DESERT: GroundPaint = {
  base: "#D3BA93",
  green: "#A3AB79",
  paved: "#A29A89",
  concrete: "#E9DDC3",
  tarmac: "#857D70",
};

/** Circuits whose ground is painted. The rest keep the plain one. */
const CIRCUIT_PAINT: Record<string, GroundPaint> = { "bh-2002": DESERT };

export const groundPaintFor = (circuitId: string): GroundPaint | null => CIRCUIT_PAINT[circuitId] ?? null;

/** Longest side of the distance map. Twice this is four times the texture memory on a phone. */
const PAVING_PX = 2048;
/** Lawns are wider than roads, and half the detail holds their edge. */
const LAWNS_PX = 1024;
/** Distances are kept this far each side of an edge, and are flat beyond. */
const EDGE_RANGE_M = 8;
/** Concrete on both sides of the lap, from the centreline. */
const CONCRETE_M = 15;
/** Ways for feet: thinner than the map can hold. */
const FOOTWAYS = new Set(["footway", "path", "steps", "track", "cycleway"]);
/** A driveway shorter than this that ends in the open is a scratch on the ground. */
const STUB_M = 80;
/** Furthest the paved run-off reaches outside a corner, from the centreline. */
const RUNOFF_M = 60;
/** Corner radii between which the run-off grows from nothing to its full reach. */
const RUNOFF_RADIUS_M = { none: 400, full: 90 };
/** How far along the lap a corner's run-off tapers off. A car that misses it leaves on the way out. */
const RUNOFF_TAPER_M = 110;
/** Metres each side the bend is measured over, so one kinked vertex is not a corner. */
const BEND_REACH = 3;
/** Samples each side the finished edge is averaged over. */
const EASE_REACH = 4;
/** The ground goes bare over this much of its edge: past it the land runs on with nothing mapped. */
const EDGE_FADE_M = 260;
const RACEWAY_WIDTH_M = 12;
const KART_WIDTH_M = 8;

/** Outside every corner, how far the paving reaches at each sample; signed by side. */
export function runoffReach(samples: Point[]): { left: number[]; right: number[] } {
  const count = samples.length;
  const at = (i: number) => samples[((i % count) + count) % count];
  const left = new Array<number>(count).fill(0);
  const right = new Array<number>(count).fill(0);
  const step = new Array<number>(count);
  for (let i = 0; i < count; i++) {
    const a = at(i - BEND_REACH);
    const b = at(i);
    const c = at(i + BEND_REACH);
    step[i] = Math.hypot(at(i + 1).x - b.x, at(i + 1).z - b.z);
    const ab = Math.hypot(b.x - a.x, b.z - a.z);
    const bc = Math.hypot(c.x - b.x, c.z - b.z);
    const ca = Math.hypot(a.x - c.x, a.z - c.z);
    const cross = (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
    if (ab * bc * ca === 0) continue;
    const bend = (2 * cross) / (ab * bc * ca);
    const { none, full } = RUNOFF_RADIUS_M;
    const t = Math.min(1, Math.max(0, (Math.abs(bend) - 1 / none) / (1 / full - 1 / none)));
    // z points south, so a positive cross product is a right-hander and its outside is the left.
    (bend > 0 ? left : right)[i] = t * RUNOFF_M;
  }
  // Ease both ways along the lap; twice round, so the taper crosses the start line.
  for (const reach of [left, right]) {
    const fall = RUNOFF_M / RUNOFF_TAPER_M;
    for (let i = 0; i < count * 2; i++) {
      const here = i % count;
      const before = (here + count - 1) % count;
      reach[here] = Math.max(reach[here], reach[before] - step[before] * fall);
    }
    for (let i = count * 2 - 1; i >= 0; i--) {
      const here = i % count;
      reach[here] = Math.max(reach[here], reach[(here + 1) % count] - step[here] * fall);
    }
  }
  return { left: eased(left), right: eased(right) };
}

/** A running mean along the closed lap: the paving's edge is a curve, not a fan of corners. */
function eased(reach: number[]): number[] {
  const count = reach.length;
  return reach.map((_, i) => {
    let sum = 0;
    for (let k = -EASE_REACH; k <= EASE_REACH; k++) sum += reach[(i + k + count) % count];
    return sum / (2 * EASE_REACH + 1);
  });
}

/** Streets worth drawing: no footways, and no short driveway that leads nowhere. */
export function drawnStreets(streets: StreetWay[], surfaces: SurfaceWay[], plane: ScenePlane): StreetWay[] {
  const key = ([lon, lat]: [number, number]) => `${lon},${lat}`;
  const uses = new Map<string, number>();
  for (const way of [...streets, ...surfaces]) {
    for (const point of new Set(way.points.map(key))) uses.set(point, (uses.get(point) ?? 0) + 1);
  }
  return streets.filter((way) => {
    if (way.offGround || FOOTWAYS.has(way.highway)) return false;
    if (way.area) return true;
    let length = 0;
    for (let i = 1; i < way.points.length; i++) {
      const [a, b] = [way.points[i - 1], way.points[i]];
      length += Math.hypot(plane.x(b[0]) - plane.x(a[0]), plane.z(b[1]) - plane.z(a[1]));
    }
    const loose = [way.points[0], way.points[way.points.length - 1]].some((end) => uses.get(key(end)) === 1);
    return length >= STUB_M || !loose;
  });
}

export async function bakeGroundMap(
  outDir: string,
  paint: GroundPaint,
  bbox: RasterBBox,
  plane: ScenePlane,
  corridor: Corridor,
  ways: {
    green: GreenWay[];
    streets: StreetWay[];
    surfaces: SurfaceWay[];
    /** Paving nobody has mapped, drawn by hand in `overrides.json`. */
    masks: NonNullable<CityOverrides["masks"]>;
  },
): Promise<GroundMap> {
  const minX = plane.x(bbox.minLon);
  const minZ = plane.z(bbox.maxLat);
  const widthM = plane.x(bbox.maxLon) - minX;
  const depthM = plane.z(bbox.minLat) - minZ;

  const size = (longest: number) => {
    const scale = longest / Math.max(widthM, depthM);
    return { width: Math.round(widthM * scale), height: Math.round(depthM * scale) };
  };
  const onPlane = (points: [number, number][]) => points.map(([lon, lat]) => ({ x: plane.x(lon), z: plane.z(lat) }));
  const surfaces = (kind: SurfaceWay["kind"]) => ways.surfaces.filter((way) => way.kind === kind);
  const streets = drawnStreets(ways.streets, ways.surfaces, plane);
  const lawns = ways.green
    .filter((way) => way.points.length > 3 && way.kind !== "tree_row")
    .map((way) => onPlane(way.points));

  const field = (longest: number) => {
    const { width, height } = size(longest);
    return new DistanceField(width, height, { x: minX, z: minZ }, widthM / width, EDGE_RANGE_M);
  };
  /** One field to a channel. Lossless: a compressed distance is a wavy edge. */
  const write = async (file: string, fields: DistanceField[]) => {
    const [{ width, height }] = fields;
    const pixels = new Uint8Array(width * height * 3);
    for (let channel = 0; channel < 3; channel++) {
      const { values } = fields[Math.min(channel, fields.length - 1)];
      for (let i = 0; i < values.length; i++) {
        pixels[i * 3 + channel] = Math.round(127.5 * (1 + values[i] / EDGE_RANGE_M));
      }
    }
    await sharp(pixels, { raw: { width, height, channels: 3 } }).webp({ lossless: true }).toFile(join(outDir, file));
    return file;
  };
  const lap = corridor.samples;

  const paved = field(PAVING_PX);
  const reach = runoffReach(lap);
  paved.beside(lap, reach.left, 1);
  paved.beside(lap, reach.right, -1);
  const drawn = (kind: MaskKind) => ways.masks.filter((mask) => mask.kind === kind).map((mask) => onPlane(mask.polygon));
  // Where the real run-off is drawn by hand, the guess goes.
  for (const points of drawn("no-runoff")) paved.cut(points);
  for (const points of drawn("paved")) paved.add(points);
  // A mapped lawn beside the lap is truer than the run-off guessed there.
  for (const points of lawns) paved.cut(points);
  for (const way of [...surfaces("paved"), ...streets.filter((way) => way.area)]) paved.add(onPlane(way.points));

  const concrete = field(PAVING_PX);
  concrete.line([...lap, lap[0]], CONCRETE_M * 2);
  for (const points of drawn("concrete")) concrete.add(points);

  const tarmac = field(PAVING_PX);
  for (const way of streets) if (!way.area) tarmac.line(onPlane(way.points), way.lanes);
  for (const way of surfaces("kart")) tarmac.line(onPlane(way.points), KART_WIDTH_M);
  for (const way of surfaces("raceway")) tarmac.line(onPlane(way.points), RACEWAY_WIDTH_M);

  const grass = field(LAWNS_PX);
  for (const points of lawns) grass.add(points);

  return {
    minX,
    minZ,
    widthM,
    depthM,
    rangeM: EDGE_RANGE_M,
    fadeM: EDGE_FADE_M,
    base: paint.base,
    lawns: { file: await write("ground-lawns.webp", [grass]), color: paint.green },
    paving: {
      file: await write("ground-paving.webp", [paved, concrete, tarmac]),
      colors: [paint.paved, paint.concrete, paint.tarmac],
    },
  };
}
