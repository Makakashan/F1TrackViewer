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
      { atM: -206, inner: 13.6, outer: 18.2 },
      { atM: -204, inner: 13.6, outer: 24.6 },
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
    garages: { offsetM: 24.8, rows: [{ fromM: -108, toM: 189, teams: 10 }], apronFromM: -206 },
    wall: { fromM: -212, toM: 238 },
    limit: [-212, 208],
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
    limit: [monaco(-289), monaco(0)],
    lines: [
      // Where the speed limit starts and ends.
      { points: [[monaco(-289), 31], [monaco(-290), 41]] },
      { points: [[monaco(0), 8.9], [monaco(0), 14.6]] },
      // Cars from the pits keep right of this one until they are round Sainte Dévote.
      { points: [[monaco(6), 6], [monaco(16), 4], [monaco(30), 2.6], [monaco(50), 2], [monaco(140), 1.8], [monaco(154), 1.6]], color: "#f0c419" },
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
  // Metres off satellite imagery of April and June 2025. Whose garages are whose, off the FIA's own drawing:
  // fia.com, 2025 British Grand Prix, Event Notes, "Circuit Map, Pit Lane Drawing".
  "gb-1948": {
    lane: [
      { atM: -133, inner: 26.9, outer: 31.3 },
      { atM: -127, inner: 25.95, outer: 31.9 },
      { atM: -122, inner: 25.5, outer: 33 },
      { atM: -113, inner: 25.05, outer: 34.8 },
      { atM: -69, inner: 23.7, outer: 33.3 },
      { atM: -19, inner: 22, outer: 31.5 },
      { atM: 31, inner: 19.5, outer: 29.7 },
      { atM: 91, inner: 16.5, outer: 27.8 },
      { atM: 131, inner: 15.5, outer: 26.5 },
      { atM: 171, inner: 14.5, outer: 25.2 },
      { atM: 211, inner: 13.2, outer: 23.9 },
      // It narrows past the last garage, still under the roof.
      { atM: 226, inner: 12.9, outer: 23.5 },
      { atM: 226.1, inner: 12.91, outer: 20.62 },
      { atM: 233, inner: 13.02, outer: 19.88 },
      { atM: 237.5, inner: 13.2, outer: 19.39 },
      { atM: 241, inner: 13.49, outer: 19.06 },
      { atM: 244.5, inner: 14, outer: 18.99 },
      { atM: 248, inner: 14.75, outer: 19.39 },
      { atM: 252, inner: 15.86, outer: 20.39 },
      { atM: 256, inner: 17.13, outer: 21.75 },
      { atM: 260, inner: 18.57, outer: 23.41 },
      { atM: 264, inner: 20.1, outer: 25.22 },
      { atM: 268, inner: 21.6, outer: 26.99 },
      { atM: 272, inner: 23.28, outer: 28.98 },
      { atM: 276, inner: 24.32, outer: 29.97 },
      { atM: 280, inner: 25.34, outer: 30.96 },
      { atM: 284, inner: 26.2, outer: 31.77 },
      { atM: 288, inner: 26.95, outer: 32.45 },
      { atM: 292, inner: 27.62, outer: 33.07 },
      { atM: 296, inner: 28.22, outer: 33.6 },
      { atM: 300, inner: 28.68, outer: 34 },
      { atM: 304, inner: 29.06, outer: 34.32 },
      { atM: 308, inner: 29.43, outer: 34.62 },
      { atM: 312, inner: 29.74, outer: 34.85 },
      { atM: 316, inner: 29.98, outer: 35.02 },
      { atM: 320, inner: 30.17, outer: 35.13 },
      { atM: 324, inner: 30.32, outer: 35.19 },
      { atM: 328, inner: 30.41, outer: 35.2 },
      { atM: 332, inner: 30.42, outer: 35.14 },
      { atM: 336, inner: 30.35, outer: 35.01 },
      { atM: 340, inner: 30.18, outer: 34.8 },
      { atM: 344, inner: 29.92, outer: 34.52 },
      { atM: 348, inner: 29.58, outer: 34.17 },
      { atM: 352, inner: 29.15, outer: 33.74 },
      { atM: 356, inner: 28.64, outer: 33.24 },
      { atM: 360, inner: 28.02, outer: 32.63 },
      { atM: 364, inner: 27.32, outer: 31.95 },
      { atM: 368, inner: 26.57, outer: 31.2 },
      { atM: 372, inner: 25.78, outer: 30.42 },
      { atM: 376, inner: 24.99, outer: 29.63 },
      { atM: 380, inner: 24.16, outer: 28.82 },
      { atM: 384, inner: 23.29, outer: 27.95 },
      { atM: 388, inner: 22.38, outer: 27.11 },
      { atM: 392, inner: 21.54, outer: 26.11 },
      { atM: 396, inner: 20.49, outer: 25.17 },
      { atM: 400, inner: 19.55, outer: 24.25 },
      { atM: 404, inner: 18.63, outer: 23.34 },
      { atM: 408, inner: 17.69, outer: 22.4 },
      { atM: 412, inner: 16.75, outer: 21.45 },
      { atM: 416, inner: 15.81, outer: 20.5 },
      { atM: 420, inner: 14.86, outer: 19.54 },
      { atM: 424, inner: 13.92, outer: 18.6 },
      { atM: 428, inner: 12.99, outer: 17.66 },
      { atM: 432, inner: 12.04, outer: 16.73 },
      { atM: 436, inner: 11.1, outer: 15.8 },
      { atM: 440, inner: 10.16, outer: 14.88 },
      { atM: 444, inner: 9.22, outer: 13.96 },
      { atM: 448, inner: 8.2, outer: 13.06 },
      { atM: 451.5, inner: 7.2, outer: 12.27 },
      { atM: 452, inner: null, outer: 12.16 },
      { atM: 456, inner: null, outer: 11.24 },
      { atM: 460, inner: null, outer: 10.38 },
      { atM: 464, inner: null, outer: 9.61 },
      { atM: 468, inner: null, outer: 8.89 },
      { atM: 472, inner: null, outer: 8.28 },
      { atM: 476, inner: null, outer: 7.81 },
      { atM: 480, inner: null, outer: 7.5 },
      { atM: 486, inner: null, outer: 7.28 },
      { atM: 491, inner: null, outer: null },
    ],
    roundM: 1,
    // Straight on at Vale and behind Club, in a road of its own up to the building.
    entry: {
      points: [
        [-704, 5.34], [-700.5, 5.4], [-697, 5.6, -0.03], [-690, 6.3, -0.02], [-682.2, 7.59, 0.01],
        [-669.5, 9.83, 0.01], [-655.7, 12.25, -0.06], [-641.6, 14.38, -0.16], [-627.9, 16.98, -0.26],
        [-614.1, 19.8, -0.41], [-600.1, 22.34, -0.46], [-586.1, 24.64, -0.44], [-572.2, 26.76, -0.41],
        [-558.1, 28.67, -0.41], [-543.7, 30.16, -0.39], [-529.9, 30.8, -0.4], [-515.7, 30.83, -0.42],
        [-502, 30.6, -0.48], [-494, 31.52, -0.59], [-488.8, 35.4, -0.67], [-484.8, 42.47, -0.74],
        [-482, 51.63, -0.87], [-479.7, 62.15, -0.96], [-477.9, 73.54, -1], [-476.6, 85.55, -1],
        [-475.6, 98.04, -1], [-475.1, 104.44, -1.06], [-474.7, 110.93, -1.11], [-170.5, 77.6, 0.25],
        [-169.6, 72.91, 0.25], [-168.2, 66.22, 0.16], [-166.5, 59.58, 0.08], [-164, 52.9],
        [-158.9, 44.46, -0.08], [-153.3, 38.58, -0.15], [-149.4, 35.51, -0.1], [-144.5, 32.77, -0.05],
        [-139.8, 30.77], [-134.6, 29.3], [-127.8, 28.6],
      ],
      widthM: 4.4,
      mouth: [-703, -669.5],
      open: true,
    },
    // The building stands at an angle to the road: 41 doors, of which the FIA and Pirelli have those between the rows.
    garages: {
      offsetM: [[-133, 35.4], [-109, 34.5], [31, 29.5], [240, 22.7]],
      baysPerTeam: 3,
      rows: [
        { fromM: -65, toM: 7, teams: 3 },
        { fromM: 20, toM: 92, teams: 3 },
        { fromM: 97, toM: 145, teams: 2 },
        { fromM: 166, toM: 214, teams: 2 },
      ],
    },
    wall: { fromM: -124, toM: 251, clearanceM: 2.3 },
    grassIsland: true,
    limit: [-479.5, 245.4],
    lines: [
      // Entry: broken where cars cross it, then the safety car line.
      { points: [[-694, 7.33], [-684, 7.11], [-676, 6.96], [-670, 6.97]], dashM: 1 },
      { points: [[-669.5, 7.1], [-669.5, 12]] },
      // The nose between the two is hatched.
      { points: [[-667, 7.1], [-667, 7.6]] },
      { points: [[-665.5, 7.1], [-665.5, 7.9]] },
      { points: [[-664, 7.1], [-664, 8.1]] },
      { points: [[-662.5, 7.1], [-662.5, 8.4]] },
      // Where the speed limit begins, on the road at Vale, and where it ends.
      { points: [[-479.9, 64.72, -0.95], [-479.2, 61.33]] },
      { points: [[245.4, 14], [245.4, 18.4]] },
      // Exit: cars from the pits keep right of this one, up to the second safety car line.
      { points: [[388, 22.5], [388, 27]] },
      { points: [[392, 21.7], [392, 26]] },
      {
        points: [
          [451.5, 7.3], [456, 6.42], [461, 5.45], [466, 4.55], [471, 3.79], [476, 3.14],
          [481, 2.63], [486, 2.37], [491, 2.3], [506.5, 2.25],
        ],
      },
      { points: [[506.5, 2.15], [506.5, 3.1]] },
      { points: [[506.5, 4.2], [506.5, 5.2]] },
      { points: [[506.5, 6.2], [506.5, 7.2]] },
      { points: [[-131.5, 26.8], [-131.5, 31.3]] },
      // The old pits at Copse still have their way out.
      {
        points: [
          [3067, 7.3], [3070, 6.94], [3074, 6.38], [3078, 5.77], [3082, 5.15], [3086, 4.55], [3090, 3.99], [3094, 3.51],
          [3098, 3.11], [3102, 2.81], [3106, 2.59], [3110, 2.44], [3114, 2.37], [3118, 2.34], [3122, 2.36], [3126, 2.41],
          [3132, 2.53], [3144, 2.82], [3156, 3.08], [3168, 3.17], [3180, 3.09], [3192, 2.9], [3204, 2.72], [3216, 2.63],
          [3240, 2.6], [3273.6, 2.7],
        ],
      },
      { points: [[3273.6, 2.7], [3273.6, 3.6]] },
      { points: [[3273.6, 4.4], [3273.6, 5.3]] },
      { points: [[3273.6, 6.1], [3273.6, 7]] },
    ],
    finish: { atM: -131.5, fromM: -7, toM: 7 },
    // A dark truss that spans the road and the grass, its lights over the middle.
    gantry: {
      atM: 19.8,
      fromM: -14,
      toM: 19,
      color: "#3a3d42",
      banner: { on: "truss", text: "QATAR AIRWAYS BRITISH GRAND PRIX", cloth: "#1c1d21", ink: "#f4f4f2" },
    },
    grid: { poleSide: -1, boxes: 31, setbackM: 2.7 },
  },
  // Metres off the aerial picture of 2026. Whose garages are whose, off the FIA's own drawing:
  // fia.com, 2025 Dutch Grand Prix, Event Notes, "Pit Lane Drawing".
  "nl-1948": {
    lane: [
      { atM: -206, inner: null, outer: null },
      { atM: -197, inner: null, outer: 7.2 },
      { atM: -182, inner: null, outer: 8.2 },
      { atM: -172, inner: null, outer: 9.2 },
      { atM: -162, inner: null, outer: 10.7 },
      { atM: -152, inner: null, outer: 11.2 },
      { atM: -149, inner: 6.4, outer: 11.53 },
      { atM: -142, inner: 7.52, outer: 12.3 },
      { atM: -132, inner: 9.11, outer: 13.75 },
      { atM: -122, inner: 10.71, outer: 15.7 },
      { atM: -112, inner: 12.3, outer: 17.5 },
      { atM: -102, inner: 13.8, outer: 18.8 },
      { atM: -92, inner: 14.25, outer: 19.4 },
      { atM: -87, inner: 14, outer: 19.1 },
      { atM: -82, inner: 13.3, outer: 18.8 },
      { atM: -72, inner: 11.9, outer: 17.5 },
      { atM: -62, inner: 10.7, outer: 16 },
      { atM: -52, inner: 9.8, outer: 14.8 },
      { atM: -42, inner: 9.55, outer: 14.3 },
      { atM: -32, inner: 9.48, outer: 14 },
      { atM: -22, inner: 9.4, outer: 13.9 },
      { atM: -2, inner: 9.31, outer: 13.7 },
      { atM: 0, inner: 9.3, outer: 13.7 },
      { atM: 11, inner: 9.25, outer: 13.7 },
      { atM: 12, inner: 9.25, outer: 20.3 },
      { atM: 120, inner: 8.8, outer: 20.3 },
      { atM: 237, inner: 8.41, outer: 20.3 },
      { atM: 238, inner: 8.41, outer: 12.2 },
      { atM: 240, inner: 8.4, outer: 12.22 },
      { atM: 250, inner: 8.35, outer: 12.3 },
      { atM: 260, inner: 8.3, outer: 12.5 },
      { atM: 290, inner: 8.4, outer: 12.69 },
      { atM: 300, inner: 8.65, outer: 12.75 },
      { atM: 310, inner: 8.9, outer: 13.47 },
      { atM: 320, inner: 9.43, outer: 14.2 },
      { atM: 325, inner: 9.7, outer: 14.27 },
      { atM: 340, inner: 10.1, outer: 14.5 },
      { atM: 360, inner: 10.1, outer: 14.5 },
      { atM: 380, inner: 9.3, outer: 13.9 },
      { atM: 400, inner: 8.6, outer: 13.2 },
      { atM: 410, inner: 7.75, outer: 12.65 },
      { atM: 420, inner: 6.8, outer: 12.1 },
      { atM: 428, inner: 6.4, outer: 11.66 },
      { atM: 440, inner: null, outer: 11 },
      { atM: 460, inner: null, outer: 9.8 },
      { atM: 470, inner: null, outer: 9.2 },
      { atM: 480, inner: null, outer: 7.9 },
      { atM: 490, inner: null, outer: 6.9 },
      { atM: 500, inner: null, outer: null },
    ],
    roundM: 3,
    // Three doors a team. The first three are the FIA's, one by Mercedes FOM's, and the stairs stand before Williams's.
    garages: {
      offsetM: 22.7,
      baysPerTeam: 3,
      apronFromM: 12,
      rows: [
        { fromM: 38.1, toM: 102.4, teams: 4 },
        { fromM: 107.7, toM: 172.0, teams: 4 },
        { fromM: 180.0, toM: 212.1, teams: 2 },
      ],
    },
    wall: { fromM: -52, toM: 240, clearanceM: 0.9 },
    islandPaint: "#56525c",
    limit: [-29, 239],
    lines: [
      // Entry: the line that keeps the rest out, the broken one cars cross, and the first safety car line.
      { points: [[-206, 1.05], [-195, 2.1], [-167, 4.6], [-161, 5.4], [-149, 6.3]] },
      { points: [[-197, 6.3], [-150, 6.3]], dashM: 1 },
      { points: [[-149, -6.4], [-149, 11.2]] },
      { points: [[-61.5, -6.2], [-61.5, 6.2]] },
      // Where the speed limit starts and ends.
      { points: [[-29, 9.4], [-29, 13.9]] },
      { points: [[239, 8.4], [239, 12.2]] },
      { points: [[387, 9.1], [387, 13.6]] },
      // Exit: the same pair the other way round, up to the second safety car line.
      { points: [[428, 6.3], [445, 5.9], [464, 5], [480, 3.5], [500, 1.75], [505, 1.7]] },
      { points: [[448, 6.2], [464, 6.7], [474, 6.3], [500, 6.3]], dashM: 1 },
      { points: [[505, -6.2], [505, 6.2]] },
      // The colours painted along the garages' side of the fast lane.
      { points: [[22, 12.93], [120, 12.52], [222, 12.18]], color: "#cf4436" },
      { points: [[22, 13.10], [120, 12.69], [222, 12.35]], color: "#f2f4f7" },
      { points: [[22, 13.27], [120, 12.86], [222, 12.52]], color: "#3a5a92" },
      { points: [[22, 13.44], [120, 13.03], [222, 12.69]], color: "#e98a45" },
    ],
    finish: { atM: 0, fromM: -6.2, toM: 6.2 },
    // 31 m past the start line on three years' pictures, one foot behind the rail and the other behind the pit wall.
    gantry: {
      atM: 87.3,
      fromM: -14,
      toM: 8.55,
      color: "#1f8f3c",
      banner: { on: "portal", text: "Heineken", cloth: "#1f8f3c", ink: "#f4f4f2", letterM: 1.6, tail: { text: "0.0", cloth: "#1f4fb0", star: "#d8232a" } },
    },
    // As many as are painted. The front box is on the left.
    grid: { poleSide: -1, boxes: 36, setbackM: 2.2 },
  },
  // Metres off satellite imagery of 24 September 2025. The garages and the gantry are off the FIA's red zone plan:
  // fia.com, 2024 Qatar Grand Prix, Event Notes, "Circuit Map, Pit Lane and Red Zone".
  "qa-2004": {
    lane: [
      { atM: -564, inner: null, outer: null },
      { atM: -541, inner: null, outer: 10.2 },
      { atM: -520, inner: null, outer: 14.2 },
      { atM: -510, inner: null, outer: 16.2 },
      { atM: -509, inner: 6.4, outer: 16.4 },
      { atM: -492, inner: 10, outer: 16.7 },
      { atM: -481, inner: 12, outer: 16.9 },
      { atM: -470, inner: 12.7, outer: 17 },
      { atM: -297, inner: 12.7, outer: 17.1 },
      { atM: -291, inner: 12.7, outer: 16.3 },
      { atM: -206, inner: 12.7, outer: 16.3 },
      { atM: -205, inner: 12.7, outer: 26.6 },
      { atM: 45, inner: 12.7, outer: 26.6 },
      { atM: 46, inner: 12.7, outer: 16.3 },
      { atM: 110, inner: 12.7, outer: 16.4 },
      { atM: 120, inner: 12.7, outer: 17.1 },
      { atM: 194, inner: 12.7, outer: 17.1 },
      { atM: 210, inner: 9.9, outer: 17.1 },
      { atM: 225, inner: 7.1, outer: 17.1 },
      { atM: 226, inner: null, outer: 17.1 },
      { atM: 239, inner: null, outer: 16.6 },
      { atM: 258, inner: null, outer: 11.9 },
      { atM: 277, inner: null, outer: null },
    ],
    // Three doors each of the fifty; the ones between are shared, or the FIA's and FOM's.
    garages: {
      offsetM: 29.1,
      baysPerTeam: 3,
      rows: [
        { fromM: -201.7, toM: -181.5, teams: 1 },
        { fromM: -174.7, toM: -154.5, teams: 1 },
        { fromM: -154.5, toM: -134.3, teams: 1 },
        { fromM: -127.5, toM: -107.3, teams: 1 },
        { fromM: -107.3, toM: -84.2, teams: 1 },
        { fromM: -70.7, toM: -50.5, teams: 1 },
        { fromM: -50.5, toM: -30.3, teams: 1 },
        { fromM: -23.5, toM: -3.3, teams: 1 },
        { fromM: -3.3, toM: 17.0, teams: 1 },
        { fromM: 17.0, toM: 37.2, teams: 1 },
      ],
    },
    wall: { fromM: -402, toM: 183, clearanceM: 2.8, color: "#6b1d45" },
    islandPaint: "#7d2f38",
    band: {
      fromM: -480.5,
      toM: 262,
      nearM: -6.85,
      farM: -12.9,
      borderM: 1.05,
      colors: { border: "#bdbbda", field: "#3e6cab", light: "#86bde8", deep: "#2f5796" },
      pitchM: 8.82,
      barsM: [136.9, 188.5, 240.5],
    },
    limit: [-431, 139],
    lines: [
      // Entry: the first safety car line, and the line that keeps the rest out.
      { points: [[-583, -6], [-583, 6]] },
      { points: [[-579, 0.4], [-529, 0.4], [-520, 2.8], [-509, 6.2]] },
      // Where the speed limit starts and ends.
      { points: [[-431, 12.7], [-431, 25.5]] },
      { points: [[-365, 12.7], [-365, 16.9]] },
      { points: [[139, 12.7], [139, 27.6]] },
      // Exit: cars from the pits keep right of this one, up to the second safety car line.
      { points: [[226, 6.9], [259, 1.2], [368, 1.2]] },
      { points: [[368, 1.2], [368, 6.9]] },
      { points: [[-313, -6.8], [-313, 6.8]] },
    ],
    // Races end 272 m before the start line: 57 laps are that much short of 57 times its length.
    finish: { atM: -272, fromM: -6.8, toM: 6.8 },
    // tilke.de, "Lusail race track Qatar": the beam in the airline's colours.
    gantry: {
      atM: 26.8,
      fromM: -20.2,
      toM: 11.4,
      color: "#3a3d42",
      banner: { on: "truss", text: "QATAR AIRWAYS", cloth: "#6b1436", ink: "#f4f4f2" },
    },
    grid: { poleSide: -1, boxes: 26, setbackM: 2.1 },
  },
  // Metres off the aerial picture of 5 November 2025. The garages are off the FIA's own plan, scaled by its two lines:
  // fia.com, 2024 United States Grand Prix, Event Notes, "Circuit Map, Pit Lane Drawing and Red Zones".
  "us-2012": {
    isLeft: true,
    lane: [
      { atM: -93, inner: 12.9, outer: 19.8 },
      { atM: -88, inner: 12.9, outer: 18.4 },
      { atM: -83, inner: 12.9, outer: 17 },
      { atM: -75, inner: 12.9, outer: 16.3 },
      { atM: -24, inner: 12.9, outer: 16.2 },
      { atM: -23, inner: 12.9, outer: 29.6 },
      { atM: 358, inner: 12.9, outer: 29.6 },
      { atM: 359, inner: 12.9, outer: 19.7 },
      { atM: 375, inner: 12.7, outer: 18.7 },
      { atM: 390, inner: 12.4, outer: 17.6 },
      { atM: 400, inner: 12.2, outer: 17 },
      { atM: 420, inner: 11.4, outer: 15.6 },
      { atM: 440, inner: 10, outer: 14.2 },
      { atM: 450, inner: 8.8, outer: 13.5 },
      { atM: 460, inner: 7.6, outer: 13 },
      { atM: 465, inner: null, outer: 12.8 },
      { atM: 480, inner: null, outer: 12.7 },
      { atM: 562, inner: null, outer: 12.8 },
      { atM: 570, inner: null, outer: 11.8 },
      { atM: 577, inner: null, outer: null },
    ],
    roundM: 3,
    // Its road leaves the back of the last corner, falls away inside it and comes out beside the straight.
    entry: {
      open: true,
      mouth: [-228, -200],
      widthM: 7.4,
      points: [
        [-231.6, 9.4, -0.1], [-222.6, 10, -0.2], [-217.1, 11.4, -0.25], [-212.1, 13.4, -0.3], [-206.6, 17.5, -0.28],
        [-123.6, 38.8, -2.51], [-119.6, 31.9, -2], [-114.6, 25.7, -1.5], [-107.1, 20.1, -1.03], [-100.1, 17.5, -0.6], [-95.6, 16.4, -0.3], [-90.6, 15.8, 0],
      ],
    },
    // Three garages a team, in sixes with the stairs between. The first three and the last are the FIA's and FOM's.
    garages: {
      offsetM: 33.4,
      baysPerTeam: 3,
      apronFromM: -23,
      rows: [
        { fromM: 57.8, toM: 79.2, teams: 1 },
        { fromM: 89.3, toM: 130.9, teams: 2 },
        { fromM: 140.3, toM: 182.6, teams: 2 },
        { fromM: 192, toM: 233.2, teams: 2 },
        { fromM: 243.7, toM: 284.9, teams: 2 },
        { fromM: 295.5, toM: 315.8, teams: 1 },
      ],
    },
    wall: { fromM: -93, toM: 425, clearanceM: 2.6 },
    islandPaint: "#ce5549",
    limit: [-92.5, 369],
    lines: [
      // Entry: the broken line cars cross, the far edge, and the first safety car line.
      { points: [[-403, 7.1], [-231, 7.1]], dashM: 1 },
      { points: [[-403, 7.1], [-393, 7.9], [-383, 9.2], [-373, 10.9], [-363, 11.8], [-353, 12], [-231, 12]] },
      { points: [[-229.5, -7], [-229.5, 12]] },
      { points: [[-111.5, -7.3], [-111.5, 7.3]] },
      { points: [[-57.5, -7.3], [-57.5, 7.3]] },
      // Where the speed limit starts and ends.
      { points: [[-92.5, 12.9], [-92.5, 19.8]] },
      { points: [[-47, 12.9], [-47, 16.1]] },
      { points: [[-23.5, 12.9], [-23.5, 20]] },
      { points: [[320, 16.4], [369, 16.4]] },
      { points: [[369, 12.7], [369, 19.1]] },
      { points: [[389, 12.4], [389, 17.7]] },
      // Exit: the solid line that keeps the two apart as far as the second safety car line.
      { points: [[465, 7.3], [480, 6.9], [561, 6.9]] },
      { points: [[561.3, -7], [561.3, 12.8]] },
    ],
    finish: { atM: 0, fromM: -7.4, toM: 7.4 },
    // 24 m past the start line. The board carries the race of 2025 by its title sponsor.
    gantry: {
      atM: 321.4,
      fromM: -10.4,
      toM: 14.6,
      color: "#c3c6ca",
      banner: { on: "truss", text: "MSC CRUISES UNITED STATES GRAND PRIX", cloth: "#14204a", ink: "#f4f4f2" },
    },
    grid: { poleSide: 1, boxes: 40, setbackM: 2 },
  },
  // Measured on satellite pictures of January 2026. Whose garages are whose, off the FIA's own drawing:
  // fia.com, 2024 Saudi Arabian Grand Prix, Event Notes, "Pit Lane Drawing V2".
  "sa-2021": {
    isLeft: true,
    lane: [
      { atM: -261, inner: null, outer: null },
      { atM: -252, inner: null, outer: 8.6 },
      { atM: -244, inner: null, outer: 9.6 },
      { atM: -226, inner: null, outer: 10.2 },
      { atM: -214, inner: null, outer: 10.9 },
      { atM: -206, inner: 6, outer: 11.6 },
      { atM: -190, inner: 7.4, outer: 13.1 },
      { atM: -176, inner: 8.9, outer: 14.4 },
      { atM: -156, inner: 11.8, outer: 16.6 },
      { atM: -126, inner: 15.8, outer: 20.8 },
      { atM: -106, inner: 18.6, outer: 23.6 },
      { atM: -91, inner: 20.8, outer: 26 },
      { atM: -81, inner: 21.8, outer: 27.4 },
      { atM: -71, inner: 21.5, outer: 27.6 },
      { atM: -64, inner: 20, outer: 26.8 },
      { atM: -56, inner: 17, outer: 23.8 },
      { atM: -46, inner: 13, outer: 18.6 },
      { atM: -36, inner: 11, outer: 15.2 },
      { atM: -26, inner: 10.3, outer: 14 },
      { atM: -14, inner: 10.2, outer: 14 },
      { atM: -10, inner: 10.2, outer: 15.5 },
      { atM: -2, inner: 10.2, outer: 15.5 },
      { atM: -1, inner: 10.2, outer: 21 },
      { atM: 283, inner: 10.2, outer: 21 },
      { atM: 284, inner: 10.2, outer: 15.6 },
      { atM: 470, inner: 10, outer: 15.4 },
    ],
    roundM: 3,
    // Round the back of the painted island inside turn 1, and in again before turn 2.
    exit: {
      open: true,
      points: [
        [470, 12.8], [474, 13.7], [478, 15.2], [482, 17.4], [486, 19.9], [490, 23.1], [494, 26.8], [498, 30.5],
        [503, 32.9], [508, 31.7], [514, 29.9], [520, 30.1], [526, 32.7], [531, 36.8], [536, 35.8], [540, 29.1],
        [544, 22.4], [548, 16.8], [552, 12.5], [556, 9.5], [560, 7.4], [565, 5.7], [571, 4.3], [577, 3.3],
      ],
      widthM: 5.4,
    },
    // Four garages a team. The first five are the FIA's and FOM's; the way through the building parts the teams four and six.
    garages: {
      offsetM: 22,
      apronFromM: -1,
      rows: [
        { fromM: 49.8, toM: 137.1, teams: 4 },
        { fromM: 152.2, toM: 283, teams: 6 },
      ],
    },
    wall: { fromM: -66, toM: 470, clearanceM: 1.2 },
    islandPaint: "#d8315f",
    limit: [-25, 312],
    lines: [
      // Entry: the broken line cars cross, the solid one that keeps the two apart, and the first safety car line.
      { points: [[-252, 6], [-228, 5.8], [-216, 5.6]], dashM: 1 },
      { points: [[-290, 1.6], [-256, 2.6], [-216, 5.2], [-206, 5.8]] },
      { points: [[-216, -5.6], [-216, 10.8]] },
      // Where the speed limit starts and ends.
      { points: [[-25, 10.3], [-25, 14]] },
      { points: [[0, 10.2], [0, 14]] },
      { points: [[312, 10.2], [312, 15.6]] },
      // Exit: the second safety car line.
      { points: [[562.5, -7.6], [562.5, 7.2]] },
    ],
    finish: { atM: 0, fromM: -6.8, toM: 6.8 },
    // 30 m past the start line. Its cloth carries the race of 2025 by its title sponsor.
    gantry: {
      atM: 280,
      fromM: -8.6,
      toM: 12.8,
      color: "#c3c6ca",
      banner: { on: "truss", text: "STC SAUDI ARABIAN GRAND PRIX", cloth: "#4a1b8c", ink: "#f4f4f2" },
    },
    grid: { poleSide: 1, boxes: 28, setbackM: 2 },
  },
  // Measured on Montréal's aerial picture and a satellite one of May 2025. Whose garages are whose, off the FIA's own drawing:
  // fia.com, 2024 Canadian Grand Prix, Event Notes, "Circuit Map, Pit Lane Drawing and Red Zones".
  "ca-1978": {
    isLeft: true,
    lane: [
      { atM: -304, inner: 11.6, outer: 19 },
      { atM: -299, inner: 10.6, outer: 20 },
      { atM: -292, inner: 10.4, outer: 20.8 },
      { atM: 6, inner: 10.4, outer: 20.8 },
      { atM: 12, inner: 10.4, outer: 18.4 },
      { atM: 40, inner: 10.2, outer: 17 },
      { atM: 80, inner: 9.8, outer: 16.6 },
    ],
    roundM: 3,
    // Straight on where the lap turns into the last chicane, then in between the paddock and the pit wall.
    entry: {
      open: true,
      points: [
        [-464.2, 0.7, 0.09], [-455.8, 1.3, 0.11], [-449.4, 5, 0.12], [-445.8, 11.4, 0.12], [-443.6, 18.8, 0.08], [-442.3, 26.5, 0.02],
        [-394.8, 34.1, 0.17], [-386.9, 33.9, 0.14], [-377.6, 33.8, 0.2], [-368.4, 33.6, 0.14], [-360.1, 33.4, 0.2], [-352.4, 33, 0.17],
        [-342.6, 32.1, 0.16], [-334.8, 29.7, 0.09], [-327.3, 26.1, 0], [-319.3, 21.5, 0], [-311.9, 17, 0], [-304, 14.2, 0],
      ],
      widthM: 6,
      mouth: [-470, -438],
    },
    // Behind the grass inside turn 1, and in again on the way through turn 2.
    exit: {
      open: true,
      points: [
        [80, 13.2, 0.18], [93.3, 13.7, 0.27], [101.7, 14.5, 0.32], [110.1, 15.5, 0.36], [118.7, 16.7, 0.39], [127.1, 18, 0.37],
        [135.6, 19.7, 0.35], [144.2, 21.6, 0.34], [151.3, 24.1, 0.31], [160.6, 26.9, 0.29], [168.9, 29.6, 0.26], [176.9, 32.4, 0.25],
        [186.8, 35.1, 0.22], [193.9, 37.6, 0.21], [201.9, 40.3, 0.18], [209.9, 43, 0.21], [218.9, 45.7, 0.2], [293.4, 46.7, 0.05],
        [298, 39.3, 0.07], [302.7, 31.9, 0.09], [307.2, 24.5, 0.11], [311.5, 17.4, 0.11], [316, 10.6, 0.12], [321.2, 4.9, 0.15],
        [328.3, 1, 0.12], [336.9, 0.4, 0.1],
      ],
      widthM: 7,
    },
    // Forty-three doors: the FIA's and the guests' first, a way through after the thirteenth of the teams'.
    garages: {
      offsetM: 21.2,
      rows: [
        { fromM: -240.1, toM: -153.1, teams: 4 },
        { fromM: -146.4, toM: -12.4, teams: 6 },
      ],
    },
    wall: { fromM: -325, toM: 80, clearanceM: 1 },
    islandPaint: "#8f8a82",
    limit: [-304, 9],
    lines: [
      // Where the speed limit starts and ends.
      { points: [[-304, 11.6], [-304, 19]] },
      { points: [[9, 10.4], [9, 19.4]] },
      // Exit: the broken line first, the solid one that keeps the two apart, and the second safety car line.
      { points: [[84, 7.4], [142, 7.6]], dashM: 1 },
      { points: [[322, 7], [334, 3.4], [345, 0.6], [352, -2.6]] },
    ],
    // On the start line; the lights hang from the steel truss just past it.
    finish: { atM: 0, fromM: -6.9, toM: 6.4 },
    gantry: {
      atM: 9.1,
      fromM: -8.4,
      toM: 9.6,
      color: "#c3c6ca",
      banner: { on: "truss", text: "PIRELLI GRAND PRIX DU CANADA", cloth: "#f2c318", ink: "#c1201f" },
    },
    grid: { poleSide: -1, boxes: 24, setbackM: 16.6 },
  },
  // Measured on the Austrian survey's picture of 2022 (basemap.at) and its laser scan. Whose garages are whose, off the FIA's
  // own drawing: fia.com, 2024 Austrian Grand Prix, Event Notes, "Circuit Map, Pit Lane Drawing and Red Zones".
  "at-1969": {
    lane: [
      { atM: -217, inner: 20.9, outer: 26.4 },
      { atM: -207, inner: 19.4, outer: 25.2 },
      { atM: -197, inner: 17.4, outer: 23.5 },
      { atM: -187, inner: 15.6, outer: 21.2 },
      { atM: -177, inner: 13.4, outer: 18.9 },
      { atM: -167, inner: 11.4, outer: 16.9 },
      { atM: -157, inner: 10.4, outer: 15.7 },
      { atM: -147, inner: 10.3, outer: 15.3 },
      { atM: -77, inner: 10.4, outer: 15.3 },
      { atM: -67, inner: 11.2, outer: 17.2 },
      { atM: -37, inner: 11.4, outer: 17.2 },
      { atM: -35, inner: 11.4, outer: 18.6 },
      { atM: 0, inner: 11.4, outer: 18.6 },
      { atM: 42, inner: 11.4, outer: 20.4 },
      { atM: 44, inner: 11.4, outer: 24 },
      { atM: 238, inner: 11.9, outer: 24 },
      { atM: 240, inner: 11.8, outer: 17.2 },
      { atM: 263, inner: 11.2, outer: 16.9 },
      { atM: 273, inner: 10.8, outer: 16.2 },
      { atM: 283, inner: 9.9, outer: 14.9 },
      { atM: 300, inner: 9.3, outer: 14.6 },
      { atM: 423, inner: 9.3, outer: 14.8 },
      { atM: 431, inner: 9.2, outer: 16.2 },
      // Wider by the first corner, but the lap's own cross-sections meet 17 m in, and the edge would tie a knot there.
      { atM: 439, inner: 10.8, outer: 16.2 },
      { atM: 446, inner: 12.4, outer: 16.2 },
      { atM: 454, inner: 12.8, outer: 16.3 },
      { atM: 462, inner: 12.8, outer: 16.3 },
      { atM: 467, inner: 12, outer: 16.2 },
      { atM: 473, inner: 9.8, outer: 16 },
      { atM: 482, inner: 8, outer: 15.8 },
      { atM: 493, inner: null, outer: 14.3 },
      { atM: 503, inner: null, outer: 13.1 },
      { atM: 523, inner: null, outer: 11.9 },
      { atM: 543, inner: null, outer: 9.6 },
      { atM: 566, inner: null, outer: 6.8 },
      { atM: 570, inner: null, outer: null },
    ],
    roundM: 3,
    // Down behind the pit wall where the straight starts to climb, as much as the garages' floor stays level.
    fall: [
      [-219, 0], [-217, 0.7], [-165, 0.32], [-75, 0.33], [-45, 0.57], [-30, 0.6], [0, 0.37], [165, 0.43],
      [195, 0.74], [240, 1.62], [255, 1.75], [270, 1.49], [300, 0.7], [315, 0.5], [375, 0.41], [420, 0.47],
      [435, 0.22], [450, 0.63], [465, 1.67], [480, 0.85], [495, 0.47], [510, 0.35], [570, 0.14],
    ],
    // Straight on where the lap turns in from the last corner but one, and round inside both.
    entry: {
      open: true,
      points: [
        [-481, 5, -0.17], [-470, 5.9, -0.25], [-462, 6.8, -0.2], [-454, 8, -0.28], [-447, 9.4, -0.32], [-437.5, 10.5, -0.36],
        [-427.5, 12.8, -0.49], [-418, 15.7, -0.72], [-408.5, 18.5, -1.18], [-399, 21.3, -1.71], [-389, 24.1, -2.1], [-379.5, 26.9, -2.55],
        [-370, 29.7, -3], [-360.5, 32.9, -3.48], [-351.5, 37.4, -4.08], [-290, 38.8, -1.48], [-279.5, 34.3, -1.71], [-269, 30.5, -1.63],
        [-258.5, 27.6, -1.46], [-247.5, 25.9, -1.23], [-236.5, 24.9, -0.95], [-226, 23.9, -0.78], [-217, 23.6, -0.04],
      ],
      widthM: 5.4,
      mouth: [-486, -420],
    },
    // Four doors of the FIA's and a way through come first; another way through parts the teams.
    garages: {
      offsetM: 23.8,
      baysPerTeam: 3,
      rows: [
        { fromM: 70.7, toM: 151.1, teams: 5 },
        { fromM: 156.8, toM: 237.2, teams: 5 },
      ],
    },
    wall: { fromM: -157, toM: 431, clearanceM: 2.7, color: "#c4c0b8" },
    islandPaint: "#8b8c8d",
    limit: [-75.6, 282.4],
    lines: [
      // Entry: the broken line cars cross, the solid one that keeps the rest out, and the first safety car line.
      { points: [[-472, 6.1], [-436, 6.1]], dashM: 1 },
      { points: [[-506, -1.6], [-484, -2], [-465, -1], [-447, 1.4], [-432, 6.1]] },
      { points: [[-432.3, -6.4], [-432.3, 16.4]] },
      // Where the speed limit starts and ends.
      { points: [[-75.6, 10.5], [-75.6, 15.2]] },
      { points: [[282.4, 10], [282.4, 14.8]] },
      // Exit: the solid line that keeps the two apart, and the second safety car line.
      { points: [[493, 7], [503, 6.9], [523, 5.4], [543, 3.6], [566.5, 0.7]] },
      { points: [[567, -6.6], [567, 5.7]] },
    ],
    boxes: { fromM: 28, toM: 243, nearM: 15, farM: 17.4, pitchM: 10.5, colors: ["#1fa35c", "#2f86c9"] },
    // Races end where laps are timed, a hundred and twenty metres before the line they start on.
    finish: { atM: 0, fromM: -6.4, toM: 6.2 },
    gantry: {
      atM: 146.7,
      fromM: -11.6,
      toM: 9.7,
      color: "#dfe2e5",
      banner: { on: "frame", text: "MSC CRUISES    MSC CRUISES    MSC CRUISES", cloth: "#1d2447", ink: "#f4f4f2", letterM: 1 },
    },
    grid: { poleSide: -1, boxes: 34, setbackM: 2 },
  },
  // Measured on Wallonia's aerial pictures of 2024 and 2025 (geoportail.wallonie.be) and its laser scan. Whose garages are
  // whose, off the FIA's own drawing: fia.com, 2024 Belgian Grand Prix, Event Notes, "Circuit Map, Pit Lane Drawing and Red Zones".
  "be-1925": {
    lane: [
      { atM: -25, inner: 12.8, outer: 17.4 },
      { atM: -20, inner: 12.8, outer: 24.8 },
      { atM: 272, inner: 12.8, outer: 24.8 },
      { atM: 280, inner: 12.8, outer: 24.4 },
      { atM: 290, inner: 12.8, outer: 22.4 },
      { atM: 300, inner: 12.8, outer: 20.2 },
      { atM: 305, inner: 12.8, outer: 19.2 },
    ],
    roundM: 3,
    // How far under its place beside the road it lies.
    fall: [
      [-26, 0], [100, 0.01], [265, 1.91], [295, 2.35],
      // The way out carries its own from here.
      [305, 2.35], [306, 0],
    ],
    // Off the outside of the way out of the last chicane, then along the back of its painted run-off.
    entry: {
      open: true,
      points: [
        [-212, 4.2, 0.15], [-207, 5.3, 0.25], [-203, 7, 0.32], [-199, 9.6, 0.36], [-195, 13.2, 0.24], [-191, 17.6, 0.2], [-187, 21.4, 0.2],
        [-183, 23.7, 0.26], [-178, 24.7, 0.24], [-160, 25.1, 0.26], [-140, 26.2, 0.06], [-120, 27.4], [-100, 27.9, 0.21], [-85, 27.6, 0.58],
        [-80, 27.3, 0.77], [-66, 24.5, 1.22], [-53, 21.5, 1.45], [-39, 18.2, 1.5], [-25, 15.1, 1.4],
      ],
      widthM: 5,
      mouth: [-214, -188],
    },
    // Back inside La Source, and onto the road again on its far side.
    exit: {
      open: true,
      points: [
        [305, 15.9, -0.06], [312, 15.4, -2.41], [318, 15.3, -2.42], [324, 15.7, -2.47], [329, 17.1, -2.53], [333, 19.3, -2.54], [336, 21.8, -2.52],
        [339.5, 26.4, -2.61], [449, 21.4, -1.01], [452, 16.3, -0.73], [456.5, 11.4, -0.57], [462, 8, -0.33], [468, 5.9, -0.25], [474, 5.2, -0.18],
      ],
      widthM: 5.8,
    },
    // Eight doors of the FIA's and the guests' come first, and a stairwell parts every six after them.
    garages: {
      offsetM: 24.8,
      baysPerTeam: 3,
      rows: [
        { fromM: 33.9, toM: 72, teams: 2 },
        { fromM: 76, toM: 121, teams: 2 },
        { fromM: 125, toM: 164, teams: 2 },
        { fromM: 168, toM: 206.5, teams: 2 },
        { fromM: 210, toM: 248.5, teams: 2 },
      ],
    },
    wall: { fromM: -26, toM: 305, clearanceM: 3, color: "#c4c0b8" },
    islandPaint: "#4a644c",
    limit: [-27, 300],
    lines: [
      // Entry: the broken line cars cross and the first safety car line.
      { points: [[-208, 6.1], [-199, 6.2]], dashM: 1 },
      { points: [[-198.5, -5.9], [-198.5, 11]] },
      // Where the speed limit starts and ends.
      { points: [[-27, 12.9], [-27, 17.4]] },
      { points: [[281, 12.9], [281, 24]] },
      { points: [[300, 12.9], [300, 20]] },
      // Exit: the solid line that keeps the two apart, and the second safety car line.
      { points: [[456, 8.2], [460, 5.6], [465, 3.6], [470, 2.6], [490, 2.1], [512, 1.5]] },
      { points: [[512.3, -6.4], [512.3, 6.4]] },
    ],
    // Races end where laps are timed, a hundred and twenty-two metres before the line they start on.
    finish: { atM: 0, fromM: -7.1, toM: 7.1 },
    gantry: {
      atM: 144,
      fromM: -11,
      toM: 10.4,
      color: "#dfe2e5",
      banner: { on: "truss", text: "MOËT & CHANDON BELGIAN GRAND PRIX", cloth: "#a5182c", ink: "#f4f4f2" },
    },
    grid: { poleSide: 1, boxes: 30, setbackM: 2 },
  },
};
