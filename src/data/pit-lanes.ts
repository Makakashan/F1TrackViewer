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
  // Measured on the FIA's own plan of the pits, laid over satellite imagery by the pool's corner and the road:
  // fia.com, 2024 Monaco Grand Prix, Event Notes, "Circuit Map, Pit Lane Drawing and Red Zone".
  // The way out and the start line are off the plan in the 2026 media kit.
  // The garages back on to the road, and the lane runs behind them along the harbour.
  "mc-1929": {
    lane: [
      { atM: monaco(-281), inner: 27, outer: 40 },
      { atM: monaco(-277), inner: 25, outer: 37.6 },
      { atM: monaco(-270), inner: 24, outer: 36 },
      { atM: monaco(-260), inner: 23, outer: 35 },
      { atM: monaco(-233), inner: 23, outer: 34.6 },
      { atM: monaco(-176), inner: 23, outer: 34.1 },
      { atM: monaco(-100), inner: 23, outer: 33.8 },
      { atM: monaco(-70), inner: 23, outer: 33.4 },
      { atM: monaco(-60), inner: 23, outer: 31.5 },
      { atM: monaco(-52), inner: 22.8, outer: 29 },
      { atM: monaco(-45), inner: 20.5, outer: 26.3 },
      { atM: monaco(-40), inner: 19, outer: 24.7 },
      { atM: monaco(-30), inner: 16.3, outer: 21.8 },
      { atM: monaco(-20), inner: 13.4, outer: 18.8 },
      { atM: monaco(-10), inner: 11.2, outer: 16.6 },
      { atM: monaco(0), inner: 8.9, outer: 14.6 },
      { atM: monaco(5), inner: 7, outer: 12.4 },
      { atM: monaco(6), inner: null, outer: 12 },
      { atM: monaco(16), inner: null, outer: 9.4 },
      { atM: monaco(28), inner: null, outer: 7.6 },
      { atM: monaco(46), inner: null, outer: 6.7 },
    ],
    // Off the lap between La Rascasse and the last corner, then left into the lane; the turn-in is OpenF1's.
    entry: {
      points: [
        [monaco(-352), -1], [monaco(-349.5), 4.7], [monaco(-345.8), 9.8], [monaco(-343.2), 16], [monaco(-341.8), 23.8], [monaco(-341.6), 29],
        [monaco(-341.9), 35.7], [monaco(-285.7), 36.8], [monaco(-279.5), 35.3], [monaco(-274.5), 34.1],
      ],
      widthM: 9,
      mouth: [monaco(-354.5), monaco(-340.5)],
    },
    // Where cars leaving the pits drove in 2025 practice, by OpenF1's positions: they rejoin past Sainte Dévote.
    exit: {
      points: [
        [monaco(154.1), 4.1], [monaco(161.9), 4.1], [monaco(169.7), 4.9], [monaco(177.5), 6.1],
        [monaco(184.3), 8.3], [monaco(191.4), 11.4], [monaco(199.6), 14.8], [monaco(223.8), 14.3],
        [monaco(232.7), 10.5], [monaco(241.3), 6.5], [monaco(248.5), 3.5], [monaco(256.3), 2.4],
      ],
      widthM: 5.2,
      // Bare concrete behind the kerb: commons.wikimedia.org/wiki/File:2013_Monaco_Grand_Prix_-_Sunday_(15272209777).jpg
      island: { fromM: monaco(195.4), toM: monaco(231.8), reach: 0.62 },
    },
    garages: {
      // Their front is 2.2 m before it, on the drawing's line at 23.
      offsetM: 20.8,
      facesAway: true,
      rows: [
        { fromM: monaco(-245), toM: monaco(-128.5), teams: 7 },
        { fromM: monaco(-115.5), toM: monaco(-67.5), teams: 3 },
      ],
    },
    building: {
      backM: 11,
      heightM: 10,
      spans: [
        [monaco(-278), monaco(-245)],
        [monaco(-245), monaco(-128.5)],
        [monaco(-115.5), monaco(-67.5)],
        [monaco(-67.5), monaco(-51)],
      ],
    },
    paving: "#6e625b",
    outerRail: true,
    // The edge is off the same plan, clear of the barrier below. What stands on it is off 2022's photographs,
    // where along it is by eye: commons.wikimedia.org/wiki/File:Circuit_de_Monaco_-_Pit_Lane_(54799715330).jpg
    terrace: {
      edge: [
        [monaco(-276), 41.8], [monaco(-270), 40.4], [monaco(-260), 39.9], [monaco(-230), 39.6], [monaco(-200), 39.6],
        [monaco(-185), 39.45], [monaco(-170), 39.1], [monaco(-150), 39.2], [monaco(-124), 39.2], [monaco(-114), 37.6],
        [monaco(-72), 37], [monaco(-64), 34.6],
      ],
      lamps: [
        monaco(-262), monaco(-232), monaco(-202), monaco(-172), monaco(-142), monaco(-112), monaco(-82),
      ],
      cameras: [monaco(-247), monaco(-213), monaco(-166), monaco(-134)],
      gear: [
        [monaco(-270), "bins"], [monaco(-266), "marshal"], [monaco(-256), "reel"], [monaco(-253), "cases"],
        [monaco(-241), "marshal"], [monaco(-239), "crew"], [monaco(-236), "board"], [monaco(-226), "reel"],
        [monaco(-222), "crew"], [monaco(-220.8), "crew"], [monaco(-206), "bins"], [monaco(-197), "board"],
        [monaco(-193), "marshal"], [monaco(-188), "cases"], [monaco(-184), "crew"], [monaco(-182.5), "crew"],
        [monaco(-178), "reel"], [monaco(-160), "crew"], [monaco(-158), "marshal"], [monaco(-153), "cases"],
        [monaco(-148), "board"], [monaco(-129), "reel"], [monaco(-125), "bins"], [monaco(-121), "marshal"],
        [monaco(-106), "cases"], [monaco(-99), "crew"], [monaco(-97.6), "crew"], [monaco(-91), "board"],
        [monaco(-86), "reel"], [monaco(-77), "bins"], [monaco(-73), "marshal"],
      ],
    },
    // No stands on it: they are inside, a floor over the garages, and look out on the lane.
    // williamsf1.com, "Five things to know ahead of the Monaco Grand Prix".
    wall: { fromM: monaco(-281), toM: monaco(5) },
    lines: [
      // Where the speed limit starts and ends.
      { points: [[monaco(-289), 31], [monaco(-290), 41]] },
      { points: [[monaco(0), 8.9], [monaco(0), 14.6]] },
      // Cars from the pits keep right of this one until they are round Sainte Dévote.
      { points: [[monaco(6), 6], [monaco(16), 4], [monaco(30), 2.6], [monaco(50), 2], [monaco(140), 1.8], [monaco(154), 1.6]], yellow: true },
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
