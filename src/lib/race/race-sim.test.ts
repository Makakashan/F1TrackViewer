import { expect, test } from "bun:test";
import { createRaceSim, raceStandings, stepRace, type RaceSimSetup } from "./race-sim";
import { buildRacingLine } from "@/lib/track/racing-line";
import { buildSpeedProfile } from "./speed-profile";
import { startGridSlots } from "./start-grid";
import { CatmullRomCurve3, Vector3 } from "three";

const STEP_S = 1 / 30;

function oval() {
  const oval = Array.from({ length: 60 }, (_, i) => {
    const a = (i / 60) * Math.PI * 2;
    return new Vector3(Math.cos(a) * 420, 0, Math.sin(a) * 240);
  });
  const curve = new CatmullRomCurve3(oval, true);
  const setup: RaceSimSetup = {
    slots: startGridSlots(curve, 0, 7, 1),
    speedProfile: buildSpeedProfile(curve, 600)!,
    racingLine: buildRacingLine(curve, 600, 7)!,
    halfWidthAtS: () => 7,
    lapLengthMeters: curve.getLength(),
    seed: "oval:0",
    laps: 2,
  };
  return setup;
}

function finishedRace() {
  const setup = oval();
  const state = createRaceSim(setup);
  for (let i = 0; i < 30 * 600 && !state.complete; i++) stepRace(state, setup, STEP_S);
  return { state, rows: raceStandings(state, setup.lapLengthMeters) };
}

const isWholeSteps = (seconds: number) => Math.abs(seconds / STEP_S - Math.round(seconds / STEP_S)) < 1e-3;

test("a finish is timed at the line, not at the end of a step", () => {
  const { state, rows } = finishedRace();
  expect(state.complete).toBe(true);
  expect(rows.slice(1).filter((row) => !isWholeSteps(row.gapToLeader!)).length).toBeGreaterThan(rows.length / 2);
  expect(isWholeSteps(state.fastestLap!.time)).toBe(false);
});

test("nobody finishes ahead of the car in front of them", () => {
  for (const row of finishedRace().rows) expect(row.gapToAhead!).toBeGreaterThanOrEqual(0);
});

test("off the grid a gap is blank until there is a time to give, never the metres between the boxes", () => {
  const setup = oval();
  const state = createRaceSim(setup);
  expect(raceStandings(state, setup.lapLengthMeters).slice(1).every((row) => row.gapToAhead === null && row.gapToLeader === null)).toBe(true);
  const seen: number[] = [];
  for (let i = 0; i < 30 * 20; i++) {
    stepRace(state, setup, STEP_S);
    for (const row of raceStandings(state, setup.lapLengthMeters)) if (row.gapToAhead !== null) seen.push(row.gapToAhead);
  }
  expect(Math.max(...seen)).toBeLessThan(4);
  expect(raceStandings(state, setup.lapLengthMeters).every((row) => row.gapToAhead !== null && row.gapToLeader !== null)).toBe(true);
});
