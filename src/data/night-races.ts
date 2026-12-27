/** Raced after sunset, by the 2026 start times: the scene is lit by lamps unless a link says otherwise. */
const NIGHT_RACES = new Set(["ae-2009", "bh-2002", "qa-2004", "sa-2021", "sg-2008", "us-2023"]);

export const isNightRace = (circuitId: string | null | undefined) => !!circuitId && NIGHT_RACES.has(circuitId);
