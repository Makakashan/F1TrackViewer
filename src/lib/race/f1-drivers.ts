import { teamById, type Team } from "@/lib/race/f1-teams";

/** The twenty drivers of the 2025 Formula 1 season. */

export interface Driver {
  /** Car number. */
  number: number;
  /** Three-letter code, as used on timing screens. */
  code: string;
  firstName: string;
  lastName: string;
  teamId: string;
  /**
   * Behind the team's quicker driver in 2025 qualifying, in percent of a lap: the median gap at
   * the-race.com/formula-1/f1-2025-qualifying-duels-team-by-team. Lawson's and Colapinto's are guessed from the score.
   */
  offPacePct: number;
}

export const DRIVERS_2025: Driver[] = [
  { number: 1, code: "VER", firstName: "Max", lastName: "Verstappen", teamId: "red-bull", offPacePct: 0 },
  { number: 22, code: "TSU", firstName: "Yuki", lastName: "Tsunoda", teamId: "red-bull", offPacePct: 0.64 },
  { number: 4, code: "NOR", firstName: "Lando", lastName: "Norris", teamId: "mclaren", offPacePct: 0 },
  { number: 81, code: "PIA", firstName: "Oscar", lastName: "Piastri", teamId: "mclaren", offPacePct: 0.01 },
  { number: 16, code: "LEC", firstName: "Charles", lastName: "Leclerc", teamId: "ferrari", offPacePct: 0 },
  { number: 44, code: "HAM", firstName: "Lewis", lastName: "Hamilton", teamId: "ferrari", offPacePct: 0.22 },
  { number: 63, code: "RUS", firstName: "George", lastName: "Russell", teamId: "mercedes", offPacePct: 0 },
  { number: 12, code: "ANT", firstName: "Andrea Kimi", lastName: "Antonelli", teamId: "mercedes", offPacePct: 0.41 },
  { number: 14, code: "ALO", firstName: "Fernando", lastName: "Alonso", teamId: "aston-martin", offPacePct: 0 },
  { number: 18, code: "STR", firstName: "Lance", lastName: "Stroll", teamId: "aston-martin", offPacePct: 0.44 },
  { number: 10, code: "GAS", firstName: "Pierre", lastName: "Gasly", teamId: "alpine", offPacePct: 0 },
  { number: 43, code: "COL", firstName: "Franco", lastName: "Colapinto", teamId: "alpine", offPacePct: 0.25 },
  { number: 23, code: "ALB", firstName: "Alexander", lastName: "Albon", teamId: "williams", offPacePct: 0.1 },
  { number: 55, code: "SAI", firstName: "Carlos", lastName: "Sainz", teamId: "williams", offPacePct: 0 },
  { number: 6, code: "HAD", firstName: "Isack", lastName: "Hadjar", teamId: "racing-bulls", offPacePct: 0 },
  { number: 30, code: "LAW", firstName: "Liam", lastName: "Lawson", teamId: "racing-bulls", offPacePct: 0.25 },
  { number: 27, code: "HUL", firstName: "Nico", lastName: "Hülkenberg", teamId: "kick-sauber", offPacePct: 0.07 },
  { number: 5, code: "BOR", firstName: "Gabriel", lastName: "Bortoleto", teamId: "kick-sauber", offPacePct: 0 },
  { number: 31, code: "OCO", firstName: "Esteban", lastName: "Ocon", teamId: "haas", offPacePct: 0.19 },
  { number: 87, code: "BEA", firstName: "Oliver", lastName: "Bearman", teamId: "haas", offPacePct: 0 },
];

export interface DriverWithTeam extends Driver {
  team: Team;
}

/** Every driver with their team resolved; drops any whose team id is unknown. */
export function driversWithTeams(): DriverWithTeam[] {
  return DRIVERS_2025.flatMap((driver) => {
    const team = teamById(driver.teamId);
    return team ? [{ ...driver, team }] : [];
  });
}
