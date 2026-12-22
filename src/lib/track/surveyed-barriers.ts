import * as THREE from "three";
import {
  BARRIER_THICKNESS_M,
  buffers,
  quad,
  toGeometry,
  type BarrierGeometry,
  type Buffers,
} from "@/lib/track/track-barriers";
import { TRACK_SURFACE_RAISE } from "@/lib/scene-config";

export type BarrierKind = "concrete";

/** One run of barrier where it really stands, in scene metres. */
export interface SurveyedBarrier {
  kind: BarrierKind;
  /** x, the height it stands at, z; the road is on the right as the points run. */
  points: [number, number, number][];
}

const CONCRETE = new THREE.Color("#c9ccd0");
const CONCRETE_M = 1.1;
/** Sunk past the lift the bake gives a wall beside the road, down to the ground there. */
const FOOT_M = TRACK_SURFACE_RAISE + 0.4;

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
}

function addConcrete(b: Buffers, run: Run) {
  const half = BARRIER_THICKNESS_M / 2;
  for (const { i } of run.segments) {
    run.strip(b, i, [half, -FOOT_M], [half, CONCRETE_M], CONCRETE);
    run.strip(b, i, [half, CONCRETE_M], [-half, CONCRETE_M], CONCRETE);
    run.strip(b, i, [-half, CONCRETE_M], [-half, -FOOT_M], CONCRETE);
  }
  for (const end of ["first", "last"] as const) run.cap(b, end, half, -FOOT_M, CONCRETE_M, CONCRETE);
}

/** The survey as a few meshes, whatever the number of runs. */
export function buildSurveyedBarriers(barriers: SurveyedBarrier[]): BarrierGeometry {
  const wall = buffers();
  const frame = buffers();
  const wire = buffers();
  for (const { kind, points } of barriers) {
    const run = new Run(points);
    if (kind === "concrete") addConcrete(wall, run);
  }
  return { wall: toGeometry(wall), frame: toGeometry(frame), wire: toGeometry(wire) };
}
