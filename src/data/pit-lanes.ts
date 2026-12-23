import type { PitLane } from "@/lib/track/pit-lane";

/**
 * Pit lanes, by circuit. The lane follows OSM's way and the garages OSM's building; widths,
 * lines and the entry and exit were measured on satellite imagery, where OSM is schematic.
 */
export const PIT_LANES: Record<string, PitLane> = {
  // OSM way 187123422, garages way 187123416.
  "bh-2002": {
    lane: [
      { atM: -402, inner: null, outer: null },
      { atM: -386, inner: null, outer: 13.6 },
      { atM: -290, inner: null, outer: 13.8 },
      { atM: -282, inner: 7.5, outer: 14.5 },
      { atM: -254, inner: 11.4, outer: 17 },
      { atM: -224, inner: 13.9, outer: 18.4 },
      { atM: -200, inner: 14.3, outer: 19 },
      { atM: -140, inner: 14.3, outer: 19 },
      { atM: -118, inner: 14.3, outer: 25.9 },
      { atM: 199, inner: 14.3, outer: 25.9 },
      { atM: 215, inner: 14.2, outer: 19 },
      { atM: 235, inner: 13.9, outer: 18.4 },
      { atM: 275, inner: 11.7, outer: 17.4 },
      { atM: 318, inner: 7.5, outer: 13.4 },
      { atM: 330, inner: null, outer: 13.9 },
      { atM: 422, inner: null, outer: 13.9 },
      { atM: 433, inner: null, outer: 9 },
      { atM: 437, inner: null, outer: null },
    ],
    garages: { offsetM: 25.9, rows: [{ fromM: -108, toM: 189, teams: 10 }] },
    wall: { fromM: -212, toM: 238 },
    lines: [
      // Entry: the broken line cars cross, and the solid one that keeps the rest out.
      { points: [[-400, 7.4], [-283, 7.4]], dashM: 1 },
      { points: [[-367, 0.3], [-282, 7.3]] },
      // Exit: the same pair the other way round.
      { points: [[326, 7.4], [391, 7.4]], dashM: 1 },
      { points: [[318, 7.4], [330, 6.7], [350, 4.8], [370, 2.8], [400, 0.1], [504, -0.5]] },
      // The lane's far edge, and four more painted beside it over ground nobody drives on.
      { points: [[318, 13.2], [340, 10.9], [360, 9.1], [380, 8.1], [395, 7.6]] },
      { points: [[326, 13.6], [340, 12], [360, 10.2], [380, 9.2], [400, 8.9], [432, 9.2]] },
      { points: [[338, 13.4], [360, 11.4], [380, 10.4], [400, 10], [428, 10.2]] },
      { points: [[349, 13.5], [360, 12.6], [380, 11.6], [400, 11.2], [425, 11.4]] },
      { points: [[361, 13.7], [380, 12.8], [400, 12.4], [424, 12.6]] },
      // Lines right across: where each solid line starts and ends.
      { points: [[-367, -7.4], [-367, 7.5], [-367, 13.5]] },
      { points: [[-282, -7.4], [-282, 7.5], [-282, 14.3]] },
      { points: [[504, -8.4], [504, 8.4]] },
      // Where the speed limit starts and ends.
      { points: [[-212, 14.2], [-212, 18.6]] },
      { points: [[208, 14.3], [208, 21]] },
      // The finish line goes on across the lane, plain.
      { points: [[-171, 14.2], [-171, 18.6]] },
    ],
    // Some 246 m before the start line. Its squares are in the photograph
    // commons.wikimedia.org/wiki/File:Bahrain_International_Circuit_before_the_F1_race_-_2024.jpg
    finish: { atM: -171, fromM: -7.4, toM: 7.4 },
    // Past the start line: a white truss, one foot behind the grandstand's fence and the other on the pit island.
    gantry: { atM: 107, fromM: -16, toM: 11, color: "#d5d7da" },
    // Counted on the imagery. The front box is on the left, where the racing line is.
    grid: { poleSide: -1, boxes: 35 },
  },
};
