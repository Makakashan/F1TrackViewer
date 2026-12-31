import * as THREE from "three";
import { sampleCurvature } from "@/lib/track/track-curvature";

/** How fast a car can be at every point of a circuit. */
export interface SpeedProfile {
  /** Speed limit in m/s at sample i, which sits at s = i / samples. */
  speeds: number[];
  samples: number;
  /** Arc length between samples, in meters. */
  ds: number;
  totalLength: number;
  /** Corner radius in meters at each sample, capped at STRAIGHT_RADIUS_M. */
  radii: number[];
  /** Signed curvature, kept so the racing line can lean the right way. */
  curvature: number[];
  /** One where the rear wing may open: from a way into each of the longest straights to its end. */
  drs: Uint8Array;
}

const G = 9.81;

/** Limits of a modern F1 car, in g — the whole model. */
export const LATERAL_G = 4.0;
export const BRAKING_G = 5;
export const ACCEL_G = 1.5;
/** Top speed in m/s (~340 km/h). */
export const MAX_SPEED_MS = 94.4;
/** Slowest a car is ever allowed to be, in m/s (~68 km/h). */
export const MIN_SPEED_MS = 19;
/** Radius above which a sample counts as straight, in meters. */
const STRAIGHT_RADIUS_M = 4000;

export function buildSpeedProfile(
  curve: THREE.CatmullRomCurve3,
  samples: number,
): SpeedProfile | null {
  const profile = sampleCurvature(curve, samples);
  if (!profile) return null;

  const { ds, totalLength, curvature } = profile;
  const n = profile.samples;

  const radii = new Array<number>(n);
  const speeds = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const k = Math.abs(curvature[i]);
    const radius = k > 1 / STRAIGHT_RADIUS_M ? 1 / k : STRAIGHT_RADIUS_M;
    radii[i] = radius;
    speeds[i] = clampSpeed(Math.sqrt(LATERAL_G * G * radius));
  }

  // A car cannot arrive at a corner faster than it can brake from.
  const brakeStep = 2 * BRAKING_G * G * ds;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = n - 1; i >= 0; i--) {
      const next = speeds[(i + 1) % n];
      const reachable = Math.sqrt(next * next + brakeStep);
      if (reachable < speeds[i]) speeds[i] = reachable;
    }
  }

  // Nor leave one faster than it can accelerate to.
  const accelStep = 2 * ACCEL_G * G * ds;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n; i++) {
      const previous = speeds[(i - 1 + n) % n];
      const reachable = Math.sqrt(previous * previous + accelStep);
      if (reachable < speeds[i]) speeds[i] = reachable;
    }
  }

  return { speeds, samples: n, ds, totalLength, radii, curvature, drs: drsZones(speeds, ds) };
}

/** Slower than this a car is in a corner, to the air over it and to whoever wants by. */
export const CORNER_MS = 66;
/** The real zones are drawn anew for each race: this is where they mostly are. */
const DRS = { zones: 3, leastM: 350, afterCornerM: 80 };

/** The longest stretches between two corners. A bend taken flat out does not end one. */
function drsZones(speeds: number[], ds: number): Uint8Array {
  const n = speeds.length;
  const mask = new Uint8Array(n);
  const straights: { from: number; count: number }[] = [];
  const corner = speeds.findIndex((speed) => speed < CORNER_MS);
  if (corner < 0) return mask;
  for (let i = 1, count = 0; i <= n; i++) {
    if (speeds[(corner + i) % n] >= CORNER_MS) {
      count++;
      continue;
    }
    if (count * ds >= DRS.leastM) straights.push({ from: corner + i - count, count });
    count = 0;
  }
  straights.sort((a, b) => b.count - a.count);
  const skip = Math.round(DRS.afterCornerM / ds);
  for (const { from, count } of straights.slice(0, DRS.zones)) for (let i = skip; i < count; i++) mask[(from + i) % n] = 1;
  return mask;
}

function clampSpeed(value: number): number {
  if (!Number.isFinite(value)) return MIN_SPEED_MS;
  return Math.min(MAX_SPEED_MS, Math.max(MIN_SPEED_MS, value));
}

/** Speed limit at normalized arc position s, interpolated between samples. */
export function speedAt(profile: SpeedProfile, s: number): number {
  const { speeds, samples } = profile;
  const x = wrap01(s) * samples;
  const i = Math.floor(x);
  const t = x - i;
  const a = speeds[i % samples];
  const b = speeds[(i + 1) % samples];
  return a + (b - a) * t;
}

/** Time to drive one lap at the profile's own limits. */
export function idealLapTime(profile: SpeedProfile): number {
  let time = 0;
  for (let i = 0; i < profile.samples; i++) {
    const a = profile.speeds[i];
    const b = profile.speeds[(i + 1) % profile.samples];
    // Trapezoidal in slowness, which is what integrates to time.
    time += profile.ds * 0.5 * (1 / a + 1 / b);
  }
  return time;
}

export function wrap01(s: number): number {
  const r = s % 1;
  return r < 0 ? r + 1 : r;
}
