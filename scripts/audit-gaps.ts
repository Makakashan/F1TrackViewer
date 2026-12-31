/** Do the intervals hold still when the cars do? */
import { createRaceSim, raceStandings, stepRace } from "../src/lib/race/race-sim";
import { circuitIds, raceSetup } from "./race-setup";

const STEP_HZ = 30;
const SAMPLE_S = 0.5;
/** How much a pair's separation may drift and still count as holding station. */
const HOLDING_STATION_SHARE = 0.12;
/** Pairs closer than this are nose-to-tail, where both formulas agree anyway. */
const MIN_SEPARATION_M = 20;

function spread(values: number[]): number {
  return Math.max(...values) - Math.min(...values);
}

const only = process.argv[2];
let worstTimed = 0;
let worstEstimate = 0;

for (const id of await circuitIds(only)) {
  const setup = await raceSetup(id, 3);
  if (!setup) continue;
  const lapLength = setup.lapLengthMeters;

  const state = createRaceSim(setup);
  const dt = 1 / STEP_HZ;
  // Per pair of adjacent places: the reported gap, the estimate, the meters.
  const timed = new Map<string, number[]>();
  const estimate = new Map<string, number[]>();
  const meters = new Map<string, number[]>();
  let steps = 0;
  let nextSample = 20;

  while (!state.complete && steps * dt < 900) {
    stepRace(state, setup, dt);
    steps++;
    if (state.time < nextSample) continue;
    nextSample += SAMPLE_S;

    const standings = raceStandings(state, lapLength);
    const byIndex = new Map(state.cars.map((car) => [car.index, car]));
    for (let i = 1; i < standings.length; i++) {
      const row = standings[i];
      const aheadRow = standings[i - 1];
      const car = byIndex.get(row.index)!;
      const ahead = byIndex.get(aheadRow.index)!;
      if (car.finished || ahead.finished || row.gapToAhead === null) continue;
      const key = `${aheadRow.index}>${row.index}`;
      const metersGap = ahead.distance - car.distance;
      if (metersGap > 120) continue;
      timed.set(key, [...(timed.get(key) ?? []), row.gapToAhead]);
      estimate.set(key, [
        ...(estimate.get(key) ?? []),
        metersGap / Math.max(car.speed, 1),
      ]);
      meters.set(key, [...(meters.get(key) ?? []), metersGap]);
    }
  }

  // Windows, not whole runs: a pair drifts over four minutes no matter what.
  const WINDOW = 12;
  let timedWorst = 0;
  let estimateWorst = 0;
  let pairs = 0;
  for (const [key, metresSeries] of meters) {
    const timedSeries = timed.get(key)!;
    const estimateSeries = estimate.get(key)!;
    for (let start = 0; start + WINDOW <= metresSeries.length; start++) {
      const window = metresSeries.slice(start, start + WINDOW);
      const mean = window.reduce((a, b) => a + b, 0) / window.length;
      if (mean < MIN_SEPARATION_M) continue;
      if (spread(window) > mean * HOLDING_STATION_SHARE) continue;
      pairs++;
      timedWorst = Math.max(
        timedWorst,
        spread(timedSeries.slice(start, start + WINDOW)),
      );
      estimateWorst = Math.max(
        estimateWorst,
        spread(estimateSeries.slice(start, start + WINDOW)),
      );
    }
  }

  worstTimed = Math.max(worstTimed, timedWorst);
  worstEstimate = Math.max(worstEstimate, estimateWorst);
  console.log(
    `${id.padEnd(9)} windows ${String(pairs).padStart(4)}  ` +
      `timed swing ${timedWorst.toFixed(2)}s  estimate swing ${estimateWorst.toFixed(2)}s`,
  );
}

console.log(
  `\nworst timed swing ${worstTimed.toFixed(2)}s, ` +
    `worst estimate swing ${worstEstimate.toFixed(2)}s`,
);
