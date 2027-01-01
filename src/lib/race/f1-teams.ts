/** The ten teams on the 2025 Formula 1 grid, as flat liveries. */

export interface Livery {
  /** Bodywork — the colour that actually identifies the car. */
  body: string;
  /** Wheel rims, and the only place a second team colour appears. */
  accent: string;
}

export type LiverySlot = keyof Livery;

/** Which materials a livery colour applies to, keyed by material name. */
export const LIVERY_SLOT_PATTERNS: Record<LiverySlot, RegExp> = {
  accent: /rim|wheel_hub/i,
  body: /paint|body|livery/i,
};

/** The livery slot a material belongs to, or null for fixed hardware. */
export function liverySlotFor(materialName: string): LiverySlot | null {
  if (LIVERY_SLOT_PATTERNS.accent.test(materialName)) return "accent";
  if (LIVERY_SLOT_PATTERNS.body.test(materialName)) return "body";
  return null;
}

export interface Team {
  /** Filename-safe id; also the model id in the admin library. */
  id: string;
  name: string;
  /** Three-letter code, for standings and timing-style labels. */
  code: string;
  livery: Livery;
  /**
   * The team's colour in F1 live timing (2025, Abu Dhabi), for the tower's stripe and car number;
   * lightened only where it falls under 4.5:1 against the timing row.
   */
  timingColour: string;
  /**
   * How far its best laps were off the fastest car's over 2025, in percent:
   * racefans.net/2025/12/29/the-formula-1-cars-of-2025-ranked-from-slowest-to-fastest
   */
  offPacePct: number;
  /**
   * A clean stop, in seconds. Read off the share of its 2025 stops under 2.5 s and 3 s, bigdataf1.com/seasons/2025/pitstops,
   * and for the last three teams off their averages, f1pace.com.
   */
  stopS: number;
}

export const TEAMS_2025: Team[] = [
  {
    id: "ferrari",
    name: "Ferrari",
    code: "FER",
    // Rosso corsa: deeper and slightly toward crimson.
    livery: { body: "#c8102e", accent: "#f2d600" },
    timingColour: "#f02d49",
    offPacePct: 0.56,
    stopS: 2.1,
  },
  {
    id: "mclaren",
    name: "McLaren",
    code: "MCL",
    livery: { body: "#ff8000", accent: "#3d4046" },
    timingColour: "#f47600",
    offPacePct: 0.06,
    stopS: 2.2,
  },
  {
    id: "red-bull",
    name: "Red Bull Racing",
    code: "RBR",
    livery: { body: "#1b2a63", accent: "#e8c23a" },
    timingColour: "#4781d7",
    offPacePct: 0.33,
    stopS: 2.15,
  },
  {
    id: "mercedes",
    name: "Mercedes",
    code: "MER",
    // The real car is black with teal; rendered small on dark asphalt that reads as an absence.
    livery: { body: "#b8c2cc", accent: "#00d7b8" },
    timingColour: "#00d7b6",
    offPacePct: 0.45,
    stopS: 2.25,
  },
  {
    id: "aston-martin",
    name: "Aston Martin",
    code: "AST",
    livery: { body: "#00594f", accent: "#cedc00" },
    timingColour: "#229971",
    offPacePct: 1.1,
    stopS: 2.5,
  },
  {
    id: "alpine",
    name: "Alpine",
    code: "ALP",
    livery: { body: "#0058c8", accent: "#ff6fa8" },
    timingColour: "#00a1e8",
    offPacePct: 1.36,
    stopS: 2.5,
  },
  {
    id: "williams",
    name: "Williams",
    code: "WIL",
    livery: { body: "#1868db", accent: "#e8eef6" },
    timingColour: "#317ce8",
    offPacePct: 0.95,
    stopS: 2.5,
  },
  {
    id: "racing-bulls",
    name: "Racing Bulls",
    code: "RB",
    livery: { body: "#2b4bd8", accent: "#e8302a" },
    timingColour: "#6c98ff",
    offPacePct: 0.93,
    stopS: 2.2,
  },
  {
    id: "kick-sauber",
    name: "Kick Sauber",
    code: "SAU",
    livery: { body: "#38e04a", accent: "#2a2d33" },
    timingColour: "#01c00e",
    offPacePct: 1.34,
    stopS: 2.35,
  },
  {
    id: "haas",
    name: "Haas",
    code: "HAA",
    livery: { body: "#e9ecf1", accent: "#c8102e" },
    timingColour: "#9c9fa2",
    offPacePct: 1.33,
    stopS: 2.55,
  },
];

/** Garages from the pit entry on: the order the teams finished the season before in (2024). */
export const PIT_ORDER: Team[] = [
  "mclaren",
  "ferrari",
  "red-bull",
  "mercedes",
  "aston-martin",
  "alpine",
  "haas",
  "racing-bulls",
  "williams",
  "kick-sauber",
].map((id) => TEAMS_2025.find((team) => team.id === id)!);

/** Cars per team — the grid is two per constructor. */
export const CARS_PER_TEAM = 2;

/** A full grid: twenty cars, in team order. */
export const GRID_SIZE = TEAMS_2025.length * CARS_PER_TEAM;

export interface GridEntry {
  /** Position in the grid, 0-based. */
  index: number;
  team: Team;
  /** 0 or 1 — which of the team's two cars. */
  seat: number;
}

/** The starting grid, as a flat list. */
export function buildGrid(size: number = GRID_SIZE): GridEntry[] {
  const entries: GridEntry[] = [];
  for (let index = 0; index < size; index++) {
    entries.push({
      index,
      team: TEAMS_2025[index % TEAMS_2025.length],
      seat: Math.floor(index / TEAMS_2025.length),
    });
  }
  return entries;
}

export function teamById(id: string): Team | undefined {
  return TEAMS_2025.find((team) => team.id === id);
}
