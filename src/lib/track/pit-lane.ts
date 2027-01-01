import * as THREE from "three";
import type { GridLayout } from "@/lib/race/start-grid";
import type { BuiltGantry } from "@/lib/track/start-finish";
import { STAND, buildStand } from "@/lib/track/pit-stand";
import { buildTerrace, type PitTerrace } from "@/lib/track/pit-terrace";
import { FLOOR, buildUpperFloors } from "@/lib/track/pit-upper-floors";
import { halfWidthAt, type HalfWidth } from "@/lib/track/track-geometry";

/**
 * The pit lane beside the lap, in the lap's own coordinates: metres along it from s = 0,
 * negative before it, and metres off the centreline, positive toward the pits.
 */
export interface PitLane {
  /** The pits lie on the left of the lap, its -side. The gantry's feet are still counted to the right. */
  isLeft?: true;
  /** Both edges, with their corners rounded. `null` is the road's own edge: the lane is part of it. */
  lane: { atM: number; inner: number | null; outer: number | null }[];
  /** How far under its place beside the road the lane lies, `[atM, dropM]`, where the ground past the pit wall falls away. */
  fall?: [number, number][];
  /** How far either way its edges are averaged, where they are measured closely enough to need little of it. */
  roundM?: number;
  /**
   * The face of the pit building, and its garages, row by row from the pit entry. They stand
   * before it and open on the lane: away from the road where the building is between the two.
   * A building at an angle to the road gives its face as `[atM, offsetM]` points.
   */
  garages: {
    offsetM: number | [number, number][];
    facesAway?: true;
    baysPerTeam?: number;
    rows: { fromM: number; toM: number; teams: number }[];
    /** The concrete before them starts here, where it goes on past the first. */
    apronFromM?: number;
  };
  /** The pit building, where the bake has none: its road side and its height. */
  building?: { backM: number; heightM: number; spans: [number, number][] };
  /** The lane's own paving, where it is not the road's. */
  paving?: string;
  /** A guard rail along the far side too: nothing else stands there. */
  outerRail?: true;
  /** What lies past that rail, where the lane runs above the lap. */
  terrace?: PitTerrace;
  /**
   * The road into the lane where it leaves the lap at a right angle: its middle, from inside the lap up
   * to the lane, and how much of the lap's edge it takes. An `open` one parts from the lap at a slant
   * and has no walls of its own.
   */
  entry?: { points: LanePoint[]; widthM: number; mouth: [number, number]; open?: true };
  /**
   * A road of its own back to the lap, where the way out leaves the straight again to pass inside a corner.
   * An `open` one has no wall, and the ground between it and the corner is the survey's.
   */
  exit?: {
    open?: true;
    points: LanePoint[];
    widthM: number;
    /** Bare concrete behind that corner's kerb: along the lap, and its share of the way to the road at its widest. */
    island?: { fromM: number; toM: number; reach: number };
  };
  /**
   * Where the pit wall stands, how far off the road's edge, and its colour. Past its ends the island is
   * painted road, or the ground where it is `grass`.
   */
  wall: { fromM: number; toM: number; clearanceM?: number; color?: string };
  /** One colour for the island's paint, where it is not banded red and white. */
  islandPaint?: string;
  grassIsland?: true;
  /** Where the speed limit starts and ends. */
  limit: [number, number];
  /** Paint that is not an edge of the lane. */
  lines: { points: LanePoint[]; dashM?: number; color?: string }[];
  /** A woven strip painted along the straight. */
  band?: WovenBand;
  /** A sponsor's boxes painted in the lane before the garages, end to end, in turns of their colours. */
  boxes?: { fromM: number; toM: number; nearM: number; farM: number; pitchM: number; colors: string[] };
  /** The chequered line races end on, from one edge to the other, where it is not the start line. */
  finish?: { atM: number; fromM: number; toM: number };
  /** The gantry the start lights hang from: where along the lap, and where its two feet stand. */
  gantry: { atM: number } & BuiltGantry;
  grid: GridLayout;
}

interface WovenBand {
  fromM: number;
  toM: number;
  /** Its edge by the road and the one away from it, metres off the lap's middle. */
  nearM: number;
  farM: number;
  borderM: number;
  colors: Record<"border" | "field" | "light" | "deep", string>;
  /** From one large diamond to the next; a small one stands between them. */
  pitchM: number;
  /** White bars across it. */
  barsM: number[];
}

/** Metres along the lap, metres off its middle, and a lift where the ground is not level with the road. */
type LanePoint = [atM: number, offsetM: number, liftM?: number];

/** Whose garages they are: the colours their gear is painted in. */
export interface PitTeam {
  name: string;
  body: string;
  accent: string;
}

/** Along the lap, how far apart the lane is sampled. */
const STEP_M = 4;
const LINE_WIDTH_M = 0.2;
/** Clear of the asphalt it is painted on. No two paints that meet lie on one level, or they flicker. */
const PAINT_RAISE_M = 0.02;
const FILL_RAISE_M = 0.03;
const TRIM_RAISE_M = 0.04;
const MARK_RAISE_M = 0.055;
/** Between lines painted side by side. */
const LINE_STEP_M = 0.003;
/** The lane over the road it joins, which would share its plane. */
const JOIN_RAISE_M = 0.03;
/** The island's paint lies by the road, under its kerbs. */
const ISLAND_PAINT_RAISE_M = 0.01 - JOIN_RAISE_M;
/** A road of its own passes under the lane's end, not through it. */
const UNDER_LANE_M = 0.01;
/** Over the ground beside the road, which is not as even as the road. */
const BAND_LIFT_M = 0.05;
/** An edge is averaged over this far either way, or the lane swings out in corners. */
const ROUND_M = 12;
/** The lane climbs away from the wall: the ground beside a straight does too, and would come through. */
const CROSSFALL = 0.02;
/** The fast lane may be this wide at most (FIA F1 Sporting Regulations, pit lane article). */
const FAST_LANE_M = 3.5;
const SKIRT_M = 1.4;
/** From the front of the pit wall back, the ground is down where the lane is. */
const FALL_WIDTH_M = 1;

/** Between the road's edge and the pit wall. */
const WALL_CLEARANCE_M = 0.8;
const WALL_THICKNESS_M = 0.4;
const WALL_HEIGHT_M = 1.1;
/** Three beams on posts, on a concrete foot. */
const RAIL = { footM: 0.2, beamsM: [[0.28, 0.52], [0.56, 0.8], [0.84, 1.08]], depthM: 0.1, postM: 0.14 };
/** Where its own road leaves the lap, there is no wall across the way. */
const ENTRY_OPEN_M = 18;
/** A road of its own turns tighter than the lane beside a straight. */
const ROAD_STEP_M = 1.5;
/** The ground lies this far under a lane, and rises to it over this width. */
export const BANK = { sinkM: 0.03, widthM: 9, dropM: 1.4 };
const ISLAND_HEIGHT_M = 0.15;
/** Paved behind the pit wall, where the rest of the island is grass. */
const APRON_M = 3.2;
/** The island's noses and the foot of the wall are painted along in bands this wide. */
const BAND_M = 0.7;

/** Over a stand on the wall. */
const ROOF = { atM: 2.9, slabM: 0.35 };

/** Bays in front of the building's face, by a hair: what is baked there is a blank wall. */
const GARAGE = { clearM: 0.4, baysPerTeam: 4, pierM: 0.5, depthM: 1.8, openM: 3.3, topM: 4.5, lampM: 0.25 };
/** Where a car stops to be served, off the fast lane's line. */
const BOX = { offLineM: 1.4, clearM: 0.3, lengthM: 5.6, widthM: 2.4 };
/** The arm over a box that carries the air lines and the lights. */
const BOOM = { heightM: 2.9, reachM: 4.2, halfM: 0.11 };
const TYRES = { widthM: 1.5, heightM: 1.5, depthM: 0.7 };
/** The board with the team's name: over two of its bays, and along the edge of its stand's roof. */
const BOARD = { lengthM: 13.6, heightM: 0.85 };
/** A pit building's upper floors are glass on both sides. */
const BUILDING = { stepM: 8, offLaneM: 0.3, glassM: [[5.2, 7.1], [7.9, 9.4]] };
const FINISH = { rows: 4, rowM: 0.24, cellM: 0.72 };

const ASPHALT = new THREE.Color("#5f5e5b");
/** Where the cars are worked on: concrete, not asphalt. */
const WORKING_LANE = new THREE.Color("#7c7a75");
const WHITE = new THREE.Color("#f2f4f7");
const YELLOW = new THREE.Color("#f0c419");
const ISLAND = new THREE.Color("#ada398");
/** The concrete that goes on past it, as the ground's own map has it. */
const APRON = new THREE.Color("#8d8880");
const BARE_CONCRETE = new THREE.Color("#a7a49a");
const RED = new THREE.Color("#c8322b");
const WALL = new THREE.Color("#d9dadc");
const STEEL = new THREE.Color("#a6abad");
const BLACK = new THREE.Color("#17181b");
const SCREEN = new THREE.Color("#2f4a63");
const GARAGE_BACK = new THREE.Color("#b4bac1");
const GARAGE_LAMP = new THREE.Color("#ffffff");

export interface PitLaneGeometry {
  /** The lane and its paint, drawn as the road is, and after them the paving between it and the lap. */
  surface: THREE.BufferGeometry;
  /** How many of its vertices are the lane's own. */
  laneVertices: number;
  /** What stands beside it: the island, the wall, the teams' stands and the garages. */
  solids: THREE.BufferGeometry;
  /** Ground sloping down from the lane's edges, painted as the ground is; none where a rail closes it off. */
  banks: THREE.BufferGeometry | null;
  /** Name boards. Each reads one row of a picture that has a row to a team. */
  boards: THREE.BufferGeometry;
}

class Surface {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();

  /** Corners in order round the face; `facing` is the way it is seen from. */
  quad(corners: THREE.Vector3[], color: THREE.Color, facing: THREE.Vector3) {
    const [p, q, r, s] = corners;
    // Off the diagonals, so a face pinched to a triangle still tells its sides apart.
    this.a.subVectors(r, p);
    this.b.subVectors(s, q);
    const triangles = this.a.cross(this.b).dot(facing) >= 0 ? [[p, q, r], [p, r, s]] : [[p, r, q], [p, s, r]];
    for (const [u, v, w] of triangles) {
      // Where the lane tapers to a point, half of its last face is nothing.
      if (this.a.subVectors(v, u).cross(this.b.subVectors(w, u)).lengthSq() < 1e-8) continue;
      for (const corner of [u, v, w]) {
        this.positions.push(corner.x, corner.y, corner.z);
        this.colors.push(color.r, color.g, color.b);
      }
    }
  }

  get count() {
    return this.positions.length / 3;
  }

  append({ positions, colors }: Surface) {
    for (const value of positions) this.positions.push(value);
    for (const value of colors) this.colors.push(value);
  }

  /** `lit` straight from above, it matches the flat ground beside it. */
  build(lit?: "above"): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(this.colors, 3));
    if (lit) geometry.setAttribute("normal", new THREE.Float32BufferAttribute(this.positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    else geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    return geometry;
  }
}

function fallAt(fall: [number, number][], atM: number): number {
  const next = fall.findIndex(([m]) => m >= atM);
  if (next < 1) return fall[next < 0 ? fall.length - 1 : 0][1];
  const [[m0, d0], [m1, d1]] = [fall[next - 1], fall[next]];
  return THREE.MathUtils.mapLinear(atM, m0, m1, d0, d1);
}

/** Which side of the lap the pits are on. */
export const pitSide = (pit: PitLane): 1 | -1 => (pit.isLeft ? -1 : 1);

/** Whether `s` is alongside the lane, where that side of the road has no barrier. */
export function besidePitLane(pit: PitLane, s: number, lapLengthM: number): boolean {
  const from = pit.lane[0].atM;
  const to = pit.lane[pit.lane.length - 1].atM;
  const past = (((s * lapLengthM - from) % lapLengthM) + lapLengthM) % lapLengthM;
  return past <= to - from || leavesFor(pit, s, lapLengthM) || besideExit(pit, s, lapLengthM);
}

/** Whether `s` is alongside the exit's own road. */
function besideExit({ exit }: PitLane, s: number, lapLengthM: number): boolean {
  if (!exit) return false;
  const past = wrapAt(s * lapLengthM - exit.points[0][0], lapLengthM);
  return past >= 0 && past <= exit.points[exit.points.length - 1][0] - exit.points[0][0];
}

/** Whether `s` is where the lane's own road leaves the lap. */
export function leavesFor({ entry }: PitLane, s: number, lapLengthM: number): boolean {
  if (!entry) return false;
  const past = wrapAt(s * lapLengthM - entry.mouth[0], lapLengthM);
  return past >= 0 && past <= entry.mouth[1] - entry.mouth[0];
}

/** Whether a car may cross the road's own edge into the lane, or out of it. */
export function opensToPitLane(pit: PitLane, s: number, lapLengthM: number): boolean {
  const edges = edgesAt(pit, wrapAt(s * lapLengthM, lapLengthM), 0);
  return (!!edges && edges.joined) || leavesFor(pit, s, lapLengthM) || besideExit(pit, s, lapLengthM);
}

/** Lap distance as the data counts it: negative over the second half. */
function wrapAt(m: number, lapLengthM: number): number {
  const at = ((m % lapLengthM) + lapLengthM) % lapLengthM;
  return at > lapLengthM / 2 ? at - lapLengthM : at;
}

function edgesAt(pit: PitLane, atM: number, roadEdge: number) {
  const first = pit.lane[0].atM;
  const last = pit.lane[pit.lane.length - 1].atM;
  if (atM < first || atM > last) return null;
  const raw = (m: number) => {
    const next = Math.max(1, pit.lane.findIndex((point) => point.atM >= m));
    const [a, b] = [pit.lane[next - 1], pit.lane[next]];
    const t = (m - a.atM) / (b.atM - a.atM);
    const mix = (from: number | null, to: number | null) =>
      THREE.MathUtils.lerp(from ?? roadEdge, to ?? roadEdge, t);
    return { inner: mix(a.inner, b.inner), outer: mix(a.outer, b.outer), joined: a.inner === null || b.inner === null };
  };
  const { joined } = raw(atM);
  // Narrower toward the lane's ends, where it has to meet the road exactly.
  const reach = Math.min(pit.roundM ?? ROUND_M, atM - first, last - atM);
  // The same where the island starts, or its nose begins beside the road's edge line.
  const island = pit.lane.filter((point) => point.inner !== null);
  const innerReach = Math.max(0, Math.min(reach, atM - island[0].atM, island[island.length - 1].atM - atM));
  let inner = 0;
  let outer = 0;
  for (let k = -3; k <= 3; k++) {
    inner += raw(atM + (innerReach * k) / 3).inner / 7;
    outer += raw(atM + (reach * k) / 3).outer / 7;
  }
  if (joined) inner = roadEdge;
  return { inner, outer: Math.max(inner, outer), joined };
}

/** How the lane lies against the road beside it. Past open grass it is as low. */
function riseOff(pit: PitLane, atM: number, offset: number, road: number): number {
  const clearanceM = pit.wall.clearanceM ?? WALL_CLEARANCE_M;
  const drop = pit.fall ? fallAt(pit.fall, atM) * THREE.MathUtils.clamp((offset - road - clearanceM) / FALL_WIDTH_M, 0, 1) : 0;
  return Math.max(0, offset - road) * (pit.grassIsland ? 0 : CROSSFALL) - drop;
}

/** A point of the lane in the scene, `offset` from the lap's middle toward the pits. */
export function lanePlace(
  pit: PitLane, curve: THREE.CatmullRomCurve3, halfWidth: HalfWidth, raise: number, atM: number, offset: number, lift = 0,
): THREE.Vector3 {
  const s = (((atM / curve.getLength()) % 1) + 1) % 1;
  const side = curve.getTangentAt(s).setY(0).normalize().cross(new THREE.Vector3(0, 1, 0)).multiplyScalar(pitSide(pit));
  const point = curve.getPointAt(s).addScaledVector(side, offset);
  return point.setY(point.y + raise + JOIN_RAISE_M + riseOff(pit, atM, offset, halfWidthAt(halfWidth, s)) + lift);
}

/** Where cars drive in the lane: the middle of the fast lane, or the road's edge while the two are one. */
export function fastLaneMiddle(pit: PitLane, atM: number, road: number): number {
  const edges = edgesAt(pit, atM, road);
  if (!edges) return road - FAST_LANE_M / 2;
  const far = edges.outer - FAST_LANE_M / 2;
  return pit.garages.facesAway ? far : Math.min(edges.inner + FAST_LANE_M / 2, far);
}

/** The edge of a car's box nearer the road: clear of the fast lane, and of what is painted along it. */
function boxEdge(pit: PitLane, line: number): number {
  if (pit.garages.facesAway) return line - BOX.offLineM - BOX.widthM;
  return Math.max(line + BOX.offLineM, (pit.boxes?.farM ?? -Infinity) + BOX.clearM);
}

/** From the middle of the fast lane to the middle of a team's box, toward the pits. */
export function boxShift(pit: PitLane, atM: number, road: number): number {
  const { inner, outer } = edgesAt(pit, atM, road)!;
  return boxEdge(pit, fastLine(pit, inner, outer)) + BOX.widthM / 2 - fastLaneMiddle(pit, atM, road);
}

/** The line between the fast lane, which is the side away from the garages, and the working one. */
function fastLine(pit: PitLane, inner: number, outer: number): number {
  return pit.garages.facesAway ? Math.max(inner, outer - FAST_LANE_M) : Math.min(outer, inner + FAST_LANE_M);
}

/** Each team's stretch of the garages, from the pit entry on. */
export function garagePlaces({ garages }: PitLane): { from: number; teamM: number; first: boolean }[] {
  return garages.rows.flatMap((row) => {
    const teamM = (row.toM - row.fromM) / row.teams;
    return Array.from({ length: row.teams }, (_, i) => ({ from: row.fromM + i * teamM, teamM, first: i === 0 }));
  });
}

export function buildPitLaneGeometry(
  pit: PitLane,
  curve: THREE.CatmullRomCurve3,
  halfWidth: HalfWidth,
  /** Height of the driving surface above the curve. */
  raise: number,
  /** From the pit entry on. */
  teams: PitTeam[],
): PitLaneGeometry {
  const lapLengthM = curve.getLength();
  const surface = new Surface();
  const beside = new Surface();
  const solids = new Surface();
  const banks = new Surface();
  const up = new THREE.Vector3(0, 1, 0);
  const hand = pitSide(pit);

  const frames = new Map<number, { p: THREE.Vector3; side: THREE.Vector3; along: THREE.Vector3; road: number }>();
  const frame = (atM: number) => {
    let found = frames.get(atM);
    if (!found) {
      const s = (((atM / lapLengthM) % 1) + 1) % 1;
      const along = curve.getTangentAt(s).setY(0).normalize();
      found = {
        p: curve.getPointAt(s),
        along,
        side: new THREE.Vector3().crossVectors(along, up).multiplyScalar(hand),
        road: halfWidthAt(halfWidth, s),
      };
      frames.set(atM, found);
    }
    return found;
  };
  const clearanceM = pit.wall.clearanceM ?? WALL_CLEARANCE_M;
  /** A point on the lane, or `lift` over it. */
  const at = (atM: number, offset: number, lift = 0) => {
    const { p, side, road } = frame(atM);
    return new THREE.Vector3(p.x + side.x * offset, p.y + raise + JOIN_RAISE_M + riseOff(pit, atM, offset, road) + lift, p.z + side.z * offset);
  };

  const from = pit.lane[0].atM;
  const to = pit.lane[pit.lane.length - 1].atM;
  const { garages } = pit;
  const islandPaint = pit.islandPaint && new THREE.Color(pit.islandPaint);
  const wallColor = pit.wall.color ? new THREE.Color(pit.wall.color) : WALL;
  const paving = pit.paving ? new THREE.Color(pit.paving) : ASPHALT;
  /** The building's face against where it is by the first garage. */
  const faceAt = (atM: number) => {
    if (typeof garages.offsetM === "number") return garages.offsetM;
    const next = Math.max(1, garages.offsetM.findIndex(([m]) => m >= atM));
    const [[m0, o0], [m1, o1]] = [garages.offsetM[next - 1], garages.offsetM[next]];
    return THREE.MathUtils.mapLinear(atM, m0, m1, o0, o1);
  };
  const garagesFrom = garages.rows[0].fromM;
  const shift = (atM: number) => faceAt(atM) - faceAt(garagesFrom);
  const garagesTo = garages.rows[garages.rows.length - 1].toM;
  /** The way the garages open, along `side`. */
  const outward = garages.facesAway ? 1 : -1;
  // Every bend in the data is a sample, or the lane cuts its own corners.
  const stops = new Set([...pit.lane.map((point) => point.atM), ...(pit.fall ?? []).map(([m]) => m).filter((m) => m > from && m < to)]);
  for (let m = Math.ceil(from / STEP_M) * STEP_M; m < to; m += STEP_M) stops.add(m);
  const marks = [...stops].sort((a, b) => a - b);

  /** A strip between two offsets at each end. */
  const strip = (m0: number, m1: number, o0: [number, number], o1: [number, number], color: THREE.Color, lift = 0, on = surface) => {
    if (o0[1] - o0[0] < 0.01 && o1[1] - o1[0] < 0.01) return;
    // Cut where the lane is, or a long piece runs straight where that bends and sinks into it.
    const cuts = [m0, ...marks.filter((m) => m > m0 + 0.01 && m < m1 - 0.01), m1];
    const between = (m: number, k: 0 | 1) => THREE.MathUtils.mapLinear(m, m0, m1, o0[k], o1[k]);
    for (let i = 0; i + 1 < cuts.length; i++) {
      const [a, b] = [cuts[i], cuts[i + 1]];
      on.quad([at(a, between(a, 0), lift), at(b, between(b, 0), lift), at(b, between(b, 1), lift), at(a, between(a, 1), lift)], color, up);
    }
  };

  /** A strip that stands up: its top and its two long sides. */
  const ledge = (m0: number, m1: number, o0: [number, number], o1: [number, number], height: number, color: THREE.Color) => {
    const back = frame(m0).side;
    solids.quad([at(m0, o0[0], height), at(m1, o1[0], height), at(m1, o1[1], height), at(m0, o0[1], height)], color, up);
    solids.quad([at(m0, o0[0], height), at(m1, o1[0], height), at(m1, o1[0], -0.2), at(m0, o0[0], -0.2)], color, back.clone().negate());
    solids.quad([at(m0, o0[1], height), at(m1, o1[1], height), at(m1, o1[1], -SKIRT_M), at(m0, o0[1], -SKIRT_M)], color, back);
  };

  /** Either side may differ at the two ends, for a face at a slant. */
  const box = (
    atM: number, lengthM: number, one: number | [number, number], other: number | [number, number], bottom: number, top: number, color: THREE.Color,
  ) => {
    const [m0, m1] = [atM - lengthM / 2, atM + lengthM / 2];
    const [one0, one1] = typeof one === "number" ? [one, one] : one;
    const [other0, other1] = typeof other === "number" ? [other, other] : other;
    const [near0, far0] = [Math.min(one0, other0), Math.max(one0, other0)];
    const [near1, far1] = [Math.min(one1, other1), Math.max(one1, other1)];
    const { along, side } = frame(atM);
    const c = (m: number, o: number, lift: number) => at(m, o, lift);
    solids.quad([c(m0, near0, top), c(m1, near1, top), c(m1, far1, top), c(m0, far0, top)], color, up);
    solids.quad([c(m0, near0, bottom), c(m1, near1, bottom), c(m1, near1, top), c(m0, near0, top)], color, side.clone().negate());
    solids.quad([c(m0, far0, bottom), c(m1, far1, bottom), c(m1, far1, top), c(m0, far0, top)], color, side);
    solids.quad([c(m0, near0, bottom), c(m0, far0, bottom), c(m0, far0, top), c(m0, near0, top)], color, along.clone().negate());
    solids.quad([c(m1, near1, bottom), c(m1, far1, bottom), c(m1, far1, top), c(m1, near1, top)], color, along);
  };

  const tools = {
    at, box,
    out: (atM: number) => frame(atM).side.clone(),
    quad: (corners: THREE.Vector3[], color: THREE.Color, facing: THREE.Vector3) => solids.quad(corners, color, facing),
  };

  const fastLineAt = ({ inner, outer }: { inner: number; outer: number }) => fastLine(pit, inner, outer);

  for (let i = 0; i + 1 < marks.length; i++) {
    const m0 = marks[i];
    const m1 = marks[i + 1];
    const e0 = edgesAt(pit, m0, frame(m0).road)!;
    const e1 = edgesAt(pit, m1, frame(m1).road)!;
    const byGarages = m0 >= (garages.apronFromM ?? garagesFrom - STEP_M) && m1 <= garagesTo + STEP_M;
    const joined = e0.joined && e1.joined;

    const [fast0, fast1] = [e0, e1].map(fastLineAt);
    if (byGarages) {
      const [near, far] = garages.facesAway ? [WORKING_LANE, paving] : [paving, WORKING_LANE];
      strip(m0, m1, [e0.inner, fast0], [e1.inner, fast1], near);
      strip(m0, m1, [fast0, e0.outer], [fast1, e1.outer], far);
      strip(m0, m1, [fast0, fast0 + LINE_WIDTH_M], [fast1, fast1 + LINE_WIDTH_M], WHITE, PAINT_RAISE_M);
    } else {
      strip(m0, m1, [e0.inner, e0.outer], [e1.inner, e1.outer], paving);
      // Inside a tight corner the far edge turns back on itself, and its line would leave a tail there.
      const goesOn = at(m1, e1.outer).sub(at(m0, e0.outer)).dot(frame(m0).along) > 0;
      if (goesOn) strip(m0, m1, [e0.outer - LINE_WIDTH_M, e0.outer], [e1.outer - LINE_WIDTH_M, e1.outer], WHITE, PAINT_RAISE_M);
    }
    // Closes the slab in the ground.
    solids.quad(
      [at(m0, e0.outer), at(m1, e1.outer), at(m1, e1.outer, -SKIRT_M), at(m0, e0.outer, -SKIRT_M)],
      ASPHALT,
      frame(m0).side,
    );
    if (pit.outerRail) {
      ledge(m0, m1, [e0.outer, e0.outer + WALL_THICKNESS_M], [e1.outer, e1.outer + WALL_THICKNESS_M], RAIL.footM, WALL);
      const { side } = frame(m0);
      for (const [bottom, top] of RAIL.beamsM) {
        const [near0, near1] = [e0.outer + 0.1, e1.outer + 0.1];
        const [far0, far1] = [near0 + RAIL.depthM, near1 + RAIL.depthM];
        solids.quad([at(m0, near0, bottom), at(m1, near1, bottom), at(m1, near1, top), at(m0, near0, top)], STEEL, side.clone().negate());
        solids.quad([at(m0, far0, bottom), at(m1, far1, bottom), at(m1, far1, top), at(m0, far0, top)], STEEL, side);
        solids.quad([at(m0, near0, top), at(m1, near1, top), at(m1, far1, top), at(m0, far0, top)], STEEL, up);
      }
      const post = e0.outer + 0.1 + RAIL.depthM;
      box(m0, RAIL.postM, post, post + RAIL.postM, RAIL.footM, WALL_HEIGHT_M, STEEL);
    }
    if (!pit.outerRail && !byGarages) {
      banks.quad([at(m0, e0.outer, -BANK.sinkM), at(m1, e1.outer, -BANK.sinkM), at(m1, e1.outer + BANK.widthM, -BANK.dropM), at(m0, e0.outer + BANK.widthM, -BANK.dropM)], WHITE, up);
    }
    if (joined) continue;

    strip(m0, m1, [e0.inner, e0.inner + LINE_WIDTH_M], [e1.inner, e1.inner + LINE_WIDTH_M], WHITE, PAINT_RAISE_M);

    // The island between the road and the lane, and the pit wall along its road side.
    const [road0, road1] = [frame(m0).road, frame(m1).road];
    const walled = m0 >= pit.wall.fromM && m1 <= pit.wall.toM;
    if (pit.grassIsland) {
      banks.quad([at(m0, road0, -BANK.sinkM), at(m1, road1, -BANK.sinkM), at(m1, e1.inner, -BANK.sinkM), at(m0, e0.inner, -BANK.sinkM)], WHITE, up);
      if (!walled) continue;
      const [near0, near1] = [road0, road1].map((edge) => edge + clearanceM);
      const [foot0, foot1] = [Math.min(near0 + APRON_M, e0.inner), Math.min(near1 + APRON_M, e1.inner)];
      ledge(m0, m1, [near0 + 0.05, foot0], [near1 + 0.05, foot1], ISLAND_HEIGHT_M, APRON);
      ledge(m0, m1, [near0, near0 + WALL_THICKNESS_M], [near1, near1 + WALL_THICKNESS_M], WALL_HEIGHT_M, wallColor);
      continue;
    }
    const near0 = walled ? Math.min(e0.inner, road0 + clearanceM) : e0.inner;
    const near1 = walled ? Math.min(e1.inner, road1 + clearanceM) : e1.inner;
    for (let band = 0; band * BAND_M < Math.max(near0 - road0, near1 - road1); band++) {
      const [b0, b1] = [band * BAND_M, (band + 1) * BAND_M];
      strip(
        m0, m1,
        [Math.min(road0 + b0, near0), Math.min(road0 + b1, near0)],
        [Math.min(road1 + b0, near1), Math.min(road1 + b1, near1)],
        islandPaint || (band % 2 ? WHITE : RED),
        ISLAND_PAINT_RAISE_M,
        beside,
      );
    }
    if (!walled) continue;
    // Set back a touch, or its face and the wall's share a plane and flicker.
    const [set0, set1] = [Math.min(near0 + 0.05, e0.inner), Math.min(near1 + 0.05, e1.inner)];
    ledge(m0, m1, [set0, e0.inner], [set1, e1.inner], ISLAND_HEIGHT_M, ISLAND);
    ledge(m0, m1, [near0, near0 + WALL_THICKNESS_M], [near1, near1 + WALL_THICKNESS_M], WALL_HEIGHT_M, wallColor);
  }

  // The outer bank runs out past both ends of the lane, or it stops there as a step.
  if (!pit.outerRail) {
    for (const [m, way] of [[from, -1], [to, 1]]) {
      const { outer } = edgesAt(pit, m, frame(m).road)!;
      const [top, foot] = [at(m, outer, -BANK.sinkM), at(m, outer + BANK.widthM, -BANK.dropM)];
      const beyond = at(m, outer, -BANK.dropM).addScaledVector(frame(m).along, way * BANK.widthM);
      banks.quad([top, beyond, foot, foot], WHITE, up);
    }
  }
  // Where the island begins it comes up out of the ground, too.
  if (pit.grassIsland) {
    const foot = from - BANK.widthM;
    const { inner } = edgesAt(pit, from, frame(from).road)!;
    banks.quad([at(foot, frame(foot).road, -BANK.dropM), at(foot, inner, -BANK.dropM), at(from, inner, -BANK.sinkM), at(from, frame(from).road, -BANK.sinkM)], WHITE, up);
  }

  if (pit.terrace) {
    buildTerrace(
      tools,
      pit.terrace,
      // Under the rail's foot.
      (m) => edgesAt(pit, m, frame(m).road)!.outer + WALL_THICKNESS_M / 2,
    );
  }

  let coloured = 0;
  for (const line of pit.lines) {
    const over = TRIM_RAISE_M + (line.color ? coloured++ : 0) * LINE_STEP_M;
    const paint = line.color ? new THREE.Color(line.color) : WHITE;
    for (let i = 0; i + 1 < line.points.length; i++) {
      const [m0, o0, lift = 0] = line.points[i];
      const [m1, o1] = line.points[i + 1];
      const half = LINE_WIDTH_M / 2;
      if (m0 === m1) {
        const corners = [at(m0 - half, o0), at(m0 + half, o0), at(m0 + half, o1), at(m0 - half, o1)];
        for (const corner of corners) corner.y += lift + over;
        surface.quad(corners, paint, up);
        continue;
      }
      const stepM = line.dashM ?? STEP_M;
      const count = Math.max(1, Math.round((m1 - m0) / stepM));
      for (let k = 0; k < count; k += line.dashM ? 2 : 1) {
        const [a, b] = [k / count, (k + 1) / count];
        const [oa, ob] = [o0 + (o1 - o0) * a, o0 + (o1 - o0) * b];
        strip(
          m0 + (m1 - m0) * a, m0 + (m1 - m0) * b,
          [oa - half, oa + half], [ob - half, ob + half],
          paint, lift + over,
        );
      }
    }
  }

  if (pit.band) {
    const { fromM, toM, nearM, farM, borderM, colors, pitchM, barsM } = pit.band;
    const [border, field, light, deep] = [colors.border, colors.field, colors.light, colors.deep].map((color) => new THREE.Color(color));
    const [low, high] = [Math.min(nearM, farM), Math.max(nearM, farM)];
    const middle = (low + high) / 2;
    const halfM = middle - low - borderM;
    const pitches = Math.round((toM - fromM) / pitchM);
    const stepM = (toM - fromM) / pitches;
    // Every piece is cut to its neighbours: laid one over another, they flicker from afar.
    const diamond = (m: number, reachM: number, alongM: number, acrossM: number, heart: number) => {
      strip(m - reachM, m + reachM, [low, low + borderM], [low, low + borderM], border, BAND_LIFT_M);
      strip(m - reachM, m + reachM, [high - borderM, high], [high - borderM, high], border, BAND_LIFT_M);
      const place = (along: number, across: number) => at(m + along, middle + across, BAND_LIFT_M);
      for (const u of [-1, 1]) {
        for (const v of [-1, 1]) {
          const [tip, side, edge] = [place(u * alongM, 0), place(0, v * acrossM), place(0, v * halfM)];
          const [innerTip, innerSide, core] = [place(u * alongM * heart, 0), place(0, v * acrossM * heart), place(0, 0)];
          surface.quad([tip, place(u * reachM, 0), place(u * reachM, v * halfM), edge], field, up);
          surface.quad([tip, edge, side, side], field, up);
          surface.quad([tip, side, innerSide, innerTip], light, up);
          surface.quad([innerTip, innerSide, core, core], deep, up);
        }
      }
    };
    for (let i = 0; i < pitches; i++) {
      const m = fromM + i * stepM;
      diamond(m + stepM * 0.33, stepM * 0.33, 2.6, 1.6, 0.57);
      diamond(m + stepM * 0.83, stepM * 0.17, 1.3, 0.8, 0);
    }
    for (const m of barsM) strip(m - 0.5, m + 0.5, [low, high], [low, high], WHITE, BAND_LIFT_M + PAINT_RAISE_M * 1.5);
  }

  if (pit.boxes) {
    const { fromM, toM, nearM, farM, pitchM, colors } = pit.boxes;
    const paints = colors.map((color) => new THREE.Color(color));
    const [near, far] = [nearM + LINE_WIDTH_M, farM - LINE_WIDTH_M];
    // Each in short pieces: a long flat one would sink where the lane bends under it.
    const count = Math.round((toM - fromM) / pitchM) * 3;
    for (let i = 0; i < count; i++) {
      const [m0, m1] = [i, i + 1].map((k) => fromM + (k * (toM - fromM)) / count);
      const cut = i % 3 === 2 ? LINE_WIDTH_M : 0;
      strip(m0, m1 - cut, [near, far], [near, far], paints[Math.floor(i / 3) % paints.length], FILL_RAISE_M);
      if (cut) strip(m1 - cut, m1, [near, far], [near, far], WHITE, TRIM_RAISE_M);
      for (const o of [nearM, far]) strip(m0, m1, [o, o + LINE_WIDTH_M], [o, o + LINE_WIDTH_M], WHITE, TRIM_RAISE_M);
    }
  }

  /** A road of its own, by its middle, both edges painted. */
  const road = (
    { points, widthM }: { points: LanePoint[]; widthM: number },
    leftPaint: THREE.Color,
    color: THREE.Color,
    /** The sides that end in the open, and where along them a wall stands. */
    sides: number[],
    walled: (alongM: number) => boolean,
    /** Whether its middle has got to where something else goes on. */
    over: (middle: THREE.Vector3) => boolean = () => false,
    /** Whether a point is still on the lap: paving of another colour starts at the lap's edge, not over it. */
    onLap?: (point: THREE.Vector3) => boolean,
    /** Over how much of its start it leaves the lap, or `slant`: beside it, from the side away from it. */
    leaves: number | "slant" = ENTRY_OPEN_M,
  ) => {
    const middle = new THREE.CatmullRomCurve3(points.map(([m, o, lift]) => at(m, o, lift)));
    const half = widthM / 2;
    const lengthM = middle.getLength();
    const steps = Math.ceil(lengthM / ROAD_STEP_M);
    const place = (alongM: number, o: number) => {
      const across = middle.getTangentAt(alongM / lengthM).setY(0).normalize().cross(up).multiplyScalar(hand);
      return middle.getPointAt(alongM / lengthM).addScaledVector(across, o);
    };
    /** How far along each line beside the middle leaves the lap. */
    const starts = new Map<number, number>();
    const openM = leaves === "slant" ? 0 : leaves;
    const startOf = (o: number) => {
      if (!onLap || !openM) return 0;
      let start = starts.get(o);
      if (start === undefined) {
        start = 0;
        while (start < openM - 1 && onLap(place(start, o))) start += 0.05;
        starts.set(o, start);
      }
      return start;
    };
    /** The lap's edge is a curve across the mouth, so the paving is laid in strips. */
    const strips = onLap ? 8 : 1;
    const whole = Array.from({ length: steps + 1 }, (_, i) => {
      const alongM = (i / steps) * lengthM;
      let clearO = -half;
      if (leaves === "slant" && onLap) while (clearO < half && onLap(place(alongM, clearO))) clearO += 0.02;
      const parted = clearO <= -half;
      const edge = (o: number, lift = 0, isPaint = false) => {
        const startM = startOf(o);
        const point = place(alongM < openM ? startM + alongM * (1 - startM / openM) : alongM, parted || isPaint ? o : Math.max(o, clearO));
        return point.setY(point.y + lift - UNDER_LANE_M);
      };
      return Object.assign(edge, { parted });
    });
    const last = whole.findIndex((edge) => over(edge(0)));
    const edges = last < 0 ? whole : whole.slice(0, last + 1);
    for (let i = 0; i + 1 < edges.length; i++) {
      const [a, b] = [edges[i], edges[i + 1]];
      for (let k = 0; k < strips; k++) {
        const [left, right] = [k, k + 1].map((n) => -half + (widthM * n) / strips);
        surface.quad([a(left), b(left), b(right), a(right)], color, up);
      }
      for (const edge of [-half, half - LINE_WIDTH_M]) {
        if (edge < 0 && !(a.parted && b.parted)) continue;
        const inner = edge + LINE_WIDTH_M;
        surface.quad(
          [a(edge, PAINT_RAISE_M, true), b(edge, PAINT_RAISE_M, true), b(inner, PAINT_RAISE_M, true), a(inner, PAINT_RAISE_M, true)],
          edge < 0 ? leftPaint : WHITE, up,
        );
      }
      for (const side of sides) {
        const edge = side * half;
        const height = walled((i + 0.5) * ROAD_STEP_M) ? WALL_HEIGHT_M : 0;
        const out = a(edge).sub(a(0));
        const top = edge + side * WALL_THICKNESS_M;
        const rim = height ? WALL : color;
        if (pit.grassIsland) {
          const foot = edge + side * BANK.widthM * 0.7;
          banks.quad([a(edge, -BANK.sinkM), b(edge, -BANK.sinkM), b(foot, -BANK.dropM * 0.7), a(foot, -BANK.dropM * 0.7)], WHITE, up);
        }
        solids.quad([a(top, height), b(top, height), b(top, -SKIRT_M), a(top, -SKIRT_M)], rim, out);
        solids.quad([a(edge, height), b(edge, height), b(edge), a(edge)], rim, out.clone().negate());
        solids.quad([a(edge, height), b(edge, height), b(top, height), a(top, height)], rim, up);
      }
    }
    return edges.map((edge) => edge(-half));
  };

  // Walled between the lap's own barrier and the lane's, and across the island's end, which stands over the ground there.
  if (pit.entry) {
    const start = frame(from);
    const [mouthFrom, mouthTo] = pit.entry.mouth;
    /** Off the nearest of the lap's own cross-sections by the mouth. */
    const onLap = (point: THREE.Vector3) => {
      let [nearest, off] = [Infinity, 0];
      for (let m = mouthFrom - ENTRY_OPEN_M; m <= mouthTo + ENTRY_OPEN_M; m++) {
        const { p, side, road: edge } = frame(m);
        const away = Math.hypot(point.x - p.x, point.z - p.z);
        if (away < nearest) [nearest, off] = [away, (point.x - p.x) * side.x + (point.z - p.z) * side.z - edge];
      }
      return off < 0 && nearest < ENTRY_OPEN_M;
    };
    const left = road(
      pit.entry, WHITE, paving, [-1, 1], (m) => !pit.entry?.open && m >= ENTRY_OPEN_M,
      (middle) => middle.clone().sub(start.p).dot(start.along) >= 0,
      onLap, pit.entry.open ? "slant" : Math.max(ENTRY_OPEN_M, mouthTo - mouthFrom),
    );
    const across = left[left.length - 1].clone().sub(start.p).dot(start.side);
    if (!pit.entry.open) box(from, WALL_THICKNESS_M, start.road + WALL_CLEARANCE_M, across, -SKIRT_M, WALL_HEIGHT_M, WALL);
  }
  if (pit.exit) {
    const left = road(pit.exit, pit.exit.open ? WHITE : YELLOW, ASPHALT, pit.exit.open ? [] : [1], () => true);
    // What lies between the corner's kerb and that road is paved too, bare concrete first.
    const { points, island } = pit.exit;
    const [first, last] = [points[0][0], points[points.length - 1][0]];
    const slices = left.map((far, i) => {
      const m = first + ((last - first) * i) / (left.length - 1);
      const along = island ? THREE.MathUtils.clamp((m - island.fromM) / (island.toM - island.fromM), 0, 1) : 0;
      // Under the kerb that lies along it.
      const near = at(m, frame(m).road, -JOIN_RAISE_M - PAINT_RAISE_M / 2);
      const middle = near.clone().lerp(far, (island?.reach ?? 0) * Math.sqrt(Math.sin(Math.PI * along)));
      return { near, middle, far };
    });
    for (let i = 0; !pit.exit.open && i + 1 < slices.length; i++) {
      const [a, b] = [slices[i], slices[i + 1]];
      beside.quad([a.near, b.near, b.middle, a.middle], BARE_CONCRETE, up);
      beside.quad([a.middle, b.middle, b.far, a.far], ASPHALT, up);
    }
  }

  // Two rows of squares between two plain ones, as the line is painted.
  const { finish } = pit;
  const cells = finish ? Math.round((finish.toM - finish.fromM) / FINISH.cellM) : 0;
  for (let row = 0; finish && row < FINISH.rows; row++) {
    const m0 = finish.atM + (row - FINISH.rows / 2) * FINISH.rowM;
    for (let cell = 0; cell < cells; cell++) {
      const dark = row > 0 && row < FINISH.rows - 1 && (row + cell) % 2 === 0;
      const [o0, o1] = [cell, cell + 1].map((k) => finish.fromM + ((finish.toM - finish.fromM) * k) / cells);
      strip(m0, m0 + FINISH.rowM, [o0, o1], [o0, o1], dark ? BLACK : WHITE, MARK_RAISE_M);
    }
  }

  const boards = { positions: [] as number[], uvs: [] as number[], indices: [] as number[] };
  /** A team's row of the picture on a face seen from the road, or from the lane behind it. */
  const board = (
    team: number, m0: number, m1: number, offset: (atM: number) => number,
    bottom: number, top: number, fromRoad: boolean, pieces = 1,
  ) => {
    const [left, right] = fromRoad === hand > 0 ? [m1, m0] : [m0, m1];
    const base = boards.positions.length / 3;
    for (let i = 0; i <= pieces; i++) {
      const m = left + ((right - left) * i) / pieces;
      for (const [y, v] of [[bottom, 1], [top, 0]]) {
        const point = at(m, offset(m), y);
        boards.positions.push(point.x, point.y, point.z);
        boards.uvs.push(i / pieces, 1 - (team + v) / teams.length);
      }
      const k = base + i * 2;
      if (i < pieces) boards.indices.push(k, k + 2, k + 3, k, k + 3, k + 1);
    }
  };

  const back = faceAt(garagesFrom) + outward * GARAGE.clearM;
  const front = back + outward * GARAGE.depthM;
  /** A box that keeps to the building's face, wherever that is by now. */
  const facade = (atM: number, lengthM: number, one: number, other: number, bottom: number, top: number, color: THREE.Color) => {
    const [s0, s1] = [shift(atM - lengthM / 2), shift(atM + lengthM / 2)];
    box(atM, lengthM, [one + s0, one + s1], [other + s0, other + s1], bottom, top, color);
  };
  const mark = (m0: number, m1: number, o0: number, o1: number, color: THREE.Color) =>
    strip(m0, m1, [o0, o1], [o0, o1], color, MARK_RAISE_M);

  if (pit.building) {
    const { backM, heightM, spans } = pit.building;
    const wallAt = (m: number) => {
      const edges = edgesAt(pit, m, frame(m).road);
      if (!edges) return front;
      return garages.facesAway
        ? Math.min(front, edges.inner - BUILDING.offLaneM)
        : Math.max(front, edges.outer + BUILDING.offLaneM);
    };
    for (const [m0, m1] of spans) {
      const count = Math.ceil((m1 - m0) / BUILDING.stepM);
      const step = (m1 - m0) / count;
      for (let i = 0; i < count; i++) {
        const atM = m0 + (i + 0.5) * step;
        // Level with the garages where no team has any, and off the lane where that narrows.
        const face = garages.rows.some((row) => atM > row.fromM && atM < row.toM)
          ? faceAt(atM)
          : ([m0 + i * step, m0 + (i + 1) * step].map(wallAt) as [number, number]);
        // Glass between courses of wall, not over it: laid on, it flickered from afar.
        let foot = -SKIRT_M;
        for (const [bottom, top] of BUILDING.glassM) {
          box(atM, step, backM, face, foot, bottom, WALL);
          box(atM, step, backM, face, bottom, top, SCREEN);
          foot = top;
        }
        box(atM, step, backM, face, foot, heightM, WALL);
      }
    }
  }

  const baysPerTeam = garages.baysPerTeam ?? GARAGE.baysPerTeam;
  const places = garagePlaces(pit);
  teams.forEach((team, index) => {
    const { from, teamM, first } = places[index];
    const bayM = teamM / baysPerTeam;
    const body = new THREE.Color(team.body);
    const accent = new THREE.Color(team.accent);
    const mid = from + teamM / 2;

    for (let bay = 0; bay < baysPerTeam; bay++) {
      const atM = from + (bay + 0.5) * bayM;
      const [m0, m1] = [atM - bayM / 2, atM + bayM / 2];
      const facing = frame(atM).side.clone().multiplyScalar(outward);
      const lampAt = GARAGE.openM - GARAGE.lampM;
      const panel = (bottom: number, top: number, color: THREE.Color) =>
        solids.quad([at(m0, back + shift(m0), bottom), at(m1, back + shift(m1), bottom), at(m1, back + shift(m1), top), at(m0, back + shift(m0), top)], color, facing);
      panel(0, 1.2, body);
      panel(1.2, 1.35, accent);
      panel(1.35, lampAt, GARAGE_BACK);
      panel(lampAt, GARAGE.openM, GARAGE_LAMP);
      facade(atM, bayM, front, back, GARAGE.openM, GARAGE.topM, BLACK);
      // Half as wide next to another team's.
      const pierM = bay ? GARAGE.pierM : GARAGE.pierM / 2;
      facade(bay ? m0 : m0 + pierM / 2, pierM, front, back, 0, GARAGE.openM, body);
      // Sets of tyres waiting against a pier.
      facade(m0 + GARAGE.pierM / 2 + TYRES.widthM / 2, TYRES.widthM, back + outward * TYRES.depthM, back + outward * 0.05, 0.1, TYRES.heightM, BLACK);
    }
    facade(from + teamM - GARAGE.pierM / 4, GARAGE.pierM / 2, front, back, 0, GARAGE.openM, body);
    facade(mid, teamM - 0.4, front + outward * 0.06, front, GARAGE.topM - 0.16, GARAGE.topM, body);
    board(
      index, mid - BOARD.lengthM / 2, mid + BOARD.lengthM / 2, (m) => front + shift(m) + outward * 0.08,
      GARAGE.openM + 0.1, GARAGE.openM + 0.1 + BOARD.heightM, !garages.facesAway,
    );

    // One box on the ground, and where its wheels go.
    const lane = edgesAt(pit, mid, frame(mid).road)!;
    const line = fastLineAt(lane);
    const near = boxEdge(pit, line);
    const edge = pit.boxes ? pit.boxes.farM : line;
    const [b0, b1] = [mid - BOX.lengthM / 2, mid + BOX.lengthM / 2];
    for (const m of [b0, b1]) mark(m - 0.1, m + 0.1, near, near + BOX.widthM, body);
    for (const o of [near, near + BOX.widthM - 0.2]) mark(b0, b1, o, o + 0.2, body);
    for (const m of [mid - 1.8, mid + 1.8]) {
      for (const o of [near + 0.3, near + BOX.widthM - 0.8]) mark(m - 0.12, m + 0.12, o, o + 0.5, WHITE);
    }
    if (!first) mark(from - LINE_WIDTH_M / 2, from + LINE_WIDTH_M / 2, Math.min(edge, front + shift(from)), Math.max(edge, front + shift(from)), WHITE);
    for (const m of [mid - 2.6, mid + 2.6]) {
      facade(m, BOOM.halfM * 2, front + outward * BOOM.reachM, front, BOOM.heightM, BOOM.heightM + BOOM.halfM * 2, body);
      facade(m, BOOM.halfM * 5, front + outward * BOOM.reachM, front + outward * (BOOM.reachM - 0.5), BOOM.heightM - 0.25, BOOM.heightM, accent);
    }

    // With the building in between, the teams sit in it, a floor over their garages.
    if (garages.facesAway) {
      buildStand(tools, { midM: mid, frontM: front - 0.15, inward: -1, floorM: FLOOR.roomM }, body, accent);
      buildUpperFloors(
        {
          ...tools,
          board: (offset, m0, m1, bottom, top, pieces) => board(index, m0, m1, offset, bottom, top, false, pieces),
        },
        { fromM: from, toM: from + teamM, back, front },
      );
      return;
    }
    const wall = frame(mid).road + clearanceM + WALL_THICKNESS_M;
    const [desk, rear] = [wall + 0.15, wall + 0.15 + STAND.depthM];
    const roofTop = ROOF.atM + ROOF.slabM;
    box(mid, STAND.lengthM, desk, rear, ISLAND_HEIGHT_M, STAND.floorM, BLACK);
    buildStand(tools, { midM: mid, frontM: desk, inward: 1, floorM: STAND.floorM }, body, accent);
    box(mid, STAND.lengthM + 0.3, desk - 0.2, rear, ROOF.atM, roofTop, body);
    box(mid, STAND.lengthM + 0.34, desk - 0.22, rear + 0.02, ROOF.atM - 0.08, ROOF.atM, accent);
    for (const end of [-1, 1]) {
      box(mid + end * (STAND.lengthM / 2 - 0.1), 0.14, rear - 0.2, rear - 0.06, STAND.floorM, ROOF.atM, BLACK);
      box(mid + end * (STAND.lengthM / 2 - 0.05), 0.1, desk, desk + 0.7, STAND.deskM, ROOF.atM, body);
    }
    const [nameFrom, nameTo] = [mid - STAND.lengthM * 0.41, mid + STAND.lengthM * 0.41];
    board(index, nameFrom, nameTo, () => desk - 0.24, ROOF.atM, roofTop, true);
    board(index, nameFrom, nameTo, () => rear + 0.04, ROOF.atM, roofTop, false);
  });

  const boardGeometry = new THREE.BufferGeometry();
  boardGeometry.setAttribute("position", new THREE.Float32BufferAttribute(boards.positions, 3));
  boardGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(boards.uvs, 2));
  boardGeometry.setIndex(boards.indices);
  boardGeometry.computeVertexNormals();
  const laneVertices = surface.count;
  surface.append(beside);
  return { laneVertices, surface: surface.build(), solids: solids.build(), banks: pit.outerRail ? null : banks.build("above"), boards: boardGeometry };
}

/** The picture the boards read: a team's name on its colour, one row each. */
export function paintTeamBoards(teams: PitTeam[]): THREE.CanvasTexture {
  const [width, row] = [1024, 64];
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = row * teams.length;
  const pen = canvas.getContext("2d")!;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.font = `800 ${row * 0.72}px Inter, "Helvetica Neue", Arial, sans-serif`;
  teams.forEach(({ name, body }, index) => {
    pen.fillStyle = body;
    pen.fillRect(0, index * row, width, row);
    const { r, g, b } = new THREE.Color(body);
    // Linear light: past this a white name washes out.
    pen.fillStyle = 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45 ? "#17181b" : "#ffffff";
    pen.fillText(name.toUpperCase(), width / 2, (index + 0.54) * row, width * 0.94);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
