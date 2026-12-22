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
      { atM: 324, inner: null, outer: 12.6 },
      { atM: 340, inner: null, outer: 10.9 },
      { atM: 360, inner: null, outer: 9 },
      { atM: 392, inner: null, outer: null },
    ],
    garages: { fromM: -108, toM: 189, offsetM: 25.9 },
    lines: [
      // Entry: the broken line cars cross, and the solid one that keeps the rest out.
      { points: [[-400, 7.4], [-283, 7.4]], dashM: 1 },
      { points: [[-367, 0.3], [-282, 7.3]] },
      // Exit: the same pair the other way round.
      { points: [[326, 7.4], [391, 7.4]], dashM: 1 },
      { points: [[318, 7.4], [330, 6.7], [350, 4.8], [370, 2.8], [400, 0.1], [504, -0.5]] },
      // Lines right across: where each solid line starts and ends.
      { points: [[-367, -7.4], [-367, 7.5], [-367, 13.5]] },
      { points: [[-282, -7.4], [-282, 7.5], [-282, 14.3]] },
      { points: [[504, -8.4], [504, 8.4]] },
      // Where the speed limit starts and ends.
      { points: [[-212, 14.2], [-212, 18.6]] },
      { points: [[208, 14.3], [208, 21]] },
      // The finish line, 246 m before the start line.
      { points: [[-174, -7.4], [-174, 7.4]] },
    ],
  },
};
