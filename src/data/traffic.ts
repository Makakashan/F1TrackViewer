/** What moves round a circuit besides the cars: boats under way, helicopters, gulls. In the scene's metres, x east and z south. */

export type BoatKind = "sail" | "motor" | "yacht";

export interface BoatRoute {
  kind: BoatKind;
  lengthM: number;
  speedMs: number;
  /** How many follow one another round it, evenly apart. */
  count: number;
  /** A closed line over open water. No bend tighter than some 20 m, or the wake folds over itself. */
  points: [number, number][];
}

export interface HelicopterRoute {
  livery: "tv" | "shuttle";
  speedMs: number;
  /** Seconds on the ground at the first point, each time round. */
  waitS?: number;
  /** Closed: x, z and height over the sea. */
  points: [number, number, number][];
}

export interface Traffic {
  boats: BoatRoute[];
  /** At anchor off the harbour: x, z, length, and the way they lie, degrees from north. */
  anchored: [number, number, number, number][];
  helicopters: HelicopterRoute[];
  /** Standing on their pads: x, z, height, and the way they face. */
  parked: [number, number, number, number][];
  /** Where a flock turns: x, z, height, how wide, how many. */
  gulls: [number, number, number, number, number][];
}

const ring = (x: number, z: number, across: number, down: number): [number, number][] =>
  Array.from({ length: 8 }, (_, i) => [x + across * Math.cos((i * Math.PI) / 4), z + down * Math.sin((i * Math.PI) / 4)]);

export const TRAFFIC: Record<string, Traffic> = {
  // The heliport's pads are where satellite imagery has them, and shuttles go to Nice from there all day:
  // visitmonaco.com, "Arriving in Monaco by helicopter". The boats' ways are made up, over water that is open.
  "mc-1929": {
    boats: [
      // In and out of Port Hercule, keeping right between the jetties.
      {
        kind: "motor", lengthM: 14, speedMs: 4.5, count: 3,
        points: [
          [-57, 199], [-51, 215], [-30, 225], [40, 205], [130, 164], [225, 152], [310, 128], [390, 52], [450, -30], [545, -70],
          [625, -110], [610, -180], [530, -180], [460, -120], [400, -40], [355, 50], [290, 108], [215, 130], [130, 142], [40, 160], [-30, 172], [-52, 183],
        ],
      },
      { kind: "sail", lengthM: 14, speedMs: 3, count: 1, points: ring(760, 420, 130, 90) },
      { kind: "sail", lengthM: 12, speedMs: 2.6, count: 1, points: ring(830, -270, 110, 90) },
      { kind: "sail", lengthM: 17, speedMs: 3.4, count: 2, points: ring(640, 760, 130, 90) },
      { kind: "sail", lengthM: 13, speedMs: 2.8, count: 1, points: ring(1060, 120, 140, 130) },
      { kind: "sail", lengthM: 15, speedMs: 3.1, count: 1, points: ring(420, 1080, 110, 90) },
      { kind: "sail", lengthM: 20, speedMs: 3.6, count: 2, points: ring(1130, 640, 160, 140) },
      { kind: "sail", lengthM: 12, speedMs: 2.7, count: 1, points: ring(100, 1370, 110, 90) },
      { kind: "sail", lengthM: 16, speedMs: 3.2, count: 1, points: ring(620, 1400, 130, 110) },
      { kind: "motor", lengthM: 11, speedMs: 11, count: 1, points: ring(-20, 1110, 110, 85) },
      { kind: "motor", lengthM: 13, speedMs: 14, count: 2, points: ring(1520, 300, 150, 900) },
      { kind: "yacht", lengthM: 58, speedMs: 5, count: 1, points: ring(1170, 1330, 160, 150) },
    ],
    anchored: [
      [590, 195, 62, 205], [560, 440, 48, 215], [400, 580, 74, 210], [380, 790, 44, 222], [230, 920, 52, 214],
      [775, 20, 80, 200], [860, 620, 56, 208],
    ],
    helicopters: [
      {
        livery: "tv", speedMs: 19,
        points: [
          [-200, 380, 185], [-250, 140, 190], [-60, -60, 200], [190, -150, 205], [420, -330, 210], [570, -230, 200], [430, 60, 185], [190, 330, 175], [0, 480, 175],
        ],
      },
      {
        livery: "shuttle", speedMs: 45, waitS: 25,
        points: [
          [-518, 1271, 5.6], [-505, 1300, 14], [-430, 1420, 60], [-560, 1800, 140], [-1300, 2700, 210], [-2700, 3900, 250],
          [-2500, 4300, 250], [-1000, 3000, 210], [-300, 2000, 140], [-380, 1500, 60], [-500, 1310, 14],
        ],
      },
    ],
    parked: [[-462, 1183, 5.6, 140], [-493, 1215, 5.6, 140], [-443, 1167, 5.6, 140]],
    gulls: [[40, 120, 42, 60, 14], [330, 330, 30, 45, 9], [-230, 960, 36, 50, 9], [260, 560, 60, 60, 8]],
  },
  // Made up, off the reef and clear of the breakwater; the television helicopter follows the lap.
  "sa-2021": {
    boats: [
      { kind: "motor", lengthM: 12, speedMs: 3, count: 2, points: [[-215, -1770], [-195, -1700], [-205, -1600], [-240, -1520], [-262, -1560], [-245, -1660], [-245, -1750]] },
      { kind: "sail", lengthM: 14, speedMs: 3, count: 2, points: ring(-760, 260, 130, 260) },
      { kind: "sail", lengthM: 17, speedMs: 3.3, count: 1, points: ring(-930, -520, 140, 190) },
      { kind: "sail", lengthM: 12, speedMs: 2.7, count: 2, points: ring(-690, -900, 90, 210) },
      { kind: "sail", lengthM: 15, speedMs: 3, count: 1, points: ring(-700, 1050, 120, 160) },
      { kind: "motor", lengthM: 13, speedMs: 13, count: 2, points: ring(-1180, 100, 130, 1300) },
      { kind: "yacht", lengthM: 56, speedMs: 5, count: 1, points: ring(-1260, 900, 160, 260) },
    ],
    anchored: [[-620, -260, 46, 20], [-700, 620, 62, 350], [-820, -1180, 74, 10], [-760, -1420, 52, 25]],
    helicopters: [
      {
        livery: "tv", speedMs: 30,
        points: [[-170, -1420, 190], [-60, -900, 185], [-60, -300, 190], [60, 350, 185], [200, 900, 185], [330, 1420, 195], [180, 1560, 200], [-150, 1000, 190], [-330, 400, 185], [-290, -300, 190], [-330, -950, 190], [-290, -1380, 190]],
      },
    ],
    parked: [],
    gulls: [[-330, -1250, 34, 60, 12], [-340, 120, 30, 70, 12], [-60, 900, 34, 60, 9]],
  },
};
