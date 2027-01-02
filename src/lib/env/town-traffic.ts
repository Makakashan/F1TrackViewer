/**
 * A town's traffic: cars that follow one another along the lanes of a baked file, slow down behind whoever is
 * ahead (Treiber's intelligent driver model) and wait at a junction while the other road has its turn.
 */

export interface TrafficLane {
  speedMs: number;
  /** Metres of lane to a car. */
  everyM: number;
  /** x, y, z of each point, in decimetres. */
  at: number[];
  /** Metres along it where one waits, which junction for, and which of its two turns is this lane's. */
  stops: [atM: number, junction: number, turn: number][];
}

/** Each road of a junction has so many seconds, and nobody does for a few in between. */
const TURN_S = 26;
const CLEAR_S = 5;
const CAR_M = 4.8;
const GAP_M = 2.2;
const HEADWAY_S = 1.3;
const PULL = 1.9;
const BRAKE = 2.6;
/** A car comes and goes at a lane's ends over this much of it, smaller than itself. */
const EASE_M = 14;
/** From the middle of a car to either axle. */
const AXLE_M = 1.4;
/** No longer a step than this, or a car is through the one ahead. */
const STEP_S = 0.1;
/** Driven before anybody looks, so there are queues at the lights from the first frame. */
const WARM_UP_S = 50;

export interface Place {
  x: number;
  y: number;
  z: number;
  heading: number;
  pitch: number;
  /** 0 to 1: less than whole near a lane's ends. */
  size: number;
}

interface Lane {
  points: Float32Array;
  far: Float32Array;
  lengthM: number;
  stops: TrafficLane["stops"];
  /** Its cars from the last to the first: one follows the next, and the first the last. */
  from: number;
  to: number;
}

const hashed = (n: number) => {
  const value = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
};

/** Whether a junction lets this turn's road through. */
export function isGreen(junction: number, turn: number, timeS: number): boolean {
  const whole = 2 * (TURN_S + CLEAR_S);
  const at = (timeS + hashed(junction) * whole + turn * (TURN_S + CLEAR_S)) % whole;
  return at < TURN_S;
}

export class TownTraffic {
  readonly count: number;
  private readonly lanes: Lane[] = [];
  private readonly atM: Float32Array;
  private readonly speed: Float32Array;
  private readonly wish: Float32Array;
  /** Which car it is, whatever its place in the queue. */
  private readonly car: Float32Array;
  private timeS = 0;

  constructor(lanes: TrafficLane[]) {
    const [atM, wish]: number[][] = [[], []];
    lanes.forEach(({ at, speedMs, everyM, stops }, n) => {
      const points = Float32Array.from(at, (value) => value / 10);
      const far = new Float32Array(points.length / 3);
      for (let i = 1; i < far.length; i++) far[i] = far[i - 1] + Math.hypot(points[i * 3] - points[i * 3 - 3], points[i * 3 + 2] - points[i * 3 - 1]);
      const lengthM = far[far.length - 1];
      const from = atM.length;
      for (let m = everyM * hashed(n); m < lengthM - CAR_M - GAP_M; m += Math.max(CAR_M + GAP_M, everyM * (0.3 + 1.4 * hashed(atM.length + n)))) {
        atM.push(m);
        wish.push(speedMs * (0.85 + 0.3 * hashed(atM.length * 3.7)));
      }
      this.lanes.push({ points, far, lengthM, stops, from, to: atM.length });
    });
    this.count = atM.length;
    this.atM = Float32Array.from(atM);
    this.wish = Float32Array.from(wish);
    this.speed = Float32Array.from(wish, (speed) => speed * 0.8);
    this.car = Float32Array.from(atM, (_, n) => n);
    this.step(WARM_UP_S);
  }

  step(seconds: number) {
    for (let left = seconds; left > 1e-6; left -= STEP_S) this.tick(Math.min(left, STEP_S));
  }

  private tick(dt: number) {
    const { atM, speed, wish, car } = this;
    this.timeS += dt;
    for (const { lengthM, stops, from, to } of this.lanes) {
      const isRed = stops.map(([, junction, turn]) => !isGreen(junction, turn, this.timeS));
      // The first goes before its follower, which has to see where it was.
      for (let i = to - 1; i >= from; i--) {
        const leader = i + 1 < to ? i + 1 : from;
        const v = speed[i];
        let gapM = leader === i ? Infinity : atM[leader] - atM[i] + (leader <= i ? lengthM : 0) - CAR_M;
        let closing = v - speed[leader];
        stops.forEach(([stopM], s) => {
          const toLineM = stopM - atM[i] - CAR_M / 2;
          // Too near to stop for is gone through.
          if (!isRed[s] || toLineM < -0.5 || toLineM < (v * v) / (2 * 2 * BRAKE) - 1 || toLineM + GAP_M >= gapM) return;
          gapM = toLineM + GAP_M;
          closing = v;
        });
        const wanted = GAP_M + Math.max(0, v * HEADWAY_S + (v * closing) / (2 * Math.sqrt(PULL * BRAKE)));
        const push = PULL * (1 - (v / wish[i]) ** 4 - (wanted / Math.max(0.5, gapM)) ** 2);
        speed[i] = Math.max(0, v + Math.max(-9, push) * dt);
        atM[i] += Math.min(speed[i] * dt, Math.max(0, gapM - 0.5));
      }
      // Whoever drove out of the lane is the last in it again, and the ring turns by one.
      while (to - from > 0 && atM[to - 1] >= lengthM) {
        const last = [atM[to - 1] - lengthM, speed[to - 1], wish[to - 1], car[to - 1]];
        for (const [n, all] of [atM, speed, wish, car].entries()) {
          all.copyWithin(from + 1, from, to - 1);
          all[from] = last[n];
        }
      }
    }
  }

  /** Where every car is. The place is one object, written over for the next. */
  each(visit: (car: number, place: Place) => void) {
    const place: Place = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, size: 1 };
    for (const { points, far, lengthM, from, to } of this.lanes) {
      let piece = 0;
      const at = (m: number, axis: number) => {
        const t = (m - far[piece]) / (far[piece + 1] - far[piece]);
        return points[piece * 3 + axis] + (points[piece * 3 + 3 + axis] - points[piece * 3 + axis]) * t;
      };
      for (let i = from; i < to; i++) {
        const m = this.atM[i];
        while (piece > 0 && far[piece] > m - AXLE_M) piece--;
        while (piece < far.length - 2 && far[piece + 1] < m - AXLE_M) piece++;
        const [bx, by, bz] = [at(m - AXLE_M, 0), at(m - AXLE_M, 1), at(m - AXLE_M, 2)];
        while (piece < far.length - 2 && far[piece + 1] < m + AXLE_M) piece++;
        const [fx, fy, fz] = [at(m + AXLE_M, 0), at(m + AXLE_M, 1), at(m + AXLE_M, 2)];
        place.x = (bx + fx) / 2;
        place.y = (by + fy) / 2;
        place.z = (bz + fz) / 2;
        place.heading = Math.atan2(fx - bx, fz - bz);
        place.pitch = Math.atan2(by - fy, 2 * AXLE_M);
        place.size = Math.min(1, m / EASE_M, (lengthM - m) / EASE_M);
        visit(this.car[i], place);
      }
    }
  }
}
