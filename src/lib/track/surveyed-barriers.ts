import * as THREE from "three";
import {
  BARRIER_THICKNESS_M,
  FENCE_HEIGHT_M,
  buffers,
  quad,
  toGeometry,
  type BarrierGeometry,
  type Buffers,
} from "@/lib/track/track-barriers";
import { TRACK_SURFACE_RAISE } from "@/lib/scene-config";
import type { HeightGrid } from "@/lib/track/height-grid";
import { FENCE_TILE_M, TYRE_M, TYRE_TILE } from "@/lib/track/surface-textures";

export type BarrierKind = "concrete" | "guardrail" | "tyres" | "fence";

/** One run of barrier where it really stands, in scene metres. */
export interface SurveyedBarrier {
  kind: BarrierKind;
  /** A catch fence on top. */
  fence?: boolean;
  /** How many tyres deep a tyre wall is. */
  rows?: number;
  /** Its paint, where it is not bare. */
  color?: string;
  /** Every other segment of a painted wall is this. */
  second?: string;
  /** x, the height it stands at, z; the road is on the right as the points run. */
  points: [number, number, number][];
}

/** Cut where they would stand on what `floor` covers. */
export function partBarriers(barriers: SurveyedBarrier[], floor: HeightGrid): SurveyedBarrier[] {
  return barriers.flatMap((barrier) => {
    const runs: SurveyedBarrier["points"][] = [[]];
    let isCut = false;
    barrier.points.forEach((to, i) => {
      const from = barrier.points[Math.max(0, i - 1)];
      const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[2] - from[2])));
      for (let k = i ? 1 : steps; k <= steps; k++) {
        const at = from.map((v, axis) => v + ((to[axis] - v) * k) / steps) as [number, number, number];
        if (floor.at(at[0], at[2]) === undefined) runs[runs.length - 1].push(at);
        else {
          isCut = true;
          if (runs[runs.length - 1].length) runs.push([]);
        }
      }
    });
    return isCut ? runs.filter((points) => points.length > 1).map((points) => ({ ...barrier, points })) : [barrier];
  });
}

const CONCRETE = new THREE.Color("#c9ccd0");
const CONCRETE_M = 1.1;
const TYRE_WALL_M = 1;
/** Sunk past the lift the bake gives a wall beside the road, down to the ground there. */
const FOOT_M = TRACK_SURFACE_RAISE + 0.4;

/** A triple guardrail: three W-beams one above another, on posts behind them. */
const BEAM_FEET_M = [0.04, 0.37, 0.7];
/** The W from its bottom edge up: height, and how far it stands out toward the road. */
const BEAM: [number, number][] = [[0, 0], [0.08, 0.08], [0.155, 0.015], [0.23, 0.08], [0.31, 0]];
const STEEL = new THREE.Color("#c3c8cd");
const RAIL_POST = { color: new THREE.Color("#8b9197"), heightM: 1, halfWidthM: 0.05, nearM: 0.01, farM: 0.14 };
/** What fills the drop where a rail is level with the raised road. */
const PLINTH = new THREE.Color("#a39e95");
const POST_SPACING_M = 4;
const FENCE_POST_M = 0.1;

const UP = new THREE.Vector3(0, 1, 0);

type Corners = Parameters<typeof quad>[1];
type Uv = [number, number, number, number];

/** A barrier's line with its own frame: `at` counts out toward the road and up. */
class Run {
  readonly path: THREE.Vector3[];
  private readonly across: THREE.Vector3[];
  readonly segments: { i: number; fromM: number; toM: number }[] = [];

  constructor(points: SurveyedBarrier["points"]) {
    this.path = points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const last = this.path.length - 1;
    // Each point's own normal, so neighbouring pieces share an edge.
    this.across = this.path.map((_, i) =>
      new THREE.Vector3()
        .subVectors(this.path[Math.min(i + 1, last)], this.path[Math.max(i - 1, 0)])
        .setY(0)
        .normalize()
        .cross(UP),
    );
    let fromM = 0;
    for (let i = 0; i < last; i++) {
      const toM = fromM + this.path[i].distanceTo(this.path[i + 1]);
      this.segments.push({ i, fromM, toM });
      fromM = toM;
    }
  }

  at(i: number, out: number, up: number) {
    return this.path[i].clone().addScaledVector(this.across[i], out).addScaledVector(UP, up);
  }

  /** A face along segment `i`, from one (out, up) to another; it looks to the right of that step up. */
  strip(b: Buffers, i: number, from: [number, number], to: [number, number], color?: THREE.Color, uv?: Uv) {
    const [out, up] = [to[0] - from[0], to[1] - from[1]];
    const normal = (k: number) => this.across[k].clone().multiplyScalar(up).addScaledVector(UP, -out).normalize();
    const j = i + 1;
    const corners: Corners = [this.at(i, ...from), this.at(j, ...from), this.at(i, ...to), this.at(j, ...to)];
    quad(b, corners, [normal(i), normal(j)], color, uv);
  }

  /** A closed end, or a run reads as hollow. */
  cap(b: Buffers, end: "first" | "last", half: number, fromM: number, toM: number, color?: THREE.Color, uv?: Uv) {
    const [i, out] = end === "first" ? [0, -half] : [this.path.length - 1, half];
    const normal = UP.clone().cross(this.across[i]).multiplyScalar(Math.sign(out));
    quad(b, [this.at(i, out, fromM), this.at(i, -out, fromM), this.at(i, out, toM), this.at(i, -out, toM)], [normal, normal], color, uv);
  }

  /** Every `spacingM`, and at the far end: the place, and the way along and across there. */
  *posts(spacingM: number) {
    for (const { i, fromM, toM } of this.segments) {
      const along = new THREE.Vector3().subVectors(this.path[i + 1], this.path[i]).setY(0).normalize();
      const across = this.across[i];
      const lengthM = toM - fromM;
      for (let d = Math.ceil(fromM / spacingM) * spacingM; d < toM; d += spacingM) {
        yield { foot: this.path[i].clone().lerp(this.path[i + 1], (d - fromM) / lengthM), along, across };
      }
      if (i === this.segments.length - 1) yield { foot: this.path[i + 1], along, across };
    }
  }
}

/** A solid bar along the run: a concrete wall, or tyres under a painted cover. */
function addBlock(b: Buffers, run: Run, half: number, heightM: number, first: THREE.Color, second = first) {
  for (const { i } of run.segments) {
    const color = i % 2 ? second : first;
    run.strip(b, i, [half, -FOOT_M], [half, heightM], color);
    run.strip(b, i, [half, heightM], [-half, heightM], color);
    run.strip(b, i, [-half, heightM], [-half, -FOOT_M], color);
  }
  for (const end of ["first", "last"] as const) run.cap(b, end, half, -FOOT_M, heightM, first);
}

function addGuardrail(b: Buffers, run: Run, paint = STEEL) {
  for (const { i } of run.segments) {
    run.strip(b, i, [0, -FOOT_M], [0, BEAM_FEET_M[0]], PLINTH);
    for (const footM of BEAM_FEET_M) {
      for (let k = 1; k < BEAM.length; k++) {
        const [[y0, out0], [y1, out1]] = [BEAM[k - 1], BEAM[k]];
        run.strip(b, i, [out0, footM + y0], [out1, footM + y1], paint);
      }
    }
  }
  const { color, heightM, halfWidthM, nearM, farM } = RAIL_POST;
  for (const { foot, along, across } of run.posts(POST_SPACING_M)) {
    const corner = (a: number, out: number, up: number) =>
      foot.clone().addScaledVector(along, a).addScaledVector(across, -out).addScaledVector(UP, up);
    // Behind the beams nobody sees its front.
    for (const [a0, o0, a1, o1] of [
      [halfWidthM, nearM, halfWidthM, farM],
      [halfWidthM, farM, -halfWidthM, farM],
      [-halfWidthM, farM, -halfWidthM, nearM],
    ]) {
      const corners: Corners = [corner(a0, o0, -FOOT_M), corner(a1, o1, -FOOT_M), corner(a0, o0, heightM), corner(a1, o1, heightM)];
      const normal = corners[1].clone().sub(corners[0]).cross(UP).normalize();
      quad(b, corners, [normal, normal], color);
    }
  }
}

function addTyres(b: Buffers, run: Run, half: number, rows: number) {
  const { belt, stack, top } = TYRE_TILE;
  for (const { i, fromM, toM } of run.segments) {
    const [u0, u1] = [fromM / TYRE_M, toM / TYRE_M];
    // The belt faces the road; the rail behind sees the bare stack.
    run.strip(b, i, [half, -FOOT_M], [half, 0], undefined, [u0, u1, belt[0], belt[0]]);
    run.strip(b, i, [half, 0], [half, TYRE_WALL_M], undefined, [u0, u1, ...belt]);
    run.strip(b, i, [-half, TYRE_WALL_M], [-half, 0], undefined, [u0, u1, stack[1], stack[0]]);
    run.strip(b, i, [-half, 0], [-half, -FOOT_M], undefined, [u0, u1, stack[0], stack[0]]);
    for (let row = 0; row < rows; row++) {
      const near = half - row * TYRE_M;
      run.strip(b, i, [near, TYRE_WALL_M], [near - TYRE_M, TYRE_WALL_M], undefined, [u0, u1, ...top]);
    }
  }
  for (const end of ["first", "last"] as const) {
    run.cap(b, end, half, -FOOT_M, 0, undefined, [0, rows, stack[0], stack[0]]);
    run.cap(b, end, half, 0, TYRE_WALL_M, undefined, [0, rows, ...stack]);
  }
}

function addFence(frame: Buffers, wire: Buffers, run: Run, fromUpM: number) {
  const topM = fromUpM + FENCE_HEIGHT_M;
  for (const { i, fromM, toM } of run.segments) {
    const [u0, u1] = [fromM / FENCE_TILE_M, toM / FENCE_TILE_M];
    run.strip(wire, i, [0, fromUpM], [0, topM], undefined, [u0, u1, 0, FENCE_HEIGHT_M / FENCE_TILE_M]);
    run.strip(frame, i, [0, topM - FENCE_POST_M], [0, topM]);
  }
  for (const { foot, along, across } of run.posts(POST_SPACING_M)) {
    // Two crossed blades: seen from anywhere, a quarter of a box post's triangles.
    for (const way of [along, across]) {
      const corner = (side: number, up: number) =>
        foot.clone().addScaledVector(way, (side * FENCE_POST_M) / 2).addScaledVector(UP, up);
      const normal = way.clone().cross(UP);
      quad(frame, [corner(-1, fromUpM), corner(1, fromUpM), corner(-1, topM), corner(1, topM)], [normal, normal]);
    }
  }
}

/** The survey as a few meshes, whatever the number of runs. */
export function buildSurveyedBarriers(barriers: SurveyedBarrier[]): BarrierGeometry {
  const wall = buffers();
  const frame = buffers();
  const wire = buffers();
  const tyres = buffers();
  for (const { kind, fence, rows = 1, color, second, points } of barriers) {
    const paint = color ? new THREE.Color(color) : undefined;
    const tyreHalf = (rows * TYRE_M) / 2;
    const run = new Run(points);
    if (kind === "concrete") addBlock(wall, run, BARRIER_THICKNESS_M / 2, CONCRETE_M, paint ?? CONCRETE);
    if (kind === "guardrail") addGuardrail(wall, run, paint);
    // Painted tyres are painted all over: from above they show the same band of colour.
    if (kind === "tyres" && paint) addBlock(wall, run, tyreHalf, TYRE_WALL_M, paint, second ? new THREE.Color(second) : undefined);
    if (kind === "tyres" && !paint) addTyres(tyres, run, tyreHalf, rows);
    if (fence || kind === "fence") addFence(frame, wire, run, kind === "fence" ? 0 : CONCRETE_M);
  }
  return { wall: toGeometry(wall), frame: toGeometry(frame), wire: toGeometry(wire), tyres: toGeometry(tyres) };
}
