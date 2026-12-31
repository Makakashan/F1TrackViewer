import { COMPOUNDS, tyreLoss, type TyreCompound } from "@/lib/race/tyres";

/** When to stop, and for what. */

export interface RacePlan {
  /** One more than there are stops. */
  stints: TyreCompound[];
  /** The laps at whose end the car comes in. */
  stops: number[];
  /** Against the best plan, in seconds. */
  behindS: number;
}

export interface PlanSetup {
  laps: number;
  lapM: number;
  lapS: number;
  /** What a stop costs over staying out, in seconds. */
  pitLossS: number;
  stress: number;
}

/** Shorter than this nobody stops, and the rule of two compounds does not hold. */
const STOPLESS_RACE_M = 100_000;
/** Nobody stops this near either end by plan. */
const EDGE_LAPS = 4;
const LETTERS = Object.keys(COMPOUNDS) as TyreCompound[];

/** Every order of compounds worth thinking of, each with its best laps to stop on, quickest first. */
export function racePlans({ laps, lapM, lapS, pitLossS, stress }: PlanSetup): RacePlan[] {
  if (laps * lapM < STOPLESS_RACE_M || laps < EDGE_LAPS * 3) {
    return [{ stints: ["S"], stops: [], behindS: 0 }, { stints: ["M"], stops: [], behindS: 1 }];
  }
  /** What a stint of so many laps loses, by compound. */
  const cost = Object.fromEntries(
    LETTERS.map((compound) => {
      const perLap = (lapM * stress) / COMPOUNDS[compound].lifeM;
      const sums = [0];
      for (let lap = 0; lap < laps; lap++) sums.push(sums[lap] + tyreLoss(compound, (lap + 0.5) * perLap) * lapS);
      return [compound, sums];
    }),
  ) as Record<TyreCompound, number[]>;

  const plans: RacePlan[] = [];
  const last = laps - EDGE_LAPS;
  for (const a of LETTERS) {
    for (const b of LETTERS) {
      if (a !== b) {
        let best: RacePlan | null = null;
        for (let stop = EDGE_LAPS; stop <= last; stop++) {
          const total = cost[a][stop] + cost[b][laps - stop] + pitLossS;
          if (!best || total < best.behindS) best = { stints: [a, b], stops: [stop], behindS: total };
        }
        if (best) plans.push(best);
      }
      for (const c of LETTERS) {
        if (a === b && b === c) continue;
        let best: RacePlan | null = null;
        for (let first = EDGE_LAPS; first <= last - EDGE_LAPS; first++) {
          for (let second = first + EDGE_LAPS; second <= last; second++) {
            const total = cost[a][first] + cost[b][second - first] + cost[c][laps - second] + 2 * pitLossS;
            if (!best || total < best.behindS) best = { stints: [a, b, c], stops: [first, second], behindS: total };
          }
        }
        if (best) plans.push(best);
      }
    }
  }
  plans.sort((p, q) => p.behindS - q.behindS);
  const quickest = plans[0].behindS;
  for (const plan of plans) plan.behindS -= quickest;
  return plans;
}

/** A plan this far behind the best is picked a third as often. */
const DOUBT_S = 3;
/** Further back than this a plan is not picked at all. */
const WORST_S = 12;
/** Teams do not all come in on the same lap. */
const STOP_SPREAD_LAPS = 3;

/** One car's plan. Whoever starts behind gains more by not doing what the leaders do. */
export function choosePlan(plans: RacePlan[], place: number, laps: number, random: () => number): RacePlan {
  const doubt = DOUBT_S * (1 + place / 20);
  let total = 0;
  for (const plan of plans) if (plan.behindS < WORST_S) total += 3 ** (-plan.behindS / doubt);
  let left = random() * total;
  let chosen = plans[0];
  for (const plan of plans) {
    if (plan.behindS >= WORST_S) continue;
    chosen = plan;
    left -= 3 ** (-plan.behindS / doubt);
    if (left <= 0) break;
  }
  const stops = chosen.stops.map((lap) => {
    const moved = lap + Math.round((random() * 2 - 1) * STOP_SPREAD_LAPS);
    return Math.min(laps - 2, Math.max(2, moved));
  });
  return { ...chosen, stops: stops.sort((p, q) => p - q) };
}

/** For a stop nobody planned: the softest that lasts, and not what the car has only ever run on. */
export function tyreFor(remainingM: number, stress: number, used: TyreCompound[], isRuled: boolean): TyreCompound {
  const only = isRuled && used.every((compound) => compound === used[0]) ? used[0] : null;
  const fits = LETTERS.filter((compound) => compound !== only);
  return fits.find((compound) => (remainingM * stress) / COMPOUNDS[compound].lifeM < 1) ?? fits[fits.length - 1];
}
