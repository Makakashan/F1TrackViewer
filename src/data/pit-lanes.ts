import type { PitLane } from "@/lib/track/pit-lane";

/** Metres from Monaco's start line: its lap is counted from Casino square, three quarters of the way back. */
export const monaco = (m: number) => m - 891.5;

/**
 * Pit lanes, by circuit. The lane follows OSM's way and the garages OSM's building; widths,
 * lines and the entry and exit were measured on satellite imagery, where OSM is schematic.
 */
export const PIT_LANES: Record<string, PitLane> = {
  // OSM way 187123422, garages way 187123416.
  "bh-2002": {
    lane: [
      { atM: -402, inner: null, outer: null },
      { atM: -386, inner: null, outer: 12.6 },
      { atM: -290, inner: null, outer: 13.1 },
      { atM: -282, inner: 6.8, outer: 13.8 },
      { atM: -254, inner: 10.7, outer: 16.3 },
      { atM: -224, inner: 13.2, outer: 17.7 },
      { atM: -200, inner: 13.6, outer: 18.3 },
      { atM: -140, inner: 13.4, outer: 18.1 },
      { atM: -118, inner: 13.4, outer: 25 },
      { atM: 199, inner: 13.6, outer: 25.2 },
      { atM: 215, inner: 13.5, outer: 18.3 },
      { atM: 235, inner: 13.2, outer: 17.7 },
      { atM: 275, inner: 11.1, outer: 16.8 },
      { atM: 318, inner: 6.9, outer: 12.8 },
      { atM: 330, inner: null, outer: 13.3 },
      { atM: 422, inner: null, outer: 11.6 },
      { atM: 433, inner: null, outer: 6.4 },
      { atM: 437, inner: null, outer: null },
    ],
    garages: { offsetM: 24.8, rows: [{ fromM: -108, toM: 189, teams: 10 }] },
    wall: { fromM: -212, toM: 238 },
    lines: [
      // Entry: the broken line cars cross, and the solid one that keeps the rest out.
      { points: [[-400, 6.4], [-283, 6.7]], dashM: 1 },
      { points: [[-367, -0.6], [-282, 6.6]] },
      // Exit: the same pair the other way round.
      { points: [[326, 6.8], [391, 6]], dashM: 1 },
      { points: [[318, 6.8], [330, 6.1], [350, 4.1], [370, 1.8], [400, -1.5], [504, -4.7]] },
      // The lane's far edge, and four more painted beside it over ground nobody drives on.
      { points: [[318, 12.6], [340, 10.3], [360, 8.3], [380, 6.9], [395, 6.1]] },
      { points: [[326, 13], [340, 11.4], [360, 9.4], [380, 8], [400, 7.2], [432, 6.6]] },
      { points: [[338, 12.8], [360, 10.6], [380, 9.2], [400, 8.3], [428, 7.8]] },
      { points: [[349, 12.8], [360, 11.8], [380, 10.4], [400, 9.5], [425, 9]] },
      { points: [[361, 12.9], [380, 11.6], [400, 10.7], [424, 10.3]] },
      // Lines right across: where each solid line starts and ends.
      { points: [[-367, -6.6], [-367, 6.6], [-367, 12.6]] },
      { points: [[-282, -6.6], [-282, 6.8], [-282, 13.6]] },
      { points: [[504, -7.6], [504, 7.6]] },
      // Where the speed limit starts and ends.
      { points: [[-212, 13.5], [-212, 17.9]] },
      { points: [[208, 13.6], [208, 20.3]] },
      // The finish line goes on across the lane, plain.
      { points: [[-171, 13.4], [-171, 17.8]] },
    ],
    // Some 246 m before the start line. Its squares are in the photograph
    // commons.wikimedia.org/wiki/File:Bahrain_International_Circuit_before_the_F1_race_-_2024.jpg
    finish: { atM: -171, fromM: -6.6, toM: 6.6 },
    // Past the start line: a truss, one foot behind the grandstand's fence and the other on the pit island.
    // Its shape: commons.wikimedia.org/wiki/File:Sakhir_view.jpg
    gantry: {
      atM: 106.4,
      fromM: -18.1,
      toM: 11.2,
      color: "#c3c6ca",
      banner: { on: "truss", text: "GULF AIR BAHRAIN GRAND PRIX", cloth: "#f1f1ee", ink: "#1c1d21" },
    },
    // Counted on the imagery. The front box is on the left, where the racing line is.
    grid: { poleSide: -1, boxes: 35 },
  },
  // Measured on the FIA's own plan of the pits, laid over satellite imagery by its buildings:
  // fia.com, 2024 Monaco Grand Prix, Event Notes, "Circuit Map, Pit Lane Drawing and Red Zone".
  // The way out and the start line are off the plan in the 2026 media kit.
  // The garages back on to the road, and the lane runs behind them along the harbour.
  "mc-1929": {
    lane: [
      { atM: monaco(-284), inner: 24.3, outer: 36.4 },
      { atM: monaco(-266), inner: 24.3, outer: 33.6 },
      { atM: monaco(-236), inner: 24.3, outer: 34.3 },
      { atM: monaco(-211), inner: 24.3, outer: 36.3 },
      { atM: monaco(-176), inner: 24.3, outer: 35 },
      { atM: monaco(-131), inner: 24.3, outer: 35 },
      { atM: monaco(-91), inner: 24.3, outer: 36 },
      { atM: monaco(-46), inner: 24.3, outer: 36 },
      { atM: monaco(-36), inner: 26, outer: 33 },
      { atM: monaco(-24), inner: 23.5, outer: 29.5 },
      { atM: monaco(-10), inner: 16.8, outer: 22 },
      { atM: monaco(0), inner: 11.5, outer: 16.5 },
      { atM: monaco(5), inner: null, outer: 14.8 },
      { atM: monaco(14), inner: null, outer: 9.4 },
      { atM: monaco(19), inner: null, outer: null },
    ],
    // Off the lap between La Rascasse and the last corner, then left into the lane.
    entry: {
      points: [
        [monaco(-349), 4],
        [monaco(-348.5), 12.3],
        [monaco(-345.5), 24.8],
        [monaco(-287.2), 29.6],
        [monaco(-277.5), 30],
      ],
      widthM: 9,
    },
    garages: {
      offsetM: 24.3,
      facesAway: true,
      rows: [
        { fromM: monaco(-237), toM: monaco(-114.5), teams: 7 },
        { fromM: monaco(-100.5), toM: monaco(-49), teams: 3 },
      ],
    },
    building: {
      backM: 12.3,
      heightM: 10,
      spans: [
        [monaco(-284), monaco(-114.5)],
        [monaco(-100.5), monaco(-31)],
      ],
    },
    paving: "#6e625b",
    outerWall: true,
    // Teams watch from the start straight, across the building from their cars.
    wall: { fromM: monaco(-284), toM: monaco(0) },
    lines: [
      // Where the speed limit starts and ends.
      { points: [[monaco(-282), 24.5], [monaco(-282), 36]] },
      { points: [[monaco(0), 11.6], [monaco(0), 16.4]] },
      // Pit exit keeps right of this line down to Sainte Dévote.
      { points: [[monaco(5), 5.6], [monaco(34), 4], [monaco(94), 3.2], [monaco(154), 3], [monaco(204), 3]] },
    ],
    // The footbridge's shape: commons.wikimedia.org/wiki/File:Grid_de_largada_(3530968433).jpg
    // Its black hoarding, and the lights on an arm before it: the 2025 pole lap's onboard, formula1.com.
    // How far past the line both stand is scaled off the 2024 start's broadcast, give or take 4 m.
    gantry: {
      atM: monaco(34),
      fromM: -7.9,
      toM: 9.2,
      color: "#5d6165",
      banner: { on: "footbridge", text: "TAG HEUER GRAND PRIX DE MONACO", cloth: "#1c1f22", ink: "#f4f4f2" },
      lightArm: { atM: monaco(16), acrossM: -1.7, mastM: -7.6 },
    },
    grid: { poleSide: 1, boxes: 24 },
  },
};
