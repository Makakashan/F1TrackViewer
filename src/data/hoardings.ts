import { monaco } from "@/data/pit-lanes";
import type { BuiltGantry } from "@/lib/track/start-finish";

/** `road` puts it over another road than the lap: two points on that one, metres along and across the lap. */
export type Hoarding = { atM: number; road?: [number, number][] } & BuiltGantry;

/** Hoardings that stand across the road away from the start line, by circuit. */
export const HOARDINGS: Record<string, Hoarding[]> = {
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
  // All stand on the satellite picture of April 2025. Two keep the sponsor their green is of; the third's words are ours.
  "gb-1948": [
    // Over the pits' own road, before it turns to the building.
    {
      atM: -169,
      road: [[-167.8, 69.8], [-170.1, 77.3]],
      fromM: -6.8,
      toM: 17.2,
      color: "#5d6165",
      banner: { on: "arm", text: "ROLEX          ROLEX", cloth: "#0b5a3c", ink: "#d8b75a", letterM: 1.5 },
    },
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
  // Every one a mast with an arm out to the far edge, on the satellite picture of September 2025. The race's title sponsor
  // is a fact; which arm carries its name and which the circuit's is ours.
  "qa-2004": [
    { atM: 974, fromM: -21.3, toM: 7, color: "#5d6165", banner: { on: "arm", text: "QATAR AIRWAYS", cloth: "#6b1436", ink: "#f4f4f2", letterM: 1.3 } },
    { atM: 1341, fromM: -8, toM: 20.3, color: "#5d6165", banner: { on: "arm", text: "LUSAIL", cloth: "#f4f4f2", ink: "#6b1436", letterM: 1.3 } },
    { atM: 2100, fromM: -20.6, toM: 7, color: "#5d6165", banner: { on: "arm", text: "QATAR AIRWAYS", cloth: "#6b1436", ink: "#f4f4f2", letterM: 1.3 } },
    { atM: 3418, fromM: -6.6, toM: 20.5, color: "#5d6165", banner: { on: "arm", text: "LUSAIL", cloth: "#f4f4f2", ink: "#6b1436", letterM: 1.3 } },
    { atM: 3847, fromM: -7, toM: 24, color: "#5d6165", banner: { on: "arm", text: "QATAR AIRWAYS", cloth: "#6b1436", ink: "#f4f4f2", letterM: 1.3 } },
    { atM: 4452, fromM: -21.5, toM: 8, color: "#5d6165", banner: { on: "arm", text: "LUSAIL", cloth: "#f4f4f2", ink: "#6b1436", letterM: 1.3 } },
  ],
  // Lattice bridges with boards on both sides, on the aerial picture of August 2024. The words are ours.
  "nl-1948": [
    { atM: 1929, fromM: -12, toM: 18.5, color: "#dfe2e4", banner: { on: "frame", text: "DUTCH GRAND PRIX", cloth: "#e5622a", ink: "#f4f4f2", letterM: 1.4 } },
    { atM: 2832, fromM: -15, toM: 15.5, color: "#dfe2e4", banner: { on: "frame", text: "DUTCH GRAND PRIX", cloth: "#16264a", ink: "#f4f4f2", letterM: 1.4 } },
  ],
  // Masts with an arm over the road and footbridges, on the aerial picture of November 2025. The race's title sponsor is a
  // fact; which of them carries its name and which the circuit's is ours. The bridges' stairs and ramps are left out.
  "us-2012": [
    { atM: 761, fromM: -22, toM: 7.6, color: "#8d9297", banner: { on: "arm", text: "MSC CRUISES", cloth: "#14204a", ink: "#f4f4f2", letterM: 1.3 } },
    { atM: 1137, fromM: -46, toM: 27, color: "#c9c5bb", banner: { on: "footbridge", text: "CIRCUIT OF THE AMERICAS", cloth: "#17191d", ink: "#f4f4f2", letterM: 1.3 } },
    { atM: 1582, fromM: -7.6, toM: 20, color: "#8d9297", banner: { on: "arm", text: "AUSTIN", cloth: "#b3202c", ink: "#f4f4f2", letterM: 1.3 } },
    { atM: 2166, fromM: -21, toM: 27, color: "#4c5055", banner: { on: "footbridge", text: "UNITED STATES GRAND PRIX", cloth: "#14204a", ink: "#f4f4f2", letterM: 1.3 } },
    { atM: 2410, fromM: -16, toM: 11, color: "#8d9297", banner: { on: "arm", text: "MSC CRUISES", cloth: "#14204a", ink: "#f4f4f2", letterM: 1.3 } },
    { atM: 3376, fromM: -9, toM: 18, color: "#8d9297", banner: { on: "arm", text: "AUSTIN", cloth: "#b3202c", ink: "#f4f4f2", letterM: 1.3 } },
    { atM: 4498, fromM: -36, toM: 30, color: "#c9c5bb", banner: { on: "footbridge", text: "CIRCUIT OF THE AMERICAS", cloth: "#17191d", ink: "#f4f4f2", letterM: 1.3 } },
    { atM: 5234, fromM: -7.6, toM: 29, color: "#8d9297", banner: { on: "arm", text: "MSC CRUISES", cloth: "#14204a", ink: "#f4f4f2", letterM: 1.3 } },
  ],
  // Bars on two feet, on the satellite picture of January 2026. The one opposite the pits carried crypto.com in 2023:
  // racefans.net/2023/03/19/2023-saudi-arabian-grand-prix-in-pictures. What the others say is ours.
  "sa-2021": [
    { atM: 3405, fromM: -8.9, toM: 8.4, color: "#8d9297", banner: { on: "frame", text: "STC      STC", cloth: "#4a1b8c", ink: "#f4f4f2", letterM: 1.2 } },
    { atM: 4004, fromM: -11.8, toM: 8.4, color: "#8d9297", banner: { on: "frame", text: "JEDDAH", cloth: "#1c1f22", ink: "#f4f4f2", letterM: 1.2 } },
    { atM: 4774, fromM: -8.4, toM: 8.4, color: "#8d9297", banner: { on: "frame", text: "CRYPTO.COM", cloth: "#17305f", ink: "#f4f4f2", letterM: 1.2 } },
    { atM: 5403, fromM: -10.4, toM: 8.4, color: "#8d9297", banner: { on: "frame", text: "JEDDAH", cloth: "#1c1f22", ink: "#f4f4f2", letterM: 1.2 } },
    { atM: 5830, fromM: -8.4, toM: 8.4, color: "#8d9297", banner: { on: "frame", text: "STC      STC", cloth: "#4a1b8c", ink: "#f4f4f2", letterM: 1.2 } },
  ],
  // Bars on two feet, and a covered footbridge, on the satellite picture of May 2025. The footbridge carried Las Vegas and the
  // hairpin Louis Vuitton that June: racefans.net/2025/06/14/2025-canadian-grand-prix-qualifying-day-in-pictures.
  // What the others say is ours.
  "ca-1978": [
    { atM: 480.6, fromM: -8, toM: 8, color: "#5a3fa0", banner: { on: "frame", text: "LAS VEGAS", cloth: "#5a3fa0", ink: "#f4f4f2", letterM: 1.2 } },
    { atM: 875, fromM: -8.4, toM: 7, color: "#4c5055", banner: { on: "frame", text: "PIRELLI", cloth: "#f2c318", ink: "#c1201f", letterM: 1.2 } },
    { atM: 1113, fromM: -8, toM: 7.4, color: "#4c5055", banner: { on: "frame", text: "MONTRÉAL", cloth: "#1f4fa8", ink: "#f4f4f2", letterM: 1.2 } },
    { atM: 1512, fromM: -8.6, toM: 6.4, color: "#4c5055", banner: { on: "frame", text: "PIRELLI", cloth: "#f2c318", ink: "#c1201f", letterM: 1.2 } },
    { atM: 3430, fromM: -7.4, toM: 11, color: "#8d9297", banner: { on: "frame", text: "MONTRÉAL", cloth: "#1f4fa8", ink: "#f4f4f2", letterM: 1.2 } },
    { atM: 4076, fromM: -8.4, toM: 22, color: "#c3c6ca", banner: { on: "truss", text: "FORMULA 1", cloth: "#17191d", ink: "#f4f4f2", letterM: 1.2 } },
  ],
  // Placed and measured on the Austrian survey's picture of 2022, where the parts of the fourth lie on the grass beside its place.
  // The two in yellow are on a photograph of the 2025 practice; which of the others carries MSC and which the circuit's name is ours.
  "at-1969": [
    { atM: 788, fromM: -11.4, toM: 19.5, color: "#dfe2e5", banner: { on: "frame", text: "MSC CRUISES      MSC CRUISES", cloth: "#1d2447", ink: "#f4f4f2", letterM: 1.2 } },
    { atM: 1123, fromM: -20.7, toM: 9, color: "#dfe2e5", banner: { on: "arm", text: "SPIELBERG", cloth: "#1d2447", ink: "#f4f4f2", letterM: 1.2 } },
    { atM: 1542, fromM: -13, toM: 12.3, color: "#dfe2e5", banner: { on: "frame", text: "MSC CRUISES    MSC CRUISES", cloth: "#1d2447", ink: "#f4f4f2", letterM: 1.2 } },
    { atM: 1862, fromM: -12, toM: 12, color: "#dfe2e5", banner: { on: "frame", text: "PIRELLI    PIRELLI    PIRELLI", cloth: "#f2c318", ink: "#c1201f", letterM: 1.2 } },
    { atM: 2098.5, fromM: -12.5, toM: 12.8, color: "#dfe2e5", banner: { on: "frame", text: "PIRELLI    PIRELLI    PIRELLI", cloth: "#f2c318", ink: "#c1201f", letterM: 1.2 } },
    { atM: 2492, fromM: -14, toM: 11, color: "#dfe2e5", banner: { on: "arm", text: "PIRELLI    PIRELLI", cloth: "#f2c318", ink: "#c1201f", letterM: 1.2 } },
    { atM: 3479, fromM: -18, toM: 12.5, color: "#dfe2e5", banner: { on: "frame", text: "SPIELBERG      SPIELBERG", cloth: "#1d2447", ink: "#f4f4f2", letterM: 1.2 } },
    { atM: 3800, fromM: -8, toM: 16.5, color: "#dfe2e5", banner: { on: "arm", text: "AUSTRIAN GRAND PRIX", cloth: "#1d2447", ink: "#f4f4f2", letterM: 1.2 } },
    { atM: 250, fromM: 10.4, toM: 17.6, color: "#17191c", banner: { on: "arm", text: "TAG HEUER", cloth: "#17191c", ink: "#f4f4f2", letterM: 1.3 } },
    { atM: -120.7, fromM: 8.7, toM: 20, color: "#dfe2e5", banner: { on: "frame", text: "MSC CRUISES", cloth: "#1d2447", ink: "#f4f4f2", letterM: 1.2 } },
  ],
  // Placed and measured on Wallonia's aerial pictures of 2024 and 2025. MSC over the way down to Eau Rouge and DHL before the
  // last chicane are on photographs of the 2025 race; the other four carry words of ours.
  "be-1925": [
    { atM: 841, fromM: -22, toM: 6.6, color: "#dfe2e5", banner: { on: "frame", text: "MSC CRUISES      MSC CRUISES", cloth: "#1d2447", ink: "#f4f4f2", letterM: 1.2 } },
    { atM: 3573.5, fromM: -12.3, toM: 12, color: "#dfe2e5", banner: { on: "frame", text: "BELGIAN GRAND PRIX", cloth: "#a5182c", ink: "#f4f4f2", letterM: 1.2 } },
    { atM: 4384, fromM: -12, toM: 21.5, color: "#dfe2e5", banner: { on: "frame", text: "SPA-FRANCORCHAMPS", cloth: "#17191c", ink: "#f4f4f2", letterM: 1.2 } },
    { atM: 4813, fromM: -12.2, toM: 16.5, color: "#dfe2e5", banner: { on: "frame", text: "BELGIAN GRAND PRIX", cloth: "#a5182c", ink: "#f4f4f2", letterM: 1.2 } },
    { atM: 5774, fromM: -12.2, toM: 9.5, color: "#dfe2e5", banner: { on: "frame", text: "SPA-FRANCORCHAMPS", cloth: "#17191c", ink: "#f4f4f2", letterM: 1.2 } },
    { atM: 6540, fromM: -10.4, toM: 8.4, color: "#dfe2e5", banner: { on: "frame", text: "DHL      DHL", cloth: "#f8c811", ink: "#cf1126", letterM: 1.2 } },
  ],
};
