import { driversWithTeams, type DriverWithTeam } from "@/lib/race/f1-drivers";
import { PIT_ORDER } from "@/lib/race/f1-teams";

/** The parts of a race that exist before there is a simulation. */

/** A grand prix runs the smallest number of laps exceeding 305 km. */
const RACE_DISTANCE_M = 305_000;

/** Monaco is the exception in the regulations themselves: 260 km. */
const LAP_COUNT_OVERRIDES: Record<string, number> = {
  "mc-1929": 78,
};

export function raceLapCount(circuitId: string, lapLengthMeters: number): number {
  const override = LAP_COUNT_OVERRIDES[circuitId];
  if (override) return override;
  if (!(lapLengthMeters > 0)) return 0;
  return Math.ceil(RACE_DISTANCE_M / lapLengthMeters);
}

/** xmur3 — string to a 32-bit seed. */
export function seedFrom(text: string): number {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return (h ^= h >>> 16) >>> 0;
}

/** mulberry32 — small, fast, and identical across runs for a given seed. */
export function randomFrom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** What the simulation knows of a car. */
export interface RaceEntry {
  /** How far off the fastest car a lap of it is, as a share. */
  offPace: number;
  /** Its team's garage, from the pit entry on. */
  garage: number;
  /** A clean stop by its crew, in seconds. */
  stopS: number;
}

/** A qualifying lap is this much better or worse than the car, either way. */
const QUALIFYING_SPREAD = 0.004;

/** The starting order: a qualifying of its own for each `nonce`. */
export function raceGridOrder(
  circuitId: string,
  nonce = 0,
): DriverWithTeam[] {
  const random = randomFrom(seedFrom(`${circuitId}:${nonce}`));
  return driversWithTeams()
    .map((driver) => ({ driver, lap: offPace(driver) + (random() + random() - 1) * QUALIFYING_SPREAD }))
    .sort((a, b) => a.lap - b.lap)
    .map(({ driver }) => driver);
}

const offPace = (driver: DriverWithTeam) => (driver.team.offPacePct + driver.offPacePct) / 100;

export function raceField(order: DriverWithTeam[]): RaceEntry[] {
  return order.map((driver) => ({
    offPace: offPace(driver),
    garage: PIT_ORDER.indexOf(driver.team),
    stopS: driver.team.stopS,
  }));
}

/** How a race progresses. The simulation will drive this; the HUD reads it. */
export type RacePhase =
  | "standby"
  | "formation"
  | "lights"
  | "racing"
  | "finished";
