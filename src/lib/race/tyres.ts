/** What a set of tyres is worth, new and worn, as a share of a car's speed. */

/** The three dry compounds, by the letter timing screens print. */
export type TyreCompound = "S" | "M" | "H";

interface Compound {
  /** Slower than a new soft by this much when new. */
  offset: number;
  /** How far it goes on an average circuit before it falls away, in metres. */
  lifeM: number;
}

export const COMPOUNDS: Record<TyreCompound, Compound> = {
  S: { offset: 0, lifeM: 115_000 },
  M: { offset: 0.004, lifeM: 170_000 },
  H: { offset: 0.008, lifeM: 240_000 },
};

/** Lost by the end of its life: 0.06 to 0.09 s a lap, the middle of what fits of 2024 and 2025 timing find. */
const WEAR_LOSS = 0.018;
/** And past the end, by the square of how far past. */
const CLIFF_LOSS = 0.35;

export function tyreLoss(compound: TyreCompound, wear: number): number {
  const past = Math.max(0, wear - 1);
  return COMPOUNDS[compound].offset + WEAR_LOSS * wear + CLIFF_LOSS * past * past;
}

/**
 * How much faster than average a circuit goes through tyres: over 1.5 a second stop pays.
 * Set by how the 2025 races were run: Barcelona and Spielberg were won on two stops, Lusail allowed
 * no set more than 25 laps, and Sakhir has the calendar's roughest asphalt.
 */
const TYRE_STRESS: Record<string, number> = {
  "at-1969": 1.65,
  "bh-2002": 1.7,
  "es-1991": 1.8,
  "qa-2004": 1.75,
};

export const tyreStress = (circuitId: string): number => TYRE_STRESS[circuitId] ?? 1;
