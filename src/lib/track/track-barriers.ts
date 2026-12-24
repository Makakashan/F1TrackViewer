import * as THREE from "three";
import { apronRoomAt, type ApronRoom } from "@/lib/track/track-apron";
import { halfWidthAt, type HalfWidth } from "@/lib/track/track-geometry";
import { FENCE_TILE_M } from "@/lib/track/surface-textures";
import { reachLimitAt, type ReachLimit } from "@/lib/track/track-reach-limit";

/** The barrier and catch fence lining a street circuit, built along the centreline the way the kerbs are. */

export const BARRIER_HEIGHT_M = 1.1;
export const BARRIER_THICKNESS_M = 0.3;
/** Sunk a little, so the wall meets whatever surface is under it without a gap. */
const BARRIER_FOOT_M = 0.4;
/** A run-off's wall also closes its floor, which lies on the road's level over the ground outside. */
const RUN_OFF_FOOT_M = 1.6;
/** Just past the paving's edge, so the wall stands on it rather than in it. */
export const BARRIER_SETBACK_M = 0.15;
/** Where a straight has barely a verge, the wall still stands clear of the white line. */
export const BARRIER_MIN_CLEARANCE_M = 0.8;
/** One hoarding's length. */
const BOARD_RUN_M = 48;
/** Blank boards: colour blocks, no text. */
const BOARD_COLORS = ["#1d4f91", "#1f6b3a", "#3a2c5c", "#26292e", "#e6e8eb", "#0f3d63", "#6b1f2a"].map(
  (hex) => new THREE.Color(hex),
);
const STEEL = new THREE.Color("#8f959c");
const STRIPES = ["#c8202b", "#eceae6"].map((hex) => new THREE.Color(hex));
/** One red or white block of a barrier's nose. */
const STRIPE_M = 1;

export const FENCE_HEIGHT_M = 2.8;
const POST_SPACING_M = 4;
/** Halvings of one piece of wall that find where a run-off begins: a centimetre. */
const CUT_STEPS = 8;
const POST_HALF_M = 0.05;
/** Between two points of a run-off's edge along the road. */
const FLOOR_STEP_M = 2;
const RAIL_M = 0.08;
const UP = new THREE.Vector3(0, 1, 0);

export interface BarrierGeometry {
  /** The wall with its board face, vertex-coloured. */
  wall: THREE.BufferGeometry;
  /** Fence posts and the top rail. */
  frame: THREE.BufferGeometry;
  /** The wire between the posts, UV-mapped in `FENCE_TILE_M` tiles. */
  wire: THREE.BufferGeometry;
  /** Tyre walls, UV-mapped on the tyre tile, where the circuit is surveyed. */
  tyres?: THREE.BufferGeometry;
}

export interface Buffers {
  positions: number[];
  normals: number[];
  colors: number[];
  uvs: number[];
}

export function buffers(): Buffers {
  return { positions: [], normals: [], colors: [], uvs: [] };
}

function vertex(
  b: Buffers,
  p: THREE.Vector3,
  n: THREE.Vector3,
  color?: THREE.Color,
  u?: number,
  v?: number,
) {
  b.positions.push(p.x, p.y, p.z);
  b.normals.push(n.x, n.y, n.z);
  if (color) b.colors.push(color.r, color.g, color.b);
  if (u !== undefined && v !== undefined) b.uvs.push(u, v);
}

/** Two triangles over a strip cell: a0–a1 along the bottom, b0–b1 along the top. */
export function quad(
  b: Buffers,
  corners: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3],
  normals: [THREE.Vector3, THREE.Vector3],
  color?: THREE.Color,
  uv?: [number, number, number, number],
) {
  const [a0, a1, b0, b1] = corners;
  const [n0, n1] = normals;
  const [u0, u1, v0, v1] = uv ?? [];
  vertex(b, a0, n0, color, u0, v0);
  vertex(b, a1, n1, color, u1, v0);
  vertex(b, b0, n0, color, u0, v1);
  vertex(b, b0, n0, color, u0, v1);
  vertex(b, a1, n1, color, u1, v0);
  vertex(b, b1, n1, color, u1, v1);
}

export function toGeometry(b: Buffers): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(b.positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(b.normals, 3));
  if (b.colors.length) geometry.setAttribute("color", new THREE.Float32BufferAttribute(b.colors, 3));
  if (b.uvs.length) geometry.setAttribute("uv", new THREE.Float32BufferAttribute(b.uvs, 2));
  geometry.computeBoundingSphere();
  return geometry;
}

function boardColor(distance: number, sign: number): THREE.Color {
  const run = Math.floor(distance / BOARD_RUN_M);
  const hash = (Math.imul(run + (sign > 0 ? 7919 : 0), 2654435761) >>> 0) % BOARD_COLORS.length;
  return BOARD_COLORS[hash];
}

/** The inner face of the wall on one side, measured from the centreline. */
export function barrierOffsetAt(
  halfWidth: HalfWidth,
  room: ApronRoom | null,
  s: number,
  sign: number,
  reach?: ReachLimit | null,
): number {
  const paving = room ? apronRoomAt(room, s, sign) : 0;
  const offset = halfWidthAt(halfWidth, s) + Math.max(paving, BARRIER_MIN_CLEARANCE_M) + BARRIER_SETBACK_M;
  // Inside a hairpin, or facing another leg, the wall stops short, outer face included.
  return reach ? Math.min(offset, reachLimitAt(reach, s, sign) - BARRIER_THICKNESS_M) : offset;
}

/** Metres along the lap and across it, positive on the +side, and over the road where the run-off is not level with it. */
export type RunOffPoint = [number, number, number?];

/**
 * A run-off's own wall, where it stands further back than an offset from a tight bend can reach.
 * The road's barrier is left out beside it.
 */
export interface RunOffWall {
  points: RunOffPoint[];
  /**
   * The run-off goes on down a street: its wall ends there, and the road's own barrier starts again
   * at `fromM` with a nose, back along the street's other side by `points`.
   */
  street?: { fromM: number; points: RunOffPoint[]; /** Red and white blocks from the road on. */ stripedM?: number };
  /** White blocks on its asphalt, by their corners. */
  paint?: [RunOffPoint, RunOffPoint, RunOffPoint, RunOffPoint][];
  /** A yellow hump behind the kerb, along its middle: what keeps cars from cutting across. */
  hump?: RunOffPoint[];
}

export interface BarrierOptions {
  /** Stretches with no barrier on that side: along the pit lane. */
  hiddenAt?: (s: number, sign: number) => boolean;
  reach?: ReachLimit | null;
  /** Under a roof there is no fence on top. */
  roofedAt?: (s: number) => boolean;
  runOffs?: RunOffWall[];
}

/** Whether a run-off's own wall stands beside the road at `s`, on that side. */
export function besideRunOff(runOffs: RunOffWall[], s: number, sign: number, lapLengthM: number): boolean {
  return runOffs.some(({ points, street }) => {
    if (Math.sign(points[0][1]) !== sign) return false;
    const past = (((s * lapLengthM - points[0][0]) % lapLengthM) + lapLengthM) % lapLengthM;
    return past <= (street?.fromM ?? points[points.length - 1][0]) - points[0][0];
  });
}

/** The point `across` of the lap at `s`, and the way across. */
function besideLap(curve: THREE.CatmullRomCurve3, s: number, across: number, sign: number): Station {
  const at = ((s % 1) + 1) % 1;
  const out = new THREE.Vector3().crossVectors(curve.getTangentAt(at), UP);
  if (out.lengthSq() < 1e-6) out.set(1, 0, 0);
  out.normalize().multiplyScalar(sign);
  return { p: curve.getPointAt(at).addScaledVector(out, across), out };
}

/** The feet of a run-off's walls: the one across its end, and the street's other side. */
function runOffLines(
  curve: THREE.CatmullRomCurve3,
  halfWidth: HalfWidth,
  room: ApronRoom | null,
  reach: ReachLimit | null | undefined,
  { points, street }: RunOffWall,
): { sign: number; outer: THREE.CatmullRomCurve3; nose?: THREE.CatmullRomCurve3 } {
  const lengthM = curve.getLength();
  const sign = Math.sign(points[0][1]);
  const placed = ([m, across, over = 0]: RunOffPoint) => {
    const { p } = besideLap(curve, m / lengthM, Math.abs(across), sign);
    return p.setY(p.y + over);
  };
  const onRoad = (m: number) =>
    besideLap(curve, m / lengthM, barrierOffsetAt(halfWidth, room, m / lengthM, sign, reach), sign).p;
  // The wall takes over from the road's barrier, and hands back to it unless a street leads away.
  const [first, last] = [points[0], points[points.length - 1]];
  const end = street ? placed(last) : onRoad(last[0]);
  return {
    sign,
    outer: new THREE.CatmullRomCurve3([onRoad(first[0]), ...points.slice(1, -1).map(placed), end]),
    nose: street && new THREE.CatmullRomCurve3([onRoad(street.fromM), ...street.points.map(placed)]),
  };
}

/** Where a run-off's wall is jointed, in metres along it: at every stripe, then at every post. */
function jointsAlong(lengthM: number, stripes: number): number[] {
  const from = stripes * STRIPE_M;
  const plain = Math.ceil((lengthM - from) / POST_SPACING_M);
  return [
    ...Array.from({ length: stripes }, (_, i) => i * STRIPE_M),
    ...Array.from({ length: plain + 1 }, (_, i) => from + (i / plain) * (lengthM - from)),
  ];
}

const stripeCount = (street: RunOffWall["street"]) => Math.round((street?.stripedM ?? 0) / STRIPE_M);

/** What a run-off is driven on, from the white line, under the verge, to its walls. */
export function buildRunOffFloor(
  curve: THREE.CatmullRomCurve3,
  halfWidth: HalfWidth,
  raise: number,
  room: ApronRoom | null,
  reach: ReachLimit | null,
  runOffs: RunOffWall[],
): THREE.BufferGeometry {
  const lengthM = curve.getLength();
  const positions: number[] = [];
  const index: number[] = [];
  for (const runOff of runOffs) {
    const { sign, outer, nose } = runOffLines(curve, halfWidth, room, reach, runOff);
    const fromM = runOff.points[0][0];
    const toM = runOff.street?.fromM ?? runOff.points[runOff.points.length - 1][0];
    const count = Math.ceil((toM - fromM) / FLOOR_STEP_M);
    const road = Array.from({ length: count + 1 }, (_, i) => {
      const s = (fromM + ((toM - fromM) * i) / count) / lengthM;
      return besideLap(curve, s, halfWidthAt(halfWidth, ((s % 1) + 1) % 1), sign).p;
    });
    // Jointed as the wall is and as far as its middle, or a sliver of daylight shows along its foot.
    const under = (line: THREE.CatmullRomCurve3, facing: number, stripes = 0) => {
      const length = line.getLength();
      return jointsAlong(length, stripes).map((d) => {
        const u = Math.min(1, d / length);
        const out = line.getTangentAt(u).cross(UP).setY(0).normalize();
        return line.getPointAt(u).addScaledVector(out, (facing * BARRIER_THICKNESS_M) / 2);
      });
    };
    const ring = [...road, ...(nose ? under(nose, -sign, stripeCount(runOff.street)) : []), ...under(outer, sign).reverse()];
    const first = positions.length / 3;
    for (const p of ring) positions.push(p.x, p.y + raise, p.z);
    const flat = ring.map((p) => new THREE.Vector2(p.x, p.z));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(flat, [])) {
      const up = flat[b].clone().sub(flat[a]).cross(flat[c].clone().sub(flat[a])) < 0;
      index.push(first + a, first + (up ? b : c), first + (up ? c : b));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(positions.map((_, k) => Number(k % 3 === 1)), 3));
  geometry.setIndex(index);
  return geometry;
}

/** Clear of the floor, which is not quite flat under a block. */
const PAINT_RAISE_M = 0.02;
const PAINT_WHITE = new THREE.Color("#ffffff");
const HUMP = { halfWidthM: 0.45, heightM: 0.16, stepM: 0.75, sides: 6, color: new THREE.Color("#f2b705") };

export function buildRunOffPaint(
  curve: THREE.CatmullRomCurve3,
  runOffs: RunOffWall[],
  raise: number,
): THREE.BufferGeometry | null {
  const lengthM = curve.getLength();
  const paint = buffers();
  const placed = ([m, across, over = 0]: RunOffPoint) => {
    const { p } = besideLap(curve, m / lengthM, Math.abs(across), Math.sign(across));
    return p.setY(p.y + over + raise + PAINT_RAISE_M);
  };
  for (const { paint: blocks = [], hump } of runOffs) {
    for (const [a, b, c, d] of blocks) quad(paint, [placed(a), placed(b), placed(d), placed(c)], [UP, UP], PAINT_WHITE);
    if (!hump) continue;
    const line = new THREE.CatmullRomCurve3(hump.map(placed));
    const steps = Math.ceil(line.getLength() / HUMP.stepM);
    // Half a round bar laid on the ground, tapering to nothing at both ends.
    const ribs = Array.from({ length: steps + 1 }, (_, i) => {
      const p = line.getPointAt(i / steps);
      const out = line.getTangentAt(i / steps).cross(UP).setY(0).normalize();
      const full = Math.sqrt(Math.sin((i / steps) * Math.PI));
      return Array.from({ length: HUMP.sides + 1 }, (_, k) => {
        const turn = (k / HUMP.sides) * Math.PI;
        const normal = out.clone().multiplyScalar(Math.cos(turn)).addScaledVector(UP, Math.sin(turn));
        const at = p.clone().addScaledVector(out, Math.cos(turn) * HUMP.halfWidthM * full);
        return { at: at.setY(at.y + Math.sin(turn) * HUMP.heightM * full), normal };
      });
    });
    for (let i = 0; i < steps; i++) {
      for (let k = 0; k < HUMP.sides; k++) {
        const [a, b, c, d] = [ribs[i][k], ribs[i + 1][k], ribs[i][k + 1], ribs[i + 1][k + 1]];
        quad(paint, [a.at, b.at, c.at, d.at], [a.normal, b.normal], HUMP.color);
      }
    }
  }
  return paint.positions.length ? toGeometry(paint) : null;
}

/** One end of a piece of wall: the foot of its inner face, and the way out from the road. */
interface Station {
  p: THREE.Vector3;
  out: THREE.Vector3;
}

export function buildBarrierGeometry(
  curve: THREE.CatmullRomCurve3,
  halfWidth: HalfWidth,
  /** Height of the driving surface above the curve. */
  raise: number,
  samples: number,
  room: ApronRoom | null,
  { hiddenAt, reach, roofedAt, runOffs = [] }: BarrierOptions = {},
): BarrierGeometry | null {
  const n = samples;
  if (n < 8) return null;
  const totalLength = curve.getLength();
  if (!(totalLength > 0)) return null;

  const wall = buffers();
  const frame = buffers();
  const wire = buffers();

  const stretch = (a: Station, b: Station, alongA: number, alongB: number, board: THREE.Color, fenced: boolean, foot = BARRIER_FOOT_M) => {
    const at = ({ p, out }: Station, across: number, over: number) =>
      new THREE.Vector3(p.x + out.x * across, p.y + raise + over, p.z + out.z * across);
    const face = (o0: number, y0: number, o1: number, y1: number): [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3] =>
      [at(a, o0, y0), at(b, o0, y0), at(a, o1, y1), at(b, o1, y1)];
    const inward: [THREE.Vector3, THREE.Vector3] = [a.out.clone().negate(), b.out.clone().negate()];
    const top = BARRIER_HEIGHT_M;
    quad(wall, face(0, -foot, 0, top), inward, board);
    quad(wall, face(0, top, BARRIER_THICKNESS_M, top), [UP, UP], STEEL);
    quad(wall, face(BARRIER_THICKNESS_M, -foot, BARRIER_THICKNESS_M, top), [a.out, b.out], STEEL);
    if (!fenced) return;
    // The fence stands on the wall's centre line.
    const middle = BARRIER_THICKNESS_M / 2;
    const fence = top + FENCE_HEIGHT_M;
    quad(wire, face(middle, top, middle, fence), inward, undefined, [
      alongA / FENCE_TILE_M,
      alongB / FENCE_TILE_M,
      0,
      FENCE_HEIGHT_M / FENCE_TILE_M,
    ]);
    quad(frame, face(middle, fence - RAIL_M, middle, fence), inward);
  };

  const post = ({ p, out }: Station) => {
    const tangent = new THREE.Vector3().crossVectors(UP, out).normalize();
    const base = p.y + raise + BARRIER_HEIGHT_M;
    const corner = (along: number, across: number, y: number) =>
      p.clone().addScaledVector(tangent, along).addScaledVector(out, BARRIER_THICKNESS_M / 2 + across).setY(y);
    const h = POST_HALF_M;
    const faces: [number, number, number, number, THREE.Vector3][] = [
      [-h, -h, h, -h, out.clone().negate()],
      [h, -h, h, h, tangent.clone()],
      [h, h, -h, h, out.clone()],
      [-h, h, -h, -h, tangent.clone().negate()],
    ];
    for (const [a0, o0, a1, o1, normal] of faces) {
      const top = base + FENCE_HEIGHT_M;
      quad(frame, [corner(a0, o0, base), corner(a1, o1, base), corner(a0, o0, top), corner(a1, o1, top)], [normal, normal]);
    }
  };

  for (const sign of [1, -1]) {
    const beyond = (s: number) => besideRunOff(runOffs, s, sign, totalLength);
    const stationAt = (s: number) => besideLap(curve, s, barrierOffsetAt(halfWidth, room, s, sign, reach), sign);
    const stations = Array.from({ length: n + 1 }, (_, i) => stationAt(i / n));
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) / n;
      const [from, to] = [beyond(i / n), beyond((i + 1) / n)];
      if (hiddenAt?.(s, sign) || (from && to)) continue;
      // A piece that reaches into a run-off is cut where the other wall starts.
      let ends = [i / n, (i + 1) / n];
      if (from || to) {
        let [out, within] = from ? [ends[1], ends[0]] : ends;
        for (let step = 0; step < CUT_STEPS; step++) {
          const middle = (out + within) / 2;
          if (beyond(middle)) within = middle;
          else out = middle;
        }
        ends = from ? [out, ends[1]] : [ends[0], out];
      }
      stretch(
        from ? stationAt(ends[0]) : stations[i],
        to ? stationAt(ends[1]) : stations[i + 1],
        ends[0] * totalLength,
        ends[1] * totalLength,
        boardColor(s * totalLength, sign),
        !roofedAt?.(s),
      );
    }
    for (let d = 0; d < totalLength; d += POST_SPACING_M) {
      const s = d / totalLength;
      if (!hiddenAt?.(s, sign) && !beyond(s) && !roofedAt?.(s)) post(stationAt(s));
    }
  }

  /** Stands along `line`; `facing` is the side of its own direction the outer face is on. */
  const run = (line: THREE.CatmullRomCurve3, fromM: number, sign: number, facing: number, stripes = 0) => {
    const lengthM = line.getLength();
    const along = jointsAlong(lengthM, stripes);
    const stations = along.map((d): Station => ({
      p: line.getPointAt(Math.min(1, d / lengthM)),
      out: line.getTangentAt(Math.min(1, d / lengthM)).cross(UP).setY(0).normalize().multiplyScalar(facing),
    }));
    for (let i = 0; i + 1 < stations.length; i++) {
      const board = i < stripes ? STRIPES[i % 2] : boardColor(fromM + along[i], sign);
      stretch(stations[i], stations[i + 1], along[i], along[i + 1], board, true, RUN_OFF_FOOT_M);
      if (i >= stripes || i % POST_SPACING_M === 0) post(stations[i]);
    }
  };

  for (const runOff of runOffs) {
    const { sign, outer, nose } = runOffLines(curve, halfWidth, room, reach, runOff);
    run(outer, runOff.points[0][0], sign, sign);
    if (nose && runOff.street) run(nose, runOff.street.fromM, sign, -sign, stripeCount(runOff.street));
  }

  if (wall.positions.length === 0) return null;
  return { wall: toGeometry(wall), frame: toGeometry(frame), wire: toGeometry(wire) };
}
