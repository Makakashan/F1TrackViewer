import * as THREE from "three";
import { halfWidthAt, type HalfWidth } from "@/lib/track/track-geometry";

/** The line the cars drive: lateral offsets from the centerline, one per sample. */
export interface RacingLine {
  /** Lateral offset in meters at sample i; positive is toward `across`. */
  offsets: number[];
  samples: number;
  totalLength: number;
}

/** Half the car's width, in meters, and what it keeps between itself and the white line. */
const CAR_HALF_WIDTH_M = 1;
const EDGE_MARGIN_M = 0.4;
/**
 * Over a stretch this long the pull back to the middle weighs as much as the bend it costs.
 * Without it the line hugs an edge down every straight; 40 m fits what cars drove in
 * qualifying at Sakhir in 2024 best (position data, openf1.org).
 */
const PULL_LENGTH_M = 40;
/** Coarse to fine, in samples: a long corner is settled in few steps, then its detail. */
const PASSES = [
  { stride: 32, sweeps: 240 },
  { stride: 16, sweeps: 240 },
  { stride: 8, sweeps: 240 },
  { stride: 4, sweeps: 240 },
  { stride: 2, sweeps: 240 },
  { stride: 1, sweeps: 60 },
];
/** Overshoot of one relaxation step; past 2 it never settles. */
const RELAXATION = 1.5;

/** The path that bends least within the road: in from the outside, over the apex, out again. */
export function buildRacingLine(
  curve: THREE.CatmullRomCurve3,
  samples: number,
  halfWidth: HalfWidth,
): RacingLine | null {
  const totalLength = curve.getLength();
  const n = samples;
  if (!(totalLength > 0) || n < PASSES[0].stride * 5) return null;

  const up = new THREE.Vector3(0, 1, 0);
  const centre: THREE.Vector3[] = [];
  const across: THREE.Vector3[] = [];
  const room: number[] = [];
  for (let i = 0; i < n; i++) {
    centre.push(curve.getPointAt(i / n));
    across.push(curve.getTangentAt(i / n).cross(up).setY(0).normalize());
    room.push(Math.max(0, halfWidthAt(halfWidth, i / n) - CAR_HALF_WIDTH_M - EDGE_MARGIN_M));
  }

  const offsets = new Array<number>(n).fill(0);
  for (const { stride, sweeps } of PASSES) {
    const m = Math.ceil(n / stride);
    const x = new Float64Array(m);
    const z = new Float64Array(m);
    const place = (k: number, offset: number) => {
      const i = k * stride;
      offsets[i] = offset;
      x[k] = centre[i].x + across[i].x * offset;
      z[k] = centre[i].z + across[i].z * offset;
    };
    for (let k = 0; k < m; k++) place(k, offsets[k * stride]);

    const step = (totalLength / n) * stride;
    const hold = 6 / (6 + (step / PULL_LENGTH_M) ** 4);
    /** Where the point would lie on the smoothest curve through its two neighbours each side. */
    const fair = (v: Float64Array, k: number) =>
      (4 * (v[(k + m - 1) % m] + v[(k + 1) % m]) - v[(k + m - 2) % m] - v[(k + 2) % m]) / 6;
    for (let sweep = 0; sweep < sweeps; sweep++) {
      for (let j = 0; j < m; j++) {
        // Both ways round in turn, or the line drifts the way it is swept.
        const k = sweep % 2 ? m - 1 - j : j;
        const i = k * stride;
        const wanted =
          ((fair(x, k) - centre[i].x) * across[i].x + (fair(z, k) - centre[i].z) * across[i].z) * hold;
        const next = offsets[i] + RELAXATION * (wanted - offsets[i]);
        place(k, THREE.MathUtils.clamp(next, -room[i], room[i]));
      }
    }

    for (let k = 0; k < m; k++) {
      const from = k * stride;
      const to = Math.min(n, from + stride);
      const [a, b] = [offsets[from], offsets[to % n]];
      for (let i = from + 1; i < to; i++) offsets[i] = a + ((b - a) * (i - from)) / (to - from);
    }
  }

  return { offsets, samples: n, totalLength };
}

/** Lateral offset at normalized arc position s, interpolated. */
export function racingLineOffsetAt(line: RacingLine, s: number): number {
  const { offsets, samples } = line;
  const x = wrap01(s) * samples;
  const i = Math.floor(x);
  const t = x - i;
  const a = offsets[i % samples];
  const b = offsets[(i + 1) % samples];
  return a + (b - a) * t;
}

function wrap01(s: number): number {
  const r = s % 1;
  return r < 0 ? r + 1 : r;
}
