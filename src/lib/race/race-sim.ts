import { speedAt, ACCEL_G, BRAKING_G, CORNER_MS, type SpeedProfile } from "@/lib/race/speed-profile";
import { racingLineOffsetAt, type RacingLine } from "@/lib/track/racing-line";
import { pitLossS, routeAt, type PitRoute } from "@/lib/race/pit-route";
import { seedFrom, randomFrom, type RaceEntry } from "@/lib/race/race-session";
import { choosePlan, racePlans, tyreFor, type RacePlan } from "@/lib/race/strategy";
import { COMPOUNDS, tyreLoss, type TyreCompound } from "@/lib/race/tyres";
import type { GridSlot } from "@/lib/race/start-grid";

/** Twenty cars racing: fuel, tyres and stops, the air behind another car, and the way past it. */

const G = 9.81;
/** Car body, in meters. */
const CAR_LENGTH_M = 5.6;
const CAR_WIDTH_M = 2;
/** Standing gap a car keeps to the one ahead, in meters. */
const MIN_GAP_M = 2;
/** Extra gap per unit of speed — a time headway, in seconds. */
const HEADWAY_S = 0.3;
/** The same for a car about to pull out and pass, and how near it does. */
const ATTACK_HEADWAY_S = 0.08;
const PULL_OUT_M = 32;
/** A quicker car sits on the tail of the one ahead in slow corners, but no nearer in time than both can brake. */
const PRESS_HEADWAY_S = 0.1;
const PRESS_LAG_S = 0.37;
/** A car attacks one it is this much quicker than, as a share of speed, with so much straight left to do it in. */
const ATTACK_ADVANTAGE = 0.0025;
const ATTACK_S = 1.5;
/** Once out from behind it sees the attack through, to where both must brake. */
const COMMITTED_M = 1.5;
const COMMITTED_S = 0.6;
/** Out beside another as the straight ends, the quicker car brakes later by this much, from this near. */
const DIVE_GAIN = 0.05;
const DIVE_M = 14;
/** Side by side into a corner, the one behind gives way by this much; level, the slower one does. */
const LEVEL_M = 3;
const YIELD_SHARE = 0.96;
const MIN_YIELD_MS = 8;
/** Share of the braking limit a car plans to use when closing on another. */
const CLOSING_BRAKE_MARGIN = 0.45;
/** Sideways travel rate when moving off the line or back to it, in meters per second. */
const LATERAL_RATE_MS = 2.4;
/** Cap on sideways travel as a share of forward travel. */
const MAX_LATERAL_SLOPE = 0.2;
/** A car turns its nose into a sideways move over this long. */
const HEADING_EASE_S = 0.15;
/** Clear space a car needs beside another before it will pull alongside. */
const SIDE_CLEARANCE_M = CAR_WIDTH_M + 0.6;
/** Bodies this near along the road share it. */
const ALONGSIDE_M = CAR_LENGTH_M * 1.5;
/** How far back, and how many places up, a car looks for the one ahead. */
const LOOKAHEAD_M = 120;
const LOOKAHEAD_CARS = 5;
/** Reaction to the lights going out, in seconds. */
const REACTION_MIN_S = 0.2;
const REACTION_MAX_S = 0.5;

/** Pace, all of it as shares of the speed a qualifying lap has. */
/** What a driver holds back to last the distance. */
const RACE_MARGIN = 0.008;
/** A hundred kilos of fuel at the start, at 0.03 s a lap for each. */
const FUEL_LOSS = 0.034;
/** How good a day a car has, either way, and how much one lap differs from the next. */
const DAY_SPREAD = 0.0025;
const LAP_SPREAD = 0.0015;

/** Behind another by less than this a car has less grip in corners, all of this share when right behind. */
const DIRTY_AIR_S = 1.5;
const DIRTY_AIR_LOSS = 0.012;
/** And is pulled along on the straights. */
const TOW_S = 1.2;
const TOW_GAIN = 0.035;
/** The wing opens within a second of the car ahead, from the third lap on in a zone. */
const DRS_GAP_S = 1;
const DRS_GAIN = 0.045;
const DRS_FROM_LAP = 1;
/** Off the racing line there is no rubber: what each metre costs in a corner, as far as four. */
const OFF_LINE_LOSS = 0.012;
const OFF_LINE_MOST_M = 4;
/** A lapped car lifts and moves over for one this near behind it. */
const BLUE_FLAG_M = 45;
const BLUE_FLAG_LIFT = 0.93;
const BLUE_FLAG_ASIDE_M = 3;

/** On the way to the pits a car is on the road's edge this long before the way in. */
const PIT_APPROACH_M = 280;
/** Off the lap's line and heading, onto the lane's, over this much of it. */
const PIT_JOIN_M = 40;
const PIT_BRAKE_G = 1.4;
/** From the fast lane to the box, and back out. */
const BOX_IN_M = 26;
const BOX_OUT_M = 16;
/** Behind a team's other car, while that one is served. */
const QUEUE_M = 8;
/** Nobody is let out in front of a car this near. */
const RELEASE_M = 26;
/** A stop is as quick as the crew on a good day and up to this much over it, and one in so many goes wrong. */
const STOP_SPREAD_S = 0.9;
const SLOW_STOP_CHANCE = 0.05;
const SLOW_STOP_S = [2, 7];
/** This worn, a set comes off whatever the plan says. */
const WORN_OUT = 1.12;
/** So many laps early a team stops to get past the car it is stuck behind, or to answer the one behind it. */
const UNDERCUT_LAPS = 4;
const STUCK_S = 100;
/** A car this far back that has just stopped was right behind before it did. */
const ANSWER_S = 24;

/** Home, a car goes round at this until all the others are, and then stops. */
const COOLDOWN_MS = 42;
const COOLDOWN_G = 0.35;

/** Where a car is in the pits. */
export interface PitVisit {
  /** Metres along the route, and at the step before. */
  u: number;
  prevU: number;
  /** The race distance its start line lies at this time round. */
  baseM: number;
  /** Sideways off the fast lane, toward the box. */
  shift: number;
  prevShift: number;
  /** What it was off the route by when it left the lap, sideways and in heading; gone within `PIT_JOIN_M`. */
  joinShift: number;
  joinHeading: number;
  /** Seconds left on the jacks. */
  standS: number;
  isServed: boolean;
  next: TyreCompound;
}

export interface RaceCar {
  /** Index into the running order the caller supplied. */
  index: number;
  entry: RaceEntry;
  /** Normalized arc position on the curve. */
  s: number;
  /** Position along the track measured from the start line, in meters. */
  distance: number;
  /** Meters per second. */
  speed: number;
  /** Lateral offset from the centerline, in meters. */
  lateral: number;
  /** Where the racing line is here: cars are compared by how far off it they are. */
  line: number;
  /** Which way the nose points off the road's own direction, in radians, + toward +lateral. */
  heading: number;
  /** Where the car was before the most recent step; the renderer tweens. */
  prevS: number;
  prevLateral: number;
  /** How far off the best car's pace this one is today, and on this lap. */
  offPace: number;
  lapOffPace: number;
  /** Seconds after lights out before this car moves. */
  reaction: number;
  /** Laps completed. */
  laps: number;
  /** When the current lap started, in race seconds. */
  lapStartTime: number;
  /** Best lap so far, in seconds. */
  bestLap: number | null;
  /** Every set used, the one on the car last. */
  stints: TyreCompound[];
  /** One at the end of the set's life. */
  wear: number;
  plan: RacePlan;
  /** The compound to come in for, once that is decided. */
  called: TyreCompound | null;
  pit: PitVisit | null;
  /** The lap it last came in on. */
  pittedLap: number;
  /** Seconds spent within a second of the car ahead. */
  stuckS: number;
  isDrsOpen: boolean;
  /** Set when the car takes the flag, in race seconds. */
  finishTime: number | null;
  /** True once the car has taken the flag. */
  finished: boolean;
  /** True once the car has finished and rolled to a stop. */
  stopped: boolean;
  /** Its own random numbers, so that what one car does moves nobody else's. */
  random: () => number;
  /** Where this car has been, so gaps can be timed rather than estimated. */
  trace: CarTrace;
}

/** A car's recent history as a ring of (distance, time) samples. */
export interface CarTrace {
  distance: Float64Array;
  time: Float64Array;
  /** Index of the newest sample; -1 while empty. */
  head: number;
  count: number;
  /** Race time the next sample is due. */
  nextAt: number;
}

/** How often the trace records a car's position, in simulated seconds. */
const TRACE_INTERVAL_S = 0.25;
/** How far back the trace remembers. Gaps wider than this fall back. */
const TRACE_WINDOW_S = 150;
const TRACE_CAPACITY = Math.ceil(TRACE_WINDOW_S / TRACE_INTERVAL_S);

function createTrace(): CarTrace {
  return {
    distance: new Float64Array(TRACE_CAPACITY),
    time: new Float64Array(TRACE_CAPACITY),
    head: -1,
    count: 0,
    nextAt: 0,
  };
}

function pushTrace(trace: CarTrace, distance: number, time: number): void {
  trace.head = (trace.head + 1) % TRACE_CAPACITY;
  trace.distance[trace.head] = distance;
  trace.time[trace.head] = time;
  if (trace.count < TRACE_CAPACITY) trace.count++;
}

/** When `car`, which is at its own distance `now`, was at `distance`; null if outside the window. */
function timeAtDistance({ trace, distance: reached }: RaceCar, distance: number, now: number): number | null {
  if (trace.count < 2) return null;
  const at = (i: number) =>
    (trace.head - trace.count + 1 + i + TRACE_CAPACITY * 2) % TRACE_CAPACITY;
  if (distance <= trace.distance[at(0)]) return null;
  const newest = at(trace.count - 1);
  if (distance >= trace.distance[newest]) {
    // Between the newest sample and where the car is this moment.
    const since = reached - trace.distance[newest];
    if (!(since > 0)) return now;
    return trace.time[newest] + (now - trace.time[newest]) * Math.min(1, (distance - trace.distance[newest]) / since);
  }

  let low = 0;
  let high = trace.count - 1;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (trace.distance[at(mid)] <= distance) low = mid;
    else high = mid;
  }
  const a = at(low);
  const b = at(high);
  const span = trace.distance[b] - trace.distance[a];
  if (!(span > 0)) return trace.time[b];
  const f = (distance - trace.distance[a]) / span;
  return trace.time[a] + (trace.time[b] - trace.time[a]) * f;
}

export interface RaceSimState {
  cars: RaceCar[];
  /** The cars in race order as of the last step, and in the order they stand round the lap. */
  order: RaceCar[];
  round: RaceCar[];
  /** Seconds since the lights went out. */
  time: number;
  /** True once the leader has covered the race distance. */
  flagged: boolean;
  /** Fastest lap of the race so far. */
  fastestLap: { index: number; time: number } | null;
  /** True once every car has finished and stopped. */
  complete: boolean;
}

export interface RaceSimSetup {
  slots: GridSlot[];
  /** Who is in each slot. */
  field: RaceEntry[];
  speedProfile: SpeedProfile;
  racingLine: RacingLine;
  /** The way through the pits; without one nobody stops. */
  pits: PitRoute | null;
  /** How fast this circuit goes through tyres; one is average. */
  tyreStress: number;
  /** Half width of the track at s, for deciding whether a car fits beside. */
  halfWidthAtS: (s: number) => number;
  lapLengthMeters: number;
  /** Seeds form, stops and reaction times — same seed, same race. */
  seed: string;
  /** Race distance in laps. The flag falls when the leader completes them. */
  laps: number;
}

export function createRaceSim(setup: RaceSimSetup): RaceSimState {
  const random = randomFrom(seedFrom(setup.seed));
  const { laps, lapLengthMeters: lapM, pits, tyreStress: stress } = setup;
  const plans = pits
    ? racePlans({ laps, lapM, lapS: secondsPast(setup, 0, lapM), stress, pitLossS: pitLossS(pits, 3, secondsPast(setup, pits.atM[0], pits.atM[pits.lengthM])) })
    : [{ stints: ["M" as const], stops: [], behindS: 0 }];
  const cars: RaceCar[] = setup.slots.map((slot, index) => {
    const entry = setup.field[index];
    const plan = choosePlan(plans, index, laps, random);
    return {
      index,
      entry,
      s: slot.s,
      prevS: slot.s,
      distance: -slot.setbackM,
      speed: 0,
      lateral: slot.lateralOffset,
      line: racingLineOffsetAt(setup.racingLine, slot.s),
      heading: 0,
      prevLateral: slot.lateralOffset,
      offPace: entry.offPace + (random() * 2 - 1) * DAY_SPREAD,
      lapOffPace: 0,
      reaction: REACTION_MIN_S + random() * (REACTION_MAX_S - REACTION_MIN_S),
      laps: 0,
      lapStartTime: 0,
      bestLap: null,
      stints: [plan.stints[0]],
      wear: 0,
      plan,
      called: null,
      pit: null,
      pittedLap: 0,
      stuckS: 0,
      isDrsOpen: false,
      finishTime: null,
      finished: false,
      stopped: false,
      random: randomFrom(seedFrom(`${setup.seed}:${index}`)),
      trace: createTrace(),
    };
  });
  return { cars, order: cars.slice(), round: cars.slice(), time: 0, flagged: false, fastestLap: null, complete: false };
}

/** How long a lap's own speeds take over a stretch, metres from the start line. */
function secondsPast({ slots, speedProfile, lapLengthMeters: lapM }: RaceSimSetup, fromM: number, toM: number): number {
  const startS = slots[0].s + slots[0].setbackM / lapM;
  let seconds = 0;
  for (let m = fromM; m < toM; m++) seconds += 1 / speedAt(speedProfile, startS + m / lapM);
  return seconds;
}

const byDistance = (a: RaceCar, b: RaceCar) => b.distance - a.distance;
/** From the end of the lap back to its start. */
const byPlace = (a: RaceCar, b: RaceCar) => b.s - a.s;

/** In place, and the order hardly changes from one step to the next. */
function sortCars(cars: RaceCar[], compare: (a: RaceCar, b: RaceCar) => number): void {
  for (let i = 1; i < cars.length; i++) {
    const car = cars[i];
    let j = i;
    for (; j > 0 && compare(cars[j - 1], car) > 0; j--) cars[j] = cars[j - 1];
    cars[j] = car;
  }
}

/** How far `other` is ahead of `car` on the road, whatever lap either is on; negative behind it. */
function aheadM(car: RaceCar, other: RaceCar, lapM: number): number {
  const share = other.s - car.s;
  return (share - Math.round(share)) * lapM;
}

/** Advance the race by exactly `dt` seconds. Mutates in place. */
export function stepRace(
  state: RaceSimState,
  setup: RaceSimSetup,
  dt: number,
): void {
  if (state.complete) return;
  state.time += dt;

  // The "from" of the render interpolation.
  for (const car of state.cars) {
    car.prevS = car.s;
    car.prevLateral = car.lateral;
    if (car.pit) {
      car.pit.prevU = car.pit.u;
      car.pit.prevShift = car.pit.shift;
    }
    car.line = racingLineOffsetAt(setup.racingLine, car.s);
  }

  // Leader first, so a lapped car crossing in the same step already sees the flag.
  const { order, round } = state;
  sortCars(order, byDistance);
  sortCars(round, byPlace);
  const areAllHome = state.flagged && order.every((car) => car.finished);

  for (let i = 0; i < order.length; i++) {
    const car = order[i];
    if (car.stopped) continue;
    if (car.pit) stepPits(car, car.pit, state, setup, dt);
    else if (car.finished || state.time >= car.reaction) stepRoad(car, state, setup, dt, areAllHome);
  }

  // Fixed spacing in simulated time, so a race timed at 1x and at 16x reads identically.
  for (const car of state.cars) {
    if (state.time < car.trace.nextAt) continue;
    pushTrace(car.trace, car.distance, state.time);
    car.trace.nextAt =
      state.time - car.trace.nextAt > TRACE_INTERVAL_S
        ? state.time + TRACE_INTERVAL_S
        : car.trace.nextAt + TRACE_INTERVAL_S;
  }

  state.complete = state.cars.every((car) => car.stopped);
}

/** The share of a perfect lap's speed a car has in it now, alone on the road. */
function paceOf(car: RaceCar, setup: RaceSimSetup): number {
  const left = clamp(1 - car.distance / (setup.laps * setup.lapLengthMeters), 0, 1);
  return 1 - RACE_MARGIN - car.offPace - car.lapOffPace - FUEL_LOSS * left - tyreLoss(car.stints[car.stints.length - 1], car.wear);
}

function stepRoad(car: RaceCar, state: RaceSimState, setup: RaceSimSetup, dt: number, areAllHome: boolean): void {
  const { speedProfile, racingLine, lapLengthMeters: lapM, halfWidthAtS, pits } = setup;
  const { round } = state;
  const limit = speedAt(speedProfile, car.s);
  const isCorner = limit < CORNER_MS;
  const isStraightOn = !isCorner && speedAt(speedProfile, car.s + (car.speed * (Math.abs(offLine(car)) > COMMITTED_M ? COMMITTED_S : ATTACK_S)) / lapM) >= CORNER_MS;
  let target = car.finished ? (areAllHome ? 0 : Math.min(COOLDOWN_MS, limit)) : limit * paceOf(car, setup);

  // Nearest car ahead sharing this lane, not simply the next in the order; and the next, for the air behind it.
  const at = round.indexOf(car);
  const bound = Math.max(0, halfWidthAtS(car.s) - CAR_WIDTH_M / 2 - 0.5);
  let blocker: RaceCar | null = null;
  let blockerGap = Infinity;
  let nextGapM = Infinity;
  let isDiving = false;
  for (let k = 1; k < round.length && k <= LOOKAHEAD_CARS + 2; k++) {
    const other = round[(at - k + round.length) % round.length];
    if (other.pit) continue;
    const gap = aheadM(car, other, lapM) - CAR_LENGTH_M;
    if (gap < -CAR_LENGTH_M || gap > LOOKAHEAD_M) break;
    nextGapM = Math.min(nextGapM, gap);
    if (!isStraightOn && !car.finished && !other.finished) {
      const isBeside = Math.abs(other.lateral - car.lateral) >= SIDE_CLEARANCE_M;
      if (isBeside && gap < DIVE_M && Math.abs(offLine(car)) > COMMITTED_M && paceOf(car, setup) - paceOf(other, setup) > ATTACK_ADVANTAGE) isDiving = true;
      else if (gap < LEVEL_M && other.speed > MIN_YIELD_MS) target = Math.min(target, other.speed * YIELD_SHARE);
    }
    // Close up it is where the bodies are that counts, and not only the lanes they keep to.
    // A lane beside the line ends where the road does: at its edge the two are one.
    const lanes = Math.abs(clamp(other.line + offLine(car), -bound, bound) - other.lateral);
    const bodies = Math.abs(other.lateral - car.lateral);
    if ((gap < ALONGSIDE_M ? Math.min(lanes, bodies) : lanes) >= SIDE_CLEARANCE_M) continue;
    if (gap < blockerGap) {
      blocker = other;
      blockerGap = gap;
    }
  }

  const gapS = Math.max(0, nextGapM) / Math.max(car.speed, 1);
  if (!car.finished) {
    if (isCorner) {
      if (isDiving) target *= 1 + DIVE_GAIN;
      else if (gapS < DIRTY_AIR_S) target *= 1 - DIRTY_AIR_LOSS * (1 - gapS / DIRTY_AIR_S);
      if (!isDiving) target *= 1 - OFF_LINE_LOSS * Math.min(OFF_LINE_MOST_M, Math.abs(offLine(car)));
      car.isDrsOpen = false;
    } else {
      if (gapS < TOW_S) target *= 1 + TOW_GAIN * (1 - gapS / TOW_S);
      // Whoever is near enough where the straight begins has it to the end.
      const isZone = car.laps > DRS_FROM_LAP && setup.speedProfile.drs[Math.floor(car.s * speedProfile.samples) % speedProfile.samples] === 1;
      if (!isZone) car.isDrsOpen = false;
      else if (gapS < DRS_GAP_S) car.isDrsOpen = true;
      if (car.isDrsOpen) target *= 1 + DRS_GAIN;
    }
    car.stuckS = gapS < DRS_GAP_S ? car.stuckS + dt : Math.max(0, car.stuckS - dt);
  }

  // With no room beside it a chaser is held up here, and both would give way to each other.
  const chaser = round[(at + 1) % round.length];
  const chaserM = -aheadM(car, chaser, lapM);
  if (
    !isStraightOn && !car.finished && !chaser.pit && !chaser.finished && chaserM >= 0 && chaserM < LEVEL_M + CAR_LENGTH_M / 2 &&
    Math.abs(offLine(chaser)) > COMMITTED_M && Math.abs(chaser.lateral - car.lateral) >= SIDE_CLEARANCE_M && chaser.speed > MIN_YIELD_MS &&
    paceOf(chaser, setup) - paceOf(car, setup) > ATTACK_ADVANTAGE
  ) target = Math.min(target, chaser.speed * YIELD_SHARE);

  // Where the car would be, were the road its own: on the line, on its way to the pits, or out of the way.
  let aim = 0;
  let isCalledIn = false;
  if (pits && !car.finished) {
    if (car.called === null) decideStop(car, state, setup, pits, dt);
    if (car.called) {
      const inM = nextWayIn(car, pits, lapM) - car.distance;
      if (inM < PIT_APPROACH_M) {
        isCalledIn = true;
        aim = pits.startLateral - car.line;
        target = Math.min(target, Math.sqrt(pits.speeds[0] ** 2 + 2 * BRAKING_G * 0.6 * G * Math.max(0, inM)));
      }
    }
  }
  if (!aim) {
    for (let k = 1; k <= 2; k++) {
      const behind = round[(at + k) % round.length];
      const gap = -aheadM(car, behind, lapM);
      if (behind.pit || behind === car || gap < 0 || gap > BLUE_FLAG_M || behind.finished) continue;
      if (!car.finished && behind.distance - car.distance < lapM / 2) continue;
      if (!isCorner) {
        aim = (offLine(car) || -car.line) > 0 ? BLUE_FLAG_ASIDE_M : -BLUE_FLAG_ASIDE_M;
        target *= BLUE_FLAG_LIFT;
      }
      break;
    }
  }

  // The line swings across the road as it goes: a car goes with it, and only what
  // it is off the line by is a move of its own.
  const swing = racingLineOffsetAt(racingLine, car.s + (car.speed * dt) / lapM) - car.line;
  const step = lateralStep(car.speed, dt);
  // Out from behind another, a car stays out until it is by.
  if (!aim && isStraightOn && !car.finished && Math.abs(offLine(car)) > COMMITTED_M && nextGapM < PULL_OUT_M) aim = offLine(car);
  let move = clamp(aim - offLine(car), -step, step);

  let blocked = false;
  if (blocker) {
    // The gap needed to shed the closing speed.
    const closingSpeed = Math.max(0, car.speed - blocker.speed);
    const closingDistance =
      (closingSpeed * closingSpeed) /
      (2 * BRAKING_G * G * CLOSING_BRAKE_MARGIN);
    const isLapping = blocker.finished || blocker.distance < car.distance;
    const isQuicker = isLapping || paceOf(car, setup) - paceOf(blocker, setup) > ATTACK_ADVANTAGE;
    const isAttacking = isQuicker && !isCalledIn && isStraightOn && !car.finished;
    const followM = isAttacking
      ? MIN_GAP_M + car.speed * ATTACK_HEADWAY_S
      : isQuicker && !car.finished
        ? Math.max(MIN_GAP_M + car.speed * PRESS_HEADWAY_S, car.speed * PRESS_LAG_S - CAR_LENGTH_M)
        : MIN_GAP_M + car.speed * HEADWAY_S;
    const desiredGap = followM + closingDistance;
    // On the first lap, and round a car that is out of the race, it is wherever there is room.
    if ((isAttacking && blockerGap < PULL_OUT_M) || ((car.laps === 0 || isLapping) && !isCalledIn && blockerGap < desiredGap)) {
      move = sideRoom(car, blocker, round, halfWidthAtS, lapM) * step;
    }
    if (blockerGap < desiredGap) {
      blocked = true;
      // Slowing happens whether or not there is room beside.
      const closeness = clamp(blockerGap / Math.max(desiredGap, 0.001), 0, 1);
      target = Math.min(target, blocker.speed * closeness);
    }
  }

  // Back to the racing line whenever nothing is in the way — which is also how cars merge off the grid.
  const moved = clamp(car.lateral + swing + move, -bound, bound);
  if (!alongsideOccupied(car, moved, round, lapM)) car.lateral = moved;
  if (car.speed > 0) {
    const slope = Math.atan((car.lateral - car.prevLateral) / (car.speed * dt));
    car.heading += (slope - car.heading) * Math.min(1, dt / HEADING_EASE_S);
  }

  // Gentle deceleration is for the slowing-down lap alone.
  const decel = car.finished && !blocked ? COOLDOWN_G : BRAKING_G;
  const accelLimit = (target > car.speed ? ACCEL_G : decel) * G * dt;
  car.speed = Math.max(0, car.speed + clamp(target - car.speed, -accelLimit, accelLimit));
  if (areAllHome && car.speed < 0.5) {
    car.speed = 0;
    car.stopped = true;
  }

  const stepM = car.speed * dt;
  const wayIn = pits && car.called ? nextWayIn(car, pits, lapM) : Infinity;
  wearTyres(car, setup, stepM);
  advance(car, car.distance + stepM, state, setup);
  car.s = wrap01(car.s + stepM / lapM);
  if (pits && car.called && car.distance >= wayIn && !car.finished) enterPits(car, car.called, wayIn, pits);
}

function wearTyres(car: RaceCar, { tyreStress: stress }: RaceSimSetup, metres: number): void {
  car.wear += (metres * stress) / COMPOUNDS[car.stints[car.stints.length - 1]].lifeM;
}

/** The race distance at which this car next passes the way into the pits. */
function nextWayIn(car: RaceCar, pits: PitRoute, lapM: number): number {
  return Math.ceil((car.distance - pits.atM[0]) / lapM) * lapM + pits.atM[0];
}

/** Whether to come in at the end of this lap: asked once a lap, as the way in comes near. */
function decideStop(car: RaceCar, state: RaceSimState, setup: RaceSimSetup, pits: PitRoute, dt: number): void {
  const { lapLengthMeters: lapM, laps, tyreStress: stress } = setup;
  const wayIn = nextWayIn(car, pits, lapM);
  const inM = wayIn - car.distance;
  if (inM > PIT_APPROACH_M + 60 || inM < PIT_APPROACH_M + 60 - car.speed * dt * 1.5) return;
  const lap = Math.round((wayIn - pits.atM[0]) / lapM);
  if (lap < 1 || lap >= laps || lap - car.pittedLap < 2) return;

  const stop = car.stints.length - 1;
  const planned = car.plan.stops[stop];
  const compound = car.plan.stints[stop + 1];
  const isWorn = car.wear > WORN_OUT && laps - lap > 3;
  let isDue = isWorn || (planned !== undefined && lap >= planned);
  if (!isDue && planned !== undefined && lap >= planned - UNDERCUT_LAPS) {
    const at = state.order.indexOf(car);
    const behind = state.order[at + 1];
    const isThreatened = !!behind && behind.pittedLap >= lap - 1 && (car.distance - behind.distance) / Math.max(car.speed, 1) < ANSWER_S;
    isDue = car.stuckS > STUCK_S || isThreatened;
  }
  if (!isDue) return;
  // One box to a team: the car behind waits a lap rather than in the lane.
  const mate = state.cars.find((other) => other !== car && other.entry.garage === car.entry.garage);
  if (!isWorn && mate && (mate.called || mate.pit) && mate.distance >= car.distance - lapM / 2) return;

  const leftM = (laps - lap) * lapM;
  const lasts = compound && ((leftM * stress) / COMPOUNDS[compound].lifeM < 1.1 || car.plan.stops[stop + 1] !== undefined);
  car.called = lasts ? compound : tyreFor(leftM, stress, car.stints, true);
}

function enterPits(car: RaceCar, next: TyreCompound, wayIn: number, pits: PitRoute): void {
  const u = car.distance - wayIn;
  car.called = null;
  car.isDrsOpen = false;
  car.pit = {
    u,
    prevU: u,
    baseM: wayIn - pits.atM[0],
    shift: 0,
    prevShift: 0,
    joinShift: car.lateral - pits.startLateral,
    joinHeading: car.heading - pits.startHeading,
    standS: car.entry.stopS + car.random() * STOP_SPREAD_S + (car.random() < SLOW_STOP_CHANCE ? SLOW_STOP_S[0] + car.random() * (SLOW_STOP_S[1] - SLOW_STOP_S[0]) : 0),
    isServed: false,
    next,
  };
}

function stepPits(car: RaceCar, pit: PitVisit, state: RaceSimState, setup: RaceSimSetup, dt: number): void {
  const pits = setup.pits!;
  const { u: box, shiftM } = pits.boxes[car.entry.garage % pits.boxes.length];
  let target = routeAt(pits.speeds, pit.u);
  const stopBy = (u: number) => {
    target = Math.min(target, Math.sqrt(2 * PIT_BRAKE_G * G * Math.max(0, u - pit.u)));
  };

  let stopAt = box;
  let isWayClear = true;
  for (const other of state.cars) {
    if (other === car || !other.pit) continue;
    const gap = other.pit.u - pit.u;
    if (other.entry.garage === car.entry.garage && gap > 0 && !other.pit.isServed) stopAt = box - QUEUE_M;
    if (gap < 0 && gap > -RELEASE_M && other.speed > 1 && Math.abs(other.pit.shift) < SIDE_CLEARANCE_M && box - other.pit.u < RELEASE_M) isWayClear = false;
    // A car over in a box is out of the way of the lane.
    if (gap > 0 && Math.abs(other.pit.shift - pit.shift) < SIDE_CLEARANCE_M) {
      const room = gap - CAR_LENGTH_M;
      if (room < MIN_GAP_M + car.speed * HEADWAY_S) target = Math.min(target, other.speed * clamp(room / (MIN_GAP_M + car.speed * HEADWAY_S), 0, 1));
    }
  }

  if (!pit.isServed) {
    stopBy(stopAt);
    if (pit.u > box - 0.4) {
      target = 0;
      pit.standS -= dt;
      if (pit.standS <= 0 && isWayClear) {
        pit.isServed = true;
        car.stints.push(pit.next);
        car.wear = 0;
        car.stuckS = 0;
        car.pittedLap = Math.round(pit.baseM / setup.lapLengthMeters);
      }
    }
  }

  const change = (target > car.speed ? ACCEL_G : BRAKING_G) * G * dt;
  car.speed = Math.max(0, car.speed + clamp(target - car.speed, -change, change));
  // The last of the way to the box is crept.
  if (!pit.isServed && stopAt === box && pit.u <= box - 0.4 && car.speed < 1) car.speed = 1;
  const stepM = car.speed * dt;
  pit.u += stepM;
  const share = pit.isServed ? 1 - ease((pit.u - box) / BOX_OUT_M) : ease((pit.u - box + BOX_IN_M + 3) / BOX_IN_M);
  pit.shift = shiftM * share;
  wearTyres(car, setup, stepM);
  const lapM = setup.lapLengthMeters;
  advance(car, Math.max(car.distance, pit.baseM + routeAt(pits.atM, pit.u) + Math.max(0, pit.u - pits.lengthM)), state, setup);
  const startS = wrap01(setup.slots[0].s + setup.slots[0].setbackM / lapM);
  car.s = wrap01(startS + car.distance / lapM);
  if (pit.u < pits.lengthM) return;
  car.pit = null;
  car.lateral = car.prevLateral = pits.endLateral;
  car.prevS = wrap01(car.s - stepM / lapM);
  car.heading = pits.endHeading;
}

function advance(car: RaceCar, distance: number, state: RaceSimState, setup: RaceSimSetup): void {
  const lapM = setup.lapLengthMeters;
  car.distance = distance;

  // Distance is measured from the line, so a full lap length is one crossing.
  while (!car.finished && car.distance >= (car.laps + 1) * lapM) {
    car.laps += 1;
    car.lapOffPace = (car.random() * 2 - 1) * LAP_SPREAD;

    // Timed at the line and not at the end of the step, which is a thirtieth of a second long.
    const crossedAt = state.time - (car.distance - car.laps * lapM) / Math.max(car.speed, 1);
    // Lap 1 includes the launch from the box, as the sport times it.
    const lapTime = crossedAt - car.lapStartTime;
    car.lapStartTime = crossedAt;
    if (car.bestLap == null || lapTime < car.bestLap) car.bestLap = lapTime;
    if (state.fastestLap == null || lapTime < state.fastestLap.time) {
      state.fastestLap = { index: car.index, time: lapTime };
    }

    if (car.laps >= setup.laps) state.flagged = true;
    if (state.flagged) {
      car.finished = true;
      car.finishTime = crossedAt;
    }
  }
}

/** Which side has room to pull alongside, or 0 for neither. */
function sideRoom(
  car: RaceCar,
  ahead: RaceCar,
  round: RaceCar[],
  halfWidthAtS: (s: number) => number,
  lapM: number,
): number {
  const bound = Math.max(0, halfWidthAtS(car.s) - CAR_WIDTH_M / 2 - 0.5);
  if (bound <= 0) return 0;

  for (const side of [1, -1]) {
    const candidate = clamp(
      car.lateral + side * SIDE_CLEARANCE_M,
      -bound,
      bound,
    );
    // Clamped back onto itself: the edge of the track is there.
    if (Math.abs(candidate - car.lateral) < SIDE_CLEARANCE_M * 0.5) continue;
    if (Math.abs(candidate - car.line - offLine(ahead)) < SIDE_CLEARANCE_M) continue;
    if (alongsideOccupied(car, candidate, round, lapM, ahead)) continue;
    return side;
  }
  return 0;
}

/** Is another car already in the space this one wants to move into? */
function alongsideOccupied(
  car: RaceCar,
  lateral: number,
  round: RaceCar[],
  lapM: number,
  ignore?: RaceCar,
): boolean {
  for (const other of round) {
    if (other === car || other === ignore || other.pit) continue;
    if (Math.abs(aheadM(car, other, lapM)) > ALONGSIDE_M) continue;
    // Moving apart is allowed however close they are.
    const apart = Math.abs(other.lateral - lateral);
    if (apart < SIDE_CLEARANCE_M && apart < Math.abs(other.lateral - car.lateral)) return true;
  }
  return false;
}

/** How far a car is from the racing line where it stands. Two cars on it share a lane, wherever it runs. */
function offLine(car: RaceCar): number {
  return car.lateral - car.line;
}

/** How far sideways a car may move this step, given how fast it is going. */
function lateralStep(speed: number, dt: number): number {
  return Math.min(LATERAL_RATE_MS, speed * MAX_LATERAL_SLOPE) * dt;
}

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function wrap01(s: number): number {
  const r = s % 1;
  return r < 0 ? r + 1 : r;
}

function ease(share: number): number {
  const t = clamp(share, 0, 1);
  return t * t * (3 - 2 * t);
}

/** The pose to draw, `alpha` of the way from the previous step to the current one. */
export function interpolateCarPose(
  car: RaceCar,
  alpha: number,
): { s: number; lateral: number; heading: number } {
  let ds = car.s - car.prevS;
  // The seam: a car crossing s=1 has prevS near one and s near zero.
  if (ds < -0.5) ds += 1;
  else if (ds > 0.5) ds -= 1;
  return {
    s: wrap01(car.prevS + ds * alpha),
    lateral: car.prevLateral + (car.lateral - car.prevLateral) * alpha,
    heading: car.heading,
  };
}

/** The same for a car in the pits: how far along the route, how far off it, and which way off its direction. */
export function interpolatePitPose(pit: PitVisit, alpha: number): { u: number; shift: number; heading: number } {
  const u = pit.prevU + (pit.u - pit.prevU) * alpha;
  const joining = 1 - ease(u / PIT_JOIN_M);
  const turned = pit.u > pit.prevU ? Math.atan((pit.shift - pit.prevShift) / (pit.u - pit.prevU)) : 0;
  return {
    u,
    shift: pit.prevShift + (pit.shift - pit.prevShift) * alpha + pit.joinShift * joining,
    heading: turned + pit.joinHeading * joining,
  };
}

/** The field in running order, with the gaps a timing tower shows. */
export interface RaceStanding {
  /** Index into the caller's running order. */
  index: number;
  place: number;
  /** Seconds behind the leader, or behind the car ahead; null until there is something to time. */
  gapToLeader: number | null;
  gapToAhead: number | null;
  /** Whole laps behind the leader. When > 0 the tower shows laps, not time. */
  lapsDown: number;
  laps: number;
  speedKmh: number;
  bestLap: number | null;
  finished: boolean;
  /** When it took the flag, in race seconds. */
  finishTime: number | null;
  /** Every set used, the one on the car last. */
  stints: TyreCompound[];
  isInPits: boolean;
}

/**
 * How far `car` is behind `ahead`, in seconds: how long ago `ahead` stood where `car` stands now.
 * Null off the grid, until `car` has reached the place `ahead` started from: there is nothing to time yet.
 */
function gapSeconds(state: RaceSimState, car: RaceCar, ahead: RaceCar): number | null {
  if (ahead === car) return 0;
  const when = timeAtDistance(ahead, car.distance, state.time);
  if (when != null) return Math.max(0, state.time - when);
  // A full trace has forgotten the place; one that is not never had it.
  if (ahead.trace.count < TRACE_CAPACITY) return null;
  return (ahead.distance - car.distance) / Math.max(car.speed, 1);
}

export function raceStandings(
  state: RaceSimState,
  lapLengthMeters: number,
): RaceStanding[] {
  // Home, a car's place is fixed: what it rolls on past the flag counts for nothing.
  const covered = (car: RaceCar) => (car.finished ? car.laps * lapLengthMeters : car.distance);
  const order = state.cars.slice().sort((a, b) => covered(b) - covered(a) || (a.finishTime ?? 0) - (b.finishTime ?? 0));
  const leader = order[0];
  return order.map((car, i) => {
    const ahead = i > 0 ? order[i - 1] : car;
    // Finished cars have stopped: the frozen finishing gap is the result.
    const gapToLeader =
      car.finished && leader.finished && car.finishTime != null && leader.finishTime != null
        ? car.finishTime - leader.finishTime
        : gapSeconds(state, car, leader);
    const gapToAhead =
      car.finished && ahead.finished && car.finishTime != null && ahead.finishTime != null
        ? car.finishTime - ahead.finishTime
        : gapSeconds(state, car, ahead);
    return {
      index: car.index,
      place: i + 1,
      gapToLeader,
      gapToAhead,
      lapsDown: Math.max(
        0,
        Math.floor((covered(leader) - covered(car)) / lapLengthMeters),
      ),
      laps: car.laps,
      speedKmh: car.speed * 3.6,
      bestLap: car.bestLap,
      finished: car.finished,
      finishTime: car.finishTime,
      stints: car.stints,
      isInPits: car.pit !== null,
    };
  });
}
