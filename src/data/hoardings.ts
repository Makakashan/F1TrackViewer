import { monaco } from "@/data/pit-lanes";
import type { BuiltGantry } from "@/lib/track/start-finish";

/** Hoardings that stand across the road away from the start line, by circuit. */
export const HOARDINGS: Record<string, ({ atM: number } & BuiltGantry)[]> = {
  "mc-1929": [
    // Past Sainte Dévote, over the road and the way out of the pits. Where it stands and its shape:
    // commons.wikimedia.org/wiki/File:2013_Monaco_Grand_Prix_-_Sunday_(15272209777).jpg, and a set from May 2022.
    {
      atM: monaco(254.8),
      fromM: -6.4,
      toM: 9.2,
      color: "#5d6165",
      banner: { on: "frame", text: "PIRELLI", cloth: "#f7d808", ink: "#d3121c", letterM: 1.5 },
    },
    // At the top of Beau Rivage, by the mouth of Avenue Princesse Alice:
    // commons.wikimedia.org/wiki/File:Circuit_de_Monaco_-_Beau_Rivage_(54763478059).jpg, May 2022, and the 2013 picture of
    // Massenet, File:2013_Monaco_Grand_Prix_-_Sunday.jpg. The bank's three keys are left out.
    {
      atM: monaco(634),
      fromM: -6.4,
      toM: 6.4,
      color: "#5d6165",
      banner: { on: "frame", text: "UBS", cloth: "#f2f2f4", ink: "#d0202b", letterM: 1.5 },
    },
  ],
  // Both stand on the satellite picture of April 2025. The first keeps the sponsor its green is of; the second's words are ours.
  "gb-1948": [
    {
      atM: 5236,
      fromM: -1,
      toM: 24.5,
      color: "#5d6165",
      banner: { on: "arm", text: "ROLEX          ROLEX", cloth: "#0b5a3c", ink: "#d8b75a", letterM: 1.5 },
    },
    {
      atM: 2738,
      fromM: -11,
      toM: 25,
      color: "#5d6165",
      banner: { on: "footbridge", text: "SILVERSTONE", cloth: "#22262f", ink: "#f2f2f4", letterM: 1.3 },
    },
  ],
};
