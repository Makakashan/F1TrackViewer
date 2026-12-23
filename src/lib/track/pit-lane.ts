import * as THREE from "three";
import { halfWidthAt, type HalfWidth } from "@/lib/track/track-geometry";

/**
 * The pit lane beside the lap, in the lap's own coordinates: metres along it from s = 0,
 * negative before it, and metres off the centreline, positive on the +side.
 */
export interface PitLane {
  /** Both edges, with their corners rounded. `null` is the road's own edge: the lane is part of it. */
  lane: { atM: number; inner: number | null; outer: number | null }[];
  /** The face of the pit building, and the stretch of it that has garages. */
  garages: { fromM: number; toM: number; offsetM: number };
  /** Paint that is not an edge of the lane. */
  lines: { points: [number, number][]; dashM?: number }[];
}

/** Along the lap, how far apart the lane is sampled. */
const STEP_M = 4;
const LINE_WIDTH_M = 0.2;
/** Clear of the asphalt it is painted on. */
const PAINT_RAISE_M = 0.02;
/** An edge is averaged over this far either way, or the lane swings out in corners. */
const ROUND_M = 12;
/** The lane climbs away from the wall: the ground beside a straight does too, and would come through. */
const CROSSFALL = 0.02;
/** The fast lane may be this wide at most (FIA F1 Sporting Regulations, pit lane article). */
const FAST_LANE_M = 3.5;
const SKIRT_M = 1.4;

/** Between the road's edge and the pit wall. */
const WALL_CLEARANCE_M = 0.8;
const WALL_THICKNESS_M = 0.4;
const WALL_HEIGHT_M = 1.1;
/** Narrower than this, the island is a painted nose with no wall on it. */
const WALL_MIN_ISLAND_M = 1.6;
const ISLAND_HEIGHT_M = 0.15;

const STAND_COUNT = 11;
const STAND = { lengthM: 7, depthM: 1.8, deskM: 1.1, roofM: 2.6, slabM: 0.15 };

/** Bays in front of the building's face: what is baked there is a blank wall. */
const GARAGE = { pitchM: 7.6, pierM: 1, depthM: 1.8, openM: 3.3, topM: 4.5, lampM: 0.25 };

const ASPHALT = new THREE.Color("#605e58");
/** Where the cars are worked on: concrete, not asphalt. */
const WORKING_LANE = new THREE.Color("#7d7a72");
const WHITE = new THREE.Color("#f2f4f7");
const ISLAND = new THREE.Color("#b9aa9a");
const WALL = new THREE.Color("#d9dadc");
const STAND_BODY = new THREE.Color("#6a7079");
const STAND_ROOF = new THREE.Color("#c9ccd1");
const GARAGE_BACK = new THREE.Color("#f4f6f8");
const GARAGE_LAMP = new THREE.Color("#ffffff");

export interface PitLaneGeometry {
  /** The lane and its paint, drawn as the road is. */
  surface: THREE.BufferGeometry;
  /** What stands beside it: the island, the wall, the teams' stands and the garages. */
  solids: THREE.BufferGeometry;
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

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    return geometry;
  }
}

/** Whether `s` is alongside the lane, where the road's +side has no barrier. */
export function besidePitLane(pit: PitLane, s: number, lapLengthM: number): boolean {
  const from = pit.lane[0].atM;
  const to = pit.lane[pit.lane.length - 1].atM;
  const past = (((s * lapLengthM - from) % lapLengthM) + lapLengthM) % lapLengthM;
  return past <= to - from;
}

/** Whether a car may cross the road's own edge into the lane, or out of it. */
export function opensToPitLane(pit: PitLane, s: number, lapLengthM: number): boolean {
  const edges = edgesAt(pit, wrapAt(s * lapLengthM, lapLengthM), 0);
  return !!edges && edges.joined;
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
  const reach = Math.min(ROUND_M, atM - first, last - atM);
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

export function buildPitLaneGeometry(
  pit: PitLane,
  curve: THREE.CatmullRomCurve3,
  halfWidth: HalfWidth,
  /** Height of the driving surface above the curve. */
  raise: number,
): PitLaneGeometry {
  const lapLengthM = curve.getLength();
  const surface = new Surface();
  const solids = new Surface();
  const up = new THREE.Vector3(0, 1, 0);

  const frames = new Map<number, { p: THREE.Vector3; side: THREE.Vector3; along: THREE.Vector3; road: number }>();
  const frame = (atM: number) => {
    let found = frames.get(atM);
    if (!found) {
      const s = (((atM / lapLengthM) % 1) + 1) % 1;
      const along = curve.getTangentAt(s).setY(0).normalize();
      found = {
        p: curve.getPointAt(s),
        along,
        side: new THREE.Vector3().crossVectors(along, up),
        road: halfWidthAt(halfWidth, s),
      };
      frames.set(atM, found);
    }
    return found;
  };
  /** A point on the lane, or `lift` over it. */
  const at = (atM: number, offset: number, lift = 0) => {
    const { p, side, road } = frame(atM);
    const y = p.y + raise + Math.max(0, offset - road) * CROSSFALL + lift;
    return new THREE.Vector3(p.x + side.x * offset, y, p.z + side.z * offset);
  };

  const from = pit.lane[0].atM;
  const to = pit.lane[pit.lane.length - 1].atM;
  const { garages } = pit;
  // Every bend in the data is a sample, or the lane cuts its own corners.
  const stops = new Set(pit.lane.map((point) => point.atM));
  for (let m = Math.ceil(from / STEP_M) * STEP_M; m < to; m += STEP_M) stops.add(m);
  const marks = [...stops].sort((a, b) => a - b);

  /** A strip between two offsets at each end. */
  const strip = (m0: number, m1: number, o0: [number, number], o1: [number, number], color: THREE.Color, lift = 0) => {
    if (o0[1] - o0[0] < 0.01 && o1[1] - o1[0] < 0.01) return;
    surface.quad([at(m0, o0[0], lift), at(m1, o1[0], lift), at(m1, o1[1], lift), at(m0, o0[1], lift)], color, up);
  };

  for (let i = 0; i + 1 < marks.length; i++) {
    const m0 = marks[i];
    const m1 = marks[i + 1];
    const e0 = edgesAt(pit, m0, frame(m0).road)!;
    const e1 = edgesAt(pit, m1, frame(m1).road)!;
    const byGarages = m0 >= garages.fromM - STEP_M && m1 <= garages.toM + STEP_M;
    const joined = e0.joined && e1.joined;

    const fast0 = Math.min(e0.outer, e0.inner + FAST_LANE_M);
    const fast1 = Math.min(e1.outer, e1.inner + FAST_LANE_M);
    if (byGarages) {
      strip(m0, m1, [e0.inner, fast0], [e1.inner, fast1], ASPHALT);
      strip(m0, m1, [fast0, e0.outer], [fast1, e1.outer], WORKING_LANE);
      strip(m0, m1, [fast0, fast0 + LINE_WIDTH_M], [fast1, fast1 + LINE_WIDTH_M], WHITE, PAINT_RAISE_M);
    } else {
      strip(m0, m1, [e0.inner, e0.outer], [e1.inner, e1.outer], ASPHALT);
      strip(m0, m1, [e0.outer - LINE_WIDTH_M, e0.outer], [e1.outer - LINE_WIDTH_M, e1.outer], WHITE, PAINT_RAISE_M);
    }
    // Closes the slab in the ground.
    solids.quad(
      [at(m0, e0.outer), at(m1, e1.outer), at(m1, e1.outer, -SKIRT_M), at(m0, e0.outer, -SKIRT_M)],
      ASPHALT,
      frame(m0).side,
    );
    if (joined) continue;

    strip(m0, m1, [e0.inner, e0.inner + LINE_WIDTH_M], [e1.inner, e1.inner + LINE_WIDTH_M], WHITE, PAINT_RAISE_M);

    // The island between the road and the lane, and the pit wall along its road side.
    const near0 = Math.min(e0.inner, frame(m0).road + WALL_CLEARANCE_M);
    const near1 = Math.min(e1.inner, frame(m1).road + WALL_CLEARANCE_M);
    const ledge = (a0: number, a1: number, b0: number, b1: number, height: number, color: THREE.Color) => {
      const back = frame(m0).side;
      const front = back.clone().negate();
      solids.quad([at(m0, a0, height), at(m1, a1, height), at(m1, b1, height), at(m0, b0, height)], color, up);
      solids.quad([at(m0, a0, height), at(m1, a1, height), at(m1, a1, -0.2), at(m0, a0, -0.2)], color, front);
      solids.quad([at(m0, b0, height), at(m1, b1, height), at(m1, b1, -0.2), at(m0, b0, -0.2)], color, back);
    };
    // Set back a touch, or its face and the wall's share a plane and flicker.
    ledge(Math.min(near0 + 0.05, e0.inner), Math.min(near1 + 0.05, e1.inner), e0.inner, e1.inner, ISLAND_HEIGHT_M, ISLAND);
    if (Math.min(e0.inner - near0, e1.inner - near1) > WALL_MIN_ISLAND_M) {
      ledge(near0, near1, near0 + WALL_THICKNESS_M, near1 + WALL_THICKNESS_M, WALL_HEIGHT_M, WALL);
    }
  }

  for (const line of pit.lines) {
    for (let i = 0; i + 1 < line.points.length; i++) {
      const [m0, o0] = line.points[i];
      const [m1, o1] = line.points[i + 1];
      const half = LINE_WIDTH_M / 2;
      if (m0 === m1) {
        const corners = [at(m0 - half, o0), at(m0 + half, o0), at(m0 + half, o1), at(m0 - half, o1)];
        for (const corner of corners) corner.y += PAINT_RAISE_M;
        surface.quad(corners, WHITE, up);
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
          WHITE, PAINT_RAISE_M * 1.5,
        );
      }
    }
  }

  const box = (atM: number, lengthM: number, near: number, far: number, bottom: number, top: number, color: THREE.Color) => {
    const [m0, m1] = [atM - lengthM / 2, atM + lengthM / 2];
    const { along, side } = frame(atM);
    const c = (m: number, o: number, lift: number) => at(m, o, lift);
    solids.quad([c(m0, near, top), c(m1, near, top), c(m1, far, top), c(m0, far, top)], color, up);
    solids.quad([c(m0, near, bottom), c(m1, near, bottom), c(m1, near, top), c(m0, near, top)], color, side.clone().negate());
    solids.quad([c(m0, far, bottom), c(m1, far, bottom), c(m1, far, top), c(m0, far, top)], color, side);
    solids.quad([c(m0, near, bottom), c(m0, far, bottom), c(m0, far, top), c(m0, near, top)], color, along.clone().negate());
    solids.quad([c(m1, near, bottom), c(m1, far, bottom), c(m1, far, top), c(m1, near, top)], color, along);
  };

  // One stand per team on the island, across from the garages.
  const spanM = garages.toM - garages.fromM;
  for (let team = 0; team < STAND_COUNT; team++) {
    const atM = garages.fromM + ((team + 0.5) / STAND_COUNT) * spanM;
    const far = edgesAt(pit, atM, frame(atM).road)!.inner - 0.6;
    const near = far - STAND.depthM;
    box(atM, STAND.lengthM, near, far, ISLAND_HEIGHT_M, STAND.deskM, STAND_BODY);
    box(atM, STAND.lengthM, near - 0.3, far + 0.3, STAND.roofM, STAND.roofM + STAND.slabM, STAND_ROOF);
    for (const end of [-1, 1]) {
      box(atM + end * (STAND.lengthM / 2 - 0.1), 0.15, near, near + 0.15, STAND.deskM, STAND.roofM, STAND_BODY);
    }
  }

  const bays = Math.floor(spanM / GARAGE.pitchM);
  const pitchM = spanM / bays;
  const back = garages.offsetM;
  const front = back - GARAGE.depthM;
  for (let bay = 0; bay < bays; bay++) {
    const atM = garages.fromM + (bay + 0.5) * pitchM;
    const [m0, m1] = [atM - pitchM / 2, atM + pitchM / 2];
    const facing = frame(atM).side.clone().negate();
    const lampAt = GARAGE.openM - GARAGE.lampM;
    const panel = (bottom: number, top: number, color: THREE.Color) =>
      solids.quad([at(m0, back, bottom), at(m1, back, bottom), at(m1, back, top), at(m0, back, top)], color, facing);
    panel(0, lampAt, GARAGE_BACK);
    panel(lampAt, GARAGE.openM, GARAGE_LAMP);
    box(atM, pitchM, front, back, GARAGE.openM, GARAGE.topM, WALL);
    box(m0, GARAGE.pierM, front, back, 0, GARAGE.openM, WALL);
  }
  box(garages.toM, GARAGE.pierM, front, back, 0, GARAGE.openM, WALL);

  return { surface: surface.build(), solids: solids.build() };
}
