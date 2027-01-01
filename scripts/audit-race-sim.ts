/** Does the race simulation behave, over a full distance? */
import { createRaceSim, raceStandings, stepRace } from "../src/lib/race/race-sim";
import { idealLapTime } from "../src/lib/race/speed-profile";
import { circuitIds, HALF_WIDTH_M, raceSetup } from "./race-setup";

const STEP_S = 1 / 30;
const MAX_SIM_S = 4 * 3600;
/** Two cars closer than this, side by side, are inside each other. */
const CAR_LENGTH_M = 5.6;
const CAR_WIDTH_M = 2;
/** `<circuit> <share>`: one circuit, or every `share`-th of them from the nth, as `2/4`. */
const [only, nonce = "0"] = process.argv.slice(2);
const [part, parts] = only?.includes("/") ? only.split("/").map(Number) : [1, 1];

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / Math.max(1, values.length);

let failures = 0;
const ids = (await circuitIds(only?.includes("/") ? undefined : only)).filter((_, i) => i % parts === part - 1);
for (const id of ids) {
  const setup = await raceSetup(id, undefined, Number(nonce));
  if (!setup) {
    console.log(`${id.padEnd(9)} no profile`);
    continue;
  }
  const state = createRaceSim(setup);
  const lapM = setup.lapLengthMeters;
  let [steps, overlapSteps, maxLateral, passes] = [0, 0, 0, 0];
  const losses: number[] = [];
  const entered = new Map<number, number>();
  const ahead = new Map<string, boolean>();
  const began = performance.now();

  while (!state.complete && steps * STEP_S < MAX_SIM_S) {
    stepRace(state, setup, STEP_S);
    steps++;
    for (const car of state.cars) {
      if (!car.pit) maxLateral = Math.max(maxLateral, Math.abs(car.lateral));
      if (car.pit && !entered.has(car.index)) entered.set(car.index, state.time);
      if (!car.pit && entered.has(car.index)) {
        losses.push(state.time - entered.get(car.index)!);
        entered.delete(car.index);
      }
    }
    for (let a = 0; a < 20; a++) {
      for (let b = a + 1; b < 20; b++) {
        const [ca, cb] = [state.cars[a], state.cars[b]];
        if (ca.stopped || cb.stopped) continue;
        const key = `${a}:${b}`;
        // By a car's length, or two running abreast would pass each other all the way down the straight.
        const leads = Math.abs(ca.distance - cb.distance) < CAR_LENGTH_M ? ahead.get(key) : ca.distance > cb.distance;
        if (leads === undefined) continue;
        if (ahead.get(key) !== undefined && ahead.get(key) !== leads && !ca.pit && !cb.pit && ca.laps > 0 && !ca.finished) passes++;
        ahead.set(key, leads);
        const [gap, side] = ca.pit && cb.pit
          ? [Math.abs(ca.pit.u - cb.pit.u), Math.abs(ca.pit.shift - cb.pit.shift)]
          : [Math.abs((((ca.s - cb.s) % 1) + 1.5) % 1 - 0.5) * lapM, Math.abs(ca.lateral - cb.lateral)];
        if (!ca.pit === !cb.pit && gap < CAR_LENGTH_M - 0.3 && side < CAR_WIDTH_M - 0.1) overlapSteps++;
      }
    }
  }

  const rows = raceStandings(state, lapM);
  const finished = rows.filter((row) => row.finished).length;
  const stops = rows.map((row) => row.stints.length - 1);
  const isRuled = rows.every((row) => new Set(row.stints).size > 1);
  const isBad = finished !== 20 || !isRuled || overlapSteps > steps * 0.002 || maxLateral > HALF_WIDTH_M - CAR_WIDTH_M / 2 + 0.01;
  if (isBad) failures++;
  const kinds = new Map<string, number>();
  for (const row of rows) kinds.set(row.stints.join(""), (kinds.get(row.stints.join("")) ?? 0) + 1);
  const winner = rows[0];
  console.log(
    `${id.padEnd(9)} home ${finished}/20  laps ${setup.laps}  win ${(winner.finishTime! / 60).toFixed(1)} min from P${winner.index + 1}  ` +
      `best ${state.fastestLap!.time.toFixed(1)} (ideal ${idealLapTime(setup.speedProfile).toFixed(1)}) s  ` +
      `last +${(rows[19].gapToLeader ?? 0).toFixed(0)} s, ${rows.filter((row) => setup.laps > row.laps).length} lapped  ` +
      `passes ${passes}  stops ${mean(stops).toFixed(2)} (${Math.min(...stops)}-${Math.max(...stops)})  in pits ${mean(losses).toFixed(1)} s  ` +
      `${[...kinds].sort((p, q) => q[1] - p[1]).slice(0, 4).map(([kind, n]) => `${kind}×${n}`).join(" ")}  ` +
      `overlap ${(overlapSteps * STEP_S).toFixed(1)} s  ${(performance.now() - began).toFixed(0)} ms  ${isBad ? "FAIL" : "ok"}`,
  );
}
console.log(`\n${failures} failing circuits`);
