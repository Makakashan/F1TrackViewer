/**
 * The ground's paint, seen from straight above: car parks, streets and lawns off the map, and
 * between the lap's barriers what a survey traced there, over bare land. Each kind is a map of distances to its own edge, which the viewer
 * cuts sharp: drawn as colour, a 5 m road is three blurred texels.
 */

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

import { buildFootprintIndex } from "../../src/lib/track/track-apron";
import type { Daylight, GroundMap } from "../../src/lib/env/city-loader";
import { segmentDistance } from "./ao";
import type { BayRow } from "./bays";
import { REACH_M, type BeyondPaint } from "./beyond";
import type { Tree } from "./canopy";
import { DistanceField, type Point } from "./distance-field";
import { plantGardens } from "./gardens";
import { pointInPolygon, type CityOverrides } from "./overrides";
import { AIRFIELD_WIDTH_M, type BuildingWay, type GreenWay, type ShoreWay, type StreetWay, type SurfaceWay } from "./overpass";
import { PALM_MODEL } from "./palm";
import { PINE_MODEL } from "./pine";
import type { ScenePlane } from "./plane";
import type { RasterBBox } from "./raster";
import { loadSatellite } from "./satellite";

interface GroundPaint {
  /** Land nothing is mapped on. */
  base: string;
  green: string;
  /** Car parks and aprons. */
  paved: string;
  /** The light ground beside the lap. */
  concrete: string;
  /** Run-off painted over in the circuit's colours. */
  painted: string;
  /** Streets. */
  tarmac: string;
  /** Run-off and other racing tarmac; the road is drawn in it too. */
  asphalt: string;
  /** A town with its own pavements, in the colour of `concrete`, and with lamps, bays and traffic. */
  town?: { walkM: number };
  /** The country past the block's edge. */
  beyond: BeyondPaint;
  sky: GroundMap["sky"];
  daylight: Daylight;
  /** What stands for the trees on its map; where there are none, they are found with the woods. */
  trees: string[];
  /** How far apart the trees of its far woods stand, where they are by the hectare and all surveyed. */
  farTreesM?: number;
  /** A mountain wood: a tree this tall is a spruce, and none is taller than the other. */
  spruces?: { fromM: number; toM: number };
}

/** Matched by eye to the satellite picture, under the light painted ground gets. */
const DESERT: GroundPaint = {
  base: "#CDBA9A",
  green: "#6F8552",
  paved: "#A29A89",
  concrete: "#E9DDC3",
  painted: "#84BDC5",
  // The service ways are the lap's asphalt, with sand on it.
  tarmac: "#706B64",
  asphalt: "#5F5E5B",
  beyond: {
    trees: "#93A667", scrub: "#BDB183", grass: "#A8AC72", bare: "#CDBA9A", built: "#C4B697", roads: "#7B746A",
    easeM: 300, scene: "39/R/VJ/2025/2/S2B_39RVJ_20250202_0_L2A",
    houses: { roofs: { small: ["#EDE6D8", "#D9CFBC", "#F3EEE6"], large: ["#E6E1D6", "#C9C2B4"] }, walls: ["#E9DFCB", "#F0E8D8", "#DCCFB6"], untaggedM: { small: [3.5, 7], large: [5, 10] }, hasGardens: false },
  },
  sky: { light: { haze: "#DBD9D1", zenith: "#76A4D0" }, dark: { haze: "#1A2538", zenith: "#04070F" } },
  // By eye beside pictures of winter testing, which runs by day: high sun, dust along the horizon.
  daylight: { sky: "#E4ECF5", bounce: "#D4C7B0", sun: "#FFF5E2", sea: "#2B6A75", shoal: "#7DB9B0", fill: 1.4, exposure: 1.08 },
  trees: [PALM_MODEL],
};

/** Greyer sand than Bahrain's; its gravel beds are painted, so their tone is the pictures' background. */
const GULF_COAST: GroundPaint = {
  ...DESERT,
  base: "#E0D2B3",
  green: "#5F6A3D",
  concrete: "#ABA18B",
  tarmac: "#88837A",
  beyond: { ...DESERT.beyond!, bare: "#E0D2B3", scene: "39/R/WJ/2025/11/S2B_39RWJ_20251129_0_L2A" },
};

/** Pale stone and paving between the houses, dry scrub on the slopes. */
const RIVIERA: GroundPaint = {
  base: "#D6CDBD",
  green: "#59654A",
  paved: "#B9B0A2",
  // Grey and dull red tiles, before the chapel of Sainte Dévote.
  concrete: "#ADA097",
  painted: "#96847A",
  tarmac: "#85827D",
  asphalt: "#5F5E5B",
  beyond: {
    hasShoals: true,
    trees: "#465039", scrub: "#5E6447", grass: "#7C8159", bare: "#BDB6A6", built: "#B59A84", roads: "#85827D", rock: "#9A9791",
    easeM: 20, scene: "32/T/LP/2023/9/S2A_32TLP_20230926_0_L2A",
    houses: {
      roofs: { small: ["#CE8564", "#CE8564", "#D8AA8A", "#C57B5C", "#D9CFBC"], large: ["#D9CFBC", "#B3AEA3", "#CE8564", "#F3EEE6"] },
      walls: ["#F2DDB4", "#F6E8CF", "#EDC79C", "#FAF5EA", "#EFC9AE", "#F4E3C4"],
      untaggedM: { small: [6, 10], large: [9, 20] },
      hasGardens: true,
    },
  },
  sky: { light: { haze: "#C6DCEE", zenith: "#4C8FD0" }, dark: { haze: "#20272E", zenith: "#070A12" } },
  // By eye beside photographs of the 2024 race from La Rascasse and the chicane.
  daylight: { sky: "#E6EEF7", bounce: "#D2CABB", sun: "#FFF8EC", sea: "#135887", shoal: "#35B4B8", fill: 1.7, exposure: 1.2 },
  trees: [PINE_MODEL, PINE_MODEL, PALM_MODEL],
};

/** Mown meadow round an airfield, yellower where nobody mows it. */
const MIDLANDS: GroundPaint = {
  base: "#7F8758",
  green: "#6C7F47",
  paved: "#8D8880",
  // The traps' gravel.
  concrete: "#C9B48C",
  painted: "#3F8A68",
  tarmac: "#7A7672",
  asphalt: "#5F5E5B",
  beyond: {
    trees: "#465233", scrub: "#6E774B", grass: "#77864F", bare: "#B3A67F", built: "#9C9484", roads: "#7A7672",
    hasFields: true, easeM: 0, scene: "30/U/XC/2025/6/S2C_30UXC_20250619_0_L2A",
    houses: {
      roofs: { small: ["#8A5F4C", "#7C5646", "#6A6663", "#95705A"], large: ["#A9ABAC", "#8E9396", "#C4C3BD"] },
      walls: ["#B98E72", "#A97F66", "#D8CBB4", "#C9B697"],
      untaggedM: { small: [5, 8], large: [6, 11] },
      hasGardens: true,
    },
  },
  sky: { light: { haze: "#CBD6DD", zenith: "#7FA6CC" }, dark: { haze: "#232A2E", zenith: "#080B11" } },
  // By eye: a July afternoon with thin cloud over dry grass.
  daylight: { sky: "#E6ECF2", bounce: "#C6C2A6", sun: "#FFF6E8", sea: "#3E6365", shoal: "#8B9C8A", fill: 1.45, exposure: 1.08 },
  trees: [],
};

/** A seafront by the Red Sea: pale paving, watered lawns, sand and dark car parks among white houses. */
const RED_SEA: GroundPaint = {
  base: "#C4A77C",
  green: "#66733F",
  // Car parks laid for a crowd and bleached since.
  paved: "#716C66",
  concrete: "#BDB4A5",
  painted: "#7A6BB0",
  tarmac: "#53504D",
  town: { walkM: 3 },
  asphalt: "#5F5E5B",
  beyond: {
    hasShoals: true,
    trees: "#56633B", scrub: "#8A8461", grass: "#7F8557", bare: "#CDBD9F", built: "#C2B49A", roads: "#75716B",
    // The circuit is 7 km from the edge of its square.
    easeM: 60, scene: ["37/Q/ED/2025/11/S2A_37QED_20251108_0_L2A", "37/Q/EE/2025/11/S2A_37QEE_20251108_0_L2A"],
    houses: {
      roofs: { small: ["#E6DDCB", "#D3C7B1", "#F0EAE0", "#C9BCA6"], large: ["#DAD5CB", "#BFB9AD", "#ECE8E0"] },
      walls: ["#EADFCB", "#F3EDE0", "#DFCFB4", "#E4D2BA"],
      untaggedM: { small: [6, 11], large: [8, 16] },
      tracedIn: "KingdomofSaudiArabia",
      hasGardens: false,
    },
  },
  sky: { light: { haze: "#D9DDDD", zenith: "#6E9FCE" }, dark: { haze: "#1A2538", zenith: "#04070F" } },
  // By eye beside pictures of the practice that runs by day: high sun and haze over the sea.
  daylight: { sky: "#E4ECF5", bounce: "#D0C5B1", sun: "#FFF5E2", sea: "#15506B", shoal: "#3D9C94", fill: 1.4, exposure: 1.08 },
  trees: [PALM_MODEL],
};

/** Sea dunes at the end of summer: dry grass, dark thorn in the hollows, bare sand where the wind and feet have it. */
const DUNES: GroundPaint = {
  base: "#A09580",
  green: "#6B7550",
  paved: "#A39E96",
  // The traps' gravel, and the sand it is the colour of.
  concrete: "#C8C0AE",
  painted: "#3F8A68",
  tarmac: "#7E7A74",
  asphalt: "#5F5E5B",
  beyond: {
    trees: "#4B5A3A", scrub: "#77785A", grass: "#98906F", bare: "#C8C0AE", built: "#A09382", roads: "#7E7A74",
    hasFields: true, easeM: 0, scene: "31/U/FU/2026/8/S2A_31UFU_20260809_1_L2A",
    houses: {
      roofs: { small: ["#A85F42", "#96543C", "#5E5A58", "#B06B4C"], large: ["#8E9294", "#6F7274", "#B9BBB8"] },
      walls: ["#A97560", "#C9BBA6", "#DDD8CC", "#8F6A58"],
      untaggedM: { small: [5, 8], large: [6, 12] },
      hasGardens: false,
    },
  },
  sky: { light: { haze: "#CFDCE4", zenith: "#76A6D2" }, dark: { haze: "#232A2E", zenith: "#080B11" } },
  // By eye beside television pictures of the 2025 race: a high thin overcast over a green-grey sea.
  daylight: { sky: "#E6ECF2", bounce: "#CDC3AC", sun: "#FFF6E8", sea: "#3E6365", shoal: "#8B9C8A", lake: "#34474A", fill: 1.5, exposure: 1.12 },
  trees: [],
};

/** The blackland prairie after a dry summer: brown grass, mesquite scrub, pale concrete and tan gravel. */
const PRAIRIE: GroundPaint = {
  base: "#8F8064",
  green: "#747650",
  paved: "#B0A797",
  // The traps' gravel, and the soil where nothing grows.
  concrete: "#BCA584",
  painted: "#C43C3A",
  tarmac: "#8C857A",
  asphalt: "#5F5E5B",
  beyond: {
    trees: "#525A3B", scrub: "#6F6B4B", grass: "#8A7E5E", bare: "#A08B6C", built: "#9C9080", roads: "#8C857A",
    hasFields: true, easeM: 0, scene: "14/R/PU/2025/10/S2A_14RPU_20251014_0_L2A",
    houses: {
      roofs: { small: ["#7B706A", "#8D8178", "#6B6460", "#A39A90"], large: ["#DAD8D2", "#C2C0BA", "#E9E7E1"] },
      walls: ["#CDBEA6", "#B99C82", "#DCD3C3", "#A98C76"],
      untaggedM: { small: [3.5, 6.5], large: [6, 11] },
      hasGardens: false,
    },
  },
  sky: { light: { haze: "#D3DBDF", zenith: "#5F98D0" }, dark: { haze: "#232A2E", zenith: "#080B11" } },
  // By eye beside photographs of the October races: hard sun in a clear sky.
  daylight: { sky: "#E4ECF6", bounce: "#CDBFA3", sun: "#FFF5E3", sea: "#3F5A4C", shoal: "#7D8468", lake: "#3B4638", fill: 1.4, exposure: 1.1 },
  trees: [],
};

/** A park on islands of the St Lawrence in June: deep green maples, mown lawns, grey stone dust, brick suburbs over the water. */
const RIVER_PARK: GroundPaint = {
  base: "#77794F",
  green: "#5F7A3A",
  paved: "#A8A39A",
  // Stone dust and the traps' gravel.
  concrete: "#B9AF9C",
  painted: "#2F6F4E",
  tarmac: "#8A8680",
  asphalt: "#5F5E5B",
  beyond: {
    trees: "#3F5A2C", scrub: "#66764A", grass: "#718448", bare: "#B5A88F", built: "#A19A90", roads: "#8A8680",
    hasFields: true, easeM: 0, scene: "18/T/XR/2026/6/S2B_18TXR_20260603_0_L2A",
    houses: {
      roofs: { small: ["#5B5654", "#6E6661", "#7D6A5E", "#8B8680"], large: ["#CFCDC8", "#A6A5A2", "#E4E2DC", "#7F7E7C"] },
      walls: ["#9C6A55", "#B08870", "#C9BBA8", "#D9D2C6"],
      towers: ["#8C949B", "#B9B6AF", "#6E7880", "#C7BEAF", "#9AA3A8"],
      untaggedM: { small: [5, 8.5], large: [6, 12] },
      hasGardens: true,
    },
  },
  sky: { light: { haze: "#CBD8E1", zenith: "#5C93CC" }, dark: { haze: "#232A2E", zenith: "#080B11" } },
  // By eye beside photographs of the 2025 race: June sun and small clouds over a dark river.
  daylight: { sky: "#E5EDF5", bounce: "#BFC0A2", sun: "#FFF7E9", sea: "#1E3A3C", shoal: "#5B6B55", lake: "#2C3F3A", fill: 1.45, exposure: 1.1 },
  trees: [],
  farTreesM: 17,
};

/** A sunny shelf over the upper Mur at the end of June: spruce woods, hay meadows cut and uncut, pale gravel, white houses under red and grey tiles. */
const MURTAL: GroundPaint = {
  base: "#7E8754",
  green: "#6B8246",
  paved: "#A9A59C",
  // The traps' gravel.
  concrete: "#C3BBAB",
  painted: "#33356B",
  tarmac: "#8B8782",
  asphalt: "#5F5E5B",
  beyond: {
    trees: "#36492C", scrub: "#5F7646", grass: "#74854B", bare: "#B1A386", built: "#9F988D", roads: "#8B8782",
    hasFields: true, easeM: 0, scene: "33/T/VN/2025/6/S2C_33TVN_20250618_0_L2A",
    houses: {
      roofs: { small: ["#8C5346", "#7A4C40", "#5F5C5B", "#9A6350", "#6E6762"], large: ["#A3A5A6", "#87898A", "#8C5346", "#C4C2BC"] },
      walls: ["#EDE8DC", "#E6D9BC", "#F2EFE8", "#D8C7A8", "#8A6A4E"],
      untaggedM: { small: [5, 8.5], large: [6, 11] },
      hasGardens: true,
    },
  },
  sky: { light: { haze: "#CCD9E2", zenith: "#5B94CF" }, dark: { haze: "#232A2E", zenith: "#080B11" } },
  // By eye beside photographs of the 2025 race: high sun, small clouds, dark blue woods.
  daylight: { sky: "#E5EDF6", bounce: "#BFC3A0", sun: "#FFF7EA", sea: "#2C4A48", shoal: "#6B7B62", lake: "#2F4540", fill: 1.45, exposure: 1.1 },
  trees: [],
  farTreesM: 17,
  spruces: { fromM: 13, toM: 42 },
};

/** The high Ardennes at the end of July: wet green lawns and pasture, dark spruce up to the fences, pale gravel, white and stone houses under slate. */
const ARDENNES: GroundPaint = {
  base: "#6F7A4A",
  green: "#597A3A",
  paved: "#A8A198",
  // The traps' gravel.
  concrete: "#CDBDA4",
  painted: "#2F9A75",
  tarmac: "#86817B",
  asphalt: "#5F5E5B",
  beyond: {
    trees: "#31452A", scrub: "#5A7040", grass: "#6A8544", bare: "#A89A80", built: "#97918A", roads: "#86817B",
    // The circuit lies where two squares overlap.
    hasFields: true, easeM: 0, scene: ["31/U/GR/2025/8/S2A_31UGR_20250811_1_L2A", "31/U/GS/2025/8/S2A_31UGS_20250811_1_L2A"],
    houses: {
      roofs: { small: ["#4E5054", "#5B5C60", "#45474B", "#6A5F5A"], large: ["#8B8E91", "#6F7275", "#A8AAAB"] },
      walls: ["#E9E5DB", "#DAD2C2", "#A79C8C", "#8E8375", "#B08A72"],
      untaggedM: { small: [5, 8.5], large: [6, 11] },
      hasGardens: true,
    },
  },
  sky: { light: { haze: "#CDD8DF", zenith: "#6B9BCB" }, dark: { haze: "#232A2E", zenith: "#080B11" } },
  // By eye beside photographs of the 2025 sprint: white clouds, clean light, very dark woods.
  daylight: { sky: "#E6EDF4", bounce: "#B7BF9A", sun: "#FFF8EC", sea: "#2C4A48", shoal: "#6B7B62", lake: "#2F423C", fill: 1.45, exposure: 1.1 },
  trees: [],
  farTreesM: 20,
  spruces: { fromM: 13, toM: 42 },
};

/** Circuits whose ground is painted. The rest keep the plain one. */
const CIRCUIT_PAINT: Record<string, GroundPaint> = { "at-1969": MURTAL, "be-1925": ARDENNES, "bh-2002": DESERT, "ca-1978": RIVER_PARK, "gb-1948": MIDLANDS, "mc-1929": RIVIERA, "nl-1948": DUNES, "qa-2004": GULF_COAST, "sa-2021": RED_SEA, "us-2012": PRAIRIE };

export const groundPaintFor = (circuitId: string): GroundPaint | null => CIRCUIT_PAINT[circuitId] ?? null;

const SURVEYS_DIR = join(new URL("../..", import.meta.url).pathname, "scripts", "ground-surveys");

/** Longest side of the map for roads. Twice this is four times the texture memory on a phone. */
const FINE_PX = 2048;
/** Lawns and car parks are wider than roads, and half the detail holds their edge. */
const BROAD_PX = 1024;
/** But a town's pavements and plots are as thin as its roads. */
const TOWN_PX = 2048;
/** The run-off's pictures: a letter's stroke is 2 m. */
const ART_TEXEL_M = 0.6;
/** Marks seen from near by: a line of paint is a line. */
const DETAIL_TEXEL_M = 0.14;
/** Distances are kept this far each side of an edge, and are flat beyond. */
const EDGE_RANGE_M = 8;
/** The finer grid beside the lap. This many tiles are two pictures of 2046 texels a side. */
const NEAR = { tileM: 32, texelM: 0.5, rangeM: 2, reachM: 150, maxTiles: 31 * 31 };
/** One to a colour channel: paved, concrete, green; then paint, tarmac, asphalt. */
type Layers = [lower: [DistanceField, DistanceField, DistanceField], upper: [DistanceField, DistanceField, DistanceField]];
/** Ways for feet: thinner than the map can hold. */
export const FOOTWAYS = new Set(["footway", "path", "steps", "track", "cycleway"]);
/** A driveway shorter than this that ends in the open is a scratch on the ground. */
const STUB_M = 80;
/** No garden is guessed nearer the lap than this. */
const LAP_CLEAR_M = 40;
/** Rock and sea wall: nothing grows this near the open sea. */
const SHORE_BARE_M = 7;
/** Points a side a car park is looked at from the satellite, and the share of its light that makes it grass or soil. */
const MEADOW_SAMPLES = 16;
const MEADOW_GREENER = 0.022;
const RACEWAY_WIDTH_M = 12;
const KART_WIDTH_M = 8;

/** A flower bed narrower than this falls between the map's texels and comes out as a row of dashes. */
const BED_MIN_M = 3.6;

/** How wide a ring is on average, by its area and its outline. */
export function meanWidth(ring: Point[]): number {
  let [area, outline] = [0, 0];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    area += (a.x * b.z - b.x * a.z) / 2;
    outline += Math.hypot(b.x - a.x, b.z - a.z);
  });
  return outline ? (2 * Math.abs(area)) / outline : 0;
}

const nodeKey = ([lon, lat]: [number, number]) => `${lon},${lat}`;

/** How many ways pass each node of the map. */
function countNodes(ways: { points: [number, number][] }[]): Map<string, number> {
  const uses = new Map<string, number>();
  for (const way of ways) {
    for (const node of new Set(way.points.map(nodeKey))) uses.set(node, (uses.get(node) ?? 0) + 1);
  }
  return uses;
}

/** Streets worth drawing: no footways, and no short driveway that leads nowhere. */
export function drawnStreets(streets: StreetWay[], surfaces: SurfaceWay[], plane: ScenePlane): StreetWay[] {
  const uses = countNodes([...streets, ...surfaces]);
  // A driveway into a garage under the hill leads nowhere the ground shows.
  const usesInSight = countNodes([...streets.filter((way) => !way.offGround), ...surfaces]);
  return streets.filter((way) => {
    if (way.offGround || FOOTWAYS.has(way.highway)) return false;
    if (way.area) return true;
    let length = 0;
    for (let i = 1; i < way.points.length; i++) {
      const [a, b] = [way.points[i - 1], way.points[i]];
      length += Math.hypot(plane.x(b[0]) - plane.x(a[0]), plane.z(b[1]) - plane.z(a[1]));
    }
    const seen = way.highway === "service" ? usesInSight : uses;
    const loose = [way.points[0], way.points[way.points.length - 1]].some((end) => seen.get(nodeKey(end)) === 1);
    return length >= STUB_M || !loose;
  });
}

/** What lies between the barriers of one lap, traced from above. Rings of lon/lat; a ring within a ring is a hole. */
type Rings = [number, number][][];
type GroundSurvey = Record<"concrete" | "grass" | "paint" | "asphalt", Rings> & {
  /** Past the barriers, where the survey goes on over the whole property. */
  grounds?: Record<"grass" | "paved" | "tarmac" | "asphalt", Rings> & { concrete?: Rings };
  /** How far the survey reaches, where nothing of the map's is to be drawn inside it. */
  outline?: Rings;
  /** Rows of car park bays. */
  bays?: BayRow[];
  /** Trees that no height model saw: where each stands, and its crown's radius. */
  trees?: [lon: number, lat: number, crownM: number][];
  palms?: [lon: number, lat: number, crownM: number][];
  /** Pictures and letters on the run-off, each laid over the ones before it. */
  art: { color: string; rings: Rings }[];
  /** `paint` is the outline of all the art, and cuts it out as sharp as the asphalt. */
  isArtCut?: true;
  /** What the classes of ground have no colour for, in places all one size: their south-west corners. */
  detail?: { widthM: number; depthM: number; places: [number, number][]; /** The survey's own `art` lies there too, cut by its `paint`. */ hasArt?: boolean; art: { color: string; rings: Rings }[] };
};

async function loadSurvey(circuitId: string): Promise<GroundSurvey> {
  return JSON.parse(await readFile(join(SURVEYS_DIR, `${circuitId}.json`), "utf8")) as GroundSurvey;
}

/** Where only the survey's own trees stand: all it reaches, or else the lap's surrounds and the hard ground past them. */
export async function surveyedRings(circuitId: string, plane: ScenePlane): Promise<Point[][]> {
  const { concrete, grass, asphalt, grounds, outline } = await loadSurvey(circuitId);
  const rings = outline ?? [...concrete, ...grass, ...asphalt, ...(grounds?.paved ?? []), ...(grounds?.tarmac ?? []), ...(grounds?.asphalt ?? [])];
  return rings.map((ring) => ring.map(([lon, lat]) => ({ x: plane.x(lon), z: plane.z(lat) })));
}

/** The bays its car parks are marked in. */
export const surveyedBays = async (circuitId: string): Promise<BayRow[]> => (await loadSurvey(circuitId)).bays ?? [];

/** What a town's ground is past the block, plot by plot; rings as the survey's own. */
export type OutskirtsSurvey = Record<"paved" | "concrete" | "grass", Rings>;
export const outskirtsSurvey = async (circuitId: string): Promise<OutskirtsSurvey> =>
  JSON.parse(await readFile(join(SURVEYS_DIR, `${circuitId}-outskirts.json`), "utf8")) as OutskirtsSurvey;

/** The car parks it saw, mapped or not. */
export const surveyedLots = async (circuitId: string): Promise<[number, number][][]> => (await loadSurvey(circuitId)).grounds?.paved ?? [];

/** How tall a surveyed tree is by its crown: a palm is mostly trunk. */
const HEIGHT_BY_CROWN = { trees: [1.6, 2.2], palms: [3.4, 1.7] };

/** The trees somebody marked one by one, the ones by the lap first. */
export async function surveyedTrees(kind: "trees" | "palms", circuitId: string, plane: ScenePlane, standOn: (x: number, z: number) => number, lapDistance: (x: number, z: number) => number): Promise<Tree[]> {
  const { [kind]: marked = [] } = await loadSurvey(circuitId);
  const [least, perCrown] = HEIGHT_BY_CROWN[kind];
  return marked
    .map(([lon, lat, crownM]) => {
      const [x, z] = [plane.x(lon), plane.z(lat)];
      return { x, z, y: standOn(x, z), heightM: least + crownM * perCrown, crownM };
    })
    .filter(({ y }) => !Number.isNaN(y))
    .sort((a, b) => lapDistance(a.x, a.z) - lapDistance(b.x, b.z));
}

export async function bakeGroundMap(
  outDir: string,
  circuitId: string,
  paint: GroundPaint,
  bbox: RasterBBox,
  plane: ScenePlane,
  coords: [number, number][],
  ways: {
    green: GreenWay[];
    shore: ShoreWay[];
    streets: StreetWay[];
    surfaces: SurfaceWay[];
    houses: BuildingWay[];
    /** Ground under the trees of a wood: a round of it to a tree. */
    woods: (Point & { acrossM: number })[];
    /** Paving and bare ground nobody has mapped, drawn by hand in `overrides.json`. */
    masks: NonNullable<CityOverrides["masks"]>;
  },
): Promise<GroundMap> {
  const survey = await loadSurvey(circuitId);
  const minX = plane.x(bbox.minLon);
  const minZ = plane.z(bbox.maxLat);
  const widthM = plane.x(bbox.maxLon) - minX;
  const depthM = plane.z(bbox.minLat) - minZ;

  const onPlane = (points: [number, number][]) => points.map(([lon, lat]) => ({ x: plane.x(lon), z: plane.z(lat) }));
  const surveyed = (kind: "concrete" | "grass" | "paint" | "asphalt") => survey[kind].map(onPlane);
  const surfaces = (kind: SurfaceWay["kind"]) => ways.surfaces.filter((way) => way.kind === kind);
  const drawnWays = drawnStreets(ways.streets, ways.surfaces, plane);
  // A promenade is paved in pale stone, not tarmac.
  const isWalk = (way: StreetWay) => way.highway === "pedestrian" && !way.area;
  const [walks, streets] = [drawnWays.filter(isWalk), drawnWays.filter((way) => !isWalk(way))];

  const field = (longest: number) => {
    const scale = longest / Math.max(widthM, depthM);
    const width = Math.round(widthM * scale);
    const height = Math.round(depthM * scale);
    return new DistanceField(width, height, { x: minX, z: minZ }, widthM / width, EDGE_RANGE_M, depthM / height);
  };
  /** One field to a channel. Lossless: a compressed distance is a wavy edge. */
  const write = async (file: string, fields: Layers[number]) => {
    const [{ width, height }] = fields;
    const pixels = new Uint8Array(width * height * 3);
    fields.forEach(({ values }, channel) => {
      for (let i = 0; i < values.length; i++) {
        pixels[i * 3 + channel] = Math.round(127.5 * (1 + values[i] / EDGE_RANGE_M));
      }
    });
    await sharp(pixels, { raw: { width, height, channels: 3 } }).webp({ lossless: true }).toFile(join(outDir, file));
    return file;
  };

  // Many colours, so it is drawn as colour. Its background is the light ground it is painted on.
  const writeArt = async (file: string) => {
    const art = [{ color: paint.painted, rings: survey.paint }, ...survey.art].map(({ color, rings }) => ({
      color,
      rings: rings.map(onPlane),
    }));
    const points = art.flatMap(({ rings }) => rings.flat());
    const span = (axis: "x" | "z") => {
      const values = points.map((point) => point[axis]);
      const from = Math.min(...values) - ART_TEXEL_M * 8;
      const pixels = Math.ceil((Math.max(...values) - from) / ART_TEXEL_M) + 8;
      return { from, pixels };
    };
    const [x, z] = [span("x"), span("z")];
    const path = (rings: Point[][]) =>
      rings
        .map((ring) => `M${ring.map((p) => `${((p.x - x.from) / ART_TEXEL_M).toFixed(2)},${((p.z - z.from) / ART_TEXEL_M).toFixed(2)}`).join("L")}Z`)
        .join("");
    const drawn = art.map(({ color, rings }) => ({ color, d: path(rings) }));
    // Colour runs over the outline that cuts it, or a rim of the ground's shows.
    const rims = survey.isArtCut ? drawn.map(({ color, d }) => `<path fill="none" stroke="${color}" stroke-width="8" d="${d}"/>`) : [];
    const shapes = [...rims, ...drawn.map(({ color, d }) => `<path fill="${color}" fill-rule="evenodd" d="${d}"/>`)].join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${x.pixels}" height="${z.pixels}"><rect width="100%" height="100%" fill="${paint.concrete}"/>${shapes}</svg>`;
    await sharp(Buffer.from(svg), { unlimited: true }).removeAlpha().webp({ quality: 90 }).toFile(join(outDir, file));
    return { file, minX: x.from, minZ: z.from, widthM: x.pixels * ART_TEXEL_M, depthM: z.pixels * ART_TEXEL_M, isCut: survey.isArtCut };
  };

  const writeDetail = async (file: string, { widthM: across, depthM: down, places, hasArt, art }: NonNullable<GroundSurvey["detail"]>) => {
    const corners = places.map((place) => onPlane([place])[0]).map(({ x, z }) => ({ minX: x, minZ: z - down }));
    const [width, height] = [across, down].map((metres) => Math.round(metres / DETAIL_TEXEL_M));
    const drawn = corners.map(({ minX: west, minZ: north }, i) => {
      const at = ({ x, z }: Point) => `${((x - west) / DETAIL_TEXEL_M).toFixed(2)},${((z - north) / DETAIL_TEXEL_M).toFixed(2)}`;
      const outline = (rings: Rings) => rings.map((ring) => `M${onPlane(ring).map(at).join("L")}Z`).join("");
      const paths = (all: typeof art) => all.map(({ color, rings }) => `<path fill="${color}" stroke="${color}" fill-rule="evenodd" d="${outline(rings)}"/>`).join("");
      // Each colour runs a texel past its edge, or the ground shows between two that meet.
      const under = hasArt ? `<clipPath id="cut${i}"><path clip-rule="evenodd" d="${outline(survey.paint ?? [])}"/></clipPath><g clip-path="url(#cut${i})" stroke-width="2">${paths(survey.art ?? [])}</g>` : "";
      return `<svg y="${(places.length - 1 - i) * height}" width="${width}" height="${height}">${under}<g stroke-width="0">${paths(art)}</g></svg>`;
    });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height * places.length}">${drawn.join("")}</svg>`;
    await sharp(Buffer.from(svg), { unlimited: true }).webp({ lossless: true }).toFile(join(outDir, file));
    return { file, widthM: across, depthM: down, places: corners };
  };

  // Race weekends park on meadows, and the map calls those car parks too.
  const seenAt = paint.beyond.hasFields ? await loadSatellite(paint.beyond.scene, plane.lon(0), plane.lat(0), REACH_M) : null;
  const isMeadow = (points: [number, number][]) => {
    if (!seenAt) return false;
    const [lons, lats] = [0, 1].map((axis) => points.map((point) => point[axis]));
    const [west, east, south, north] = [Math.min(...lons), Math.max(...lons), Math.min(...lats), Math.max(...lats)];
    const sum = [0, 0, 0];
    for (let i = 0; i < MEADOW_SAMPLES ** 2; i++) {
      const lon = west + (((i % MEADOW_SAMPLES) + 0.5) / MEADOW_SAMPLES) * (east - west);
      const lat = south + ((Math.floor(i / MEADOW_SAMPLES) + 0.5) / MEADOW_SAMPLES) * (north - south);
      if (!pointInPolygon(lon, lat, points)) continue;
      seenAt(lon, lat).forEach((value, band) => (sum[band] += value));
    }
    const [red, green, blue] = sum;
    return 2 * green - red - blue > MEADOW_GREENER * (red + green + blue);
  };

  const grounds = (kind: "grass" | "paved" | "concrete" | "tarmac" | "asphalt") => (survey.grounds?.[kind] ?? []).map(onPlane);
  const outline = (survey.outline ?? []).map(onPlane);
  const lap = surveyed("concrete");
  const hasGardens = paint.beyond.houses.hasGardens && !seenAt;

  /** Every kind of ground, the lowest first, on whatever grid it is asked for. */
  const draw = async (field: (of: "broad" | "fine") => DistanceField): Promise<Layers> => {
    const paved = field("broad");
    for (const mask of ways.masks) if (mask.kind === "paved") paved.add([onPlane(mask.polygon)]);
    for (const way of [...surfaces("paved").filter(({ points }) => !isMeadow(points)), ...streets.filter((way) => way.area)]) paved.add([onPlane(way.points)]);

    paved.cut(outline);
    paved.add(grounds("paved"));

    const concrete = field("broad");
    concrete.add(lap);
    concrete.add(grounds("concrete"));

    const lawns = field("broad");
    for (const way of ways.green) {
      // The picture shows a mapped meadow as it is.
      if (way.points.length < 4 || way.kind === "tree_row" || seenAt) continue;
      const ring = onPlane(way.points);
      lawns.add([ring]);
      const shortM = BED_MIN_M - meanWidth(ring);
      if (shortM > 0) lawns.line([...ring, ring[0]], shortM);
    }
    lawns.cut(lap);
    if (paint.town) {
      const walked = field("broad");
      const inLot = buildFootprintIndex([...surfaces("paved").map(({ points }) => points), ...(survey.grounds?.paved ?? [])].map((ring) => onPlane(ring).map(({ x, z }): [number, number] => [x, z])));
      // Nobody lays a pavement along the lane of a car park.
      const isLane = (points: [number, number][]) => points.some((point) => onPlane([point]).some(({ x, z }) => inLot(x, z)));
      for (const { area, highway, points, lanes } of streets) if (!area && (highway !== "service" || !isLane(points))) walked.line(onPlane(points), lanes + 2 * paint.town.walkM);
      walked.cut(outline);
      walked.values.forEach((metres, i) => {
        concrete.values[i] = Math.max(concrete.values[i], metres);
        lawns.values[i] = Math.min(lawns.values[i], -metres);
      });
    }
    lawns.add(grounds("grass"));
    lawns.add(surveyed("grass"));
    if (hasGardens) {
      await plantGardens(lawns, { minX, minZ, widthM, depthM }, plane, ways.houses, streets, paved, onPlane(coords), LAP_CLEAR_M);
    }
    if (!seenAt) for (const tree of ways.woods) lawns.line([tree, tree], tree.acrossM);
    const bare = field("broad");
    for (const mask of ways.masks) if (mask.kind === "bare") bare.add([onPlane(mask.polygon)]);
    for (const way of ways.shore) if (way.kind === "coastline") bare.line(onPlane(way.points), 2 * SHORE_BARE_M);
    for (const way of walks) bare.line(onPlane(way.points), way.lanes);
    bare.values.forEach((metres, i) => {
      lawns.values[i] = Math.min(lawns.values[i], -metres);
    });

    const painted = field("fine");
    painted.add(surveyed("paint"));

    // Between the barriers the survey is what there is; the map's roads there are a line down the middle.
    const tarmac = field("fine");
    const joined = countNodes(streets);
    const isEnd = (point: [number, number]) => joined.get(nodeKey(point)) === 1;
    const driven = (isThrough: boolean) => {
      for (const { area, highway, points, lanes } of streets) {
        if (!area && (highway !== "service") === isThrough) tarmac.line(onPlane(points), lanes, { from: isEnd(points[0]), to: isEnd(points[points.length - 1]) });
      }
    };
    driven(false);
    // Ground a town's survey lays under its streets is no reason to cut them.
    if (!paint.town) driven(true);
    for (const mask of ways.masks) if (mask.kind === "tarmac") tarmac.add([onPlane(mask.polygon)]);
    if (survey.grounds) {
      // A lane inside a car park is the same tarmac as the bays beside it.
      for (const { points } of surfaces("paved")) tarmac.cut([onPlane(points)]);
      tarmac.cut(grounds("paved"));
    }
    if (paint.town) driven(true);
    // A survey of the whole property shows how much of an old airfield is still paved.
    if (!survey.grounds) for (const kind of ["runway", "taxiway"] as const) {
      for (const way of surfaces(kind)) tarmac.line(onPlane(way.points), AIRFIELD_WIDTH_M[kind]);
    }
    tarmac.cut(lap);
    tarmac.cut(outline);
    tarmac.add(grounds("tarmac"));

    const asphalt = field("fine");
    for (const way of surfaces("kart")) asphalt.line(onPlane(way.points), KART_WIDTH_M);
    const drawn = (way: SurfaceWay) =>
      way.points.every(([lon, lat]) => survey.asphalt.some((ring) => pointInPolygon(lon, lat, ring)));
    for (const way of surfaces("raceway")) if (!drawn(way)) asphalt.line(onPlane(way.points), RACEWAY_WIDTH_M);
    asphalt.cut(lap);
    asphalt.cut(outline);
    asphalt.add(grounds("asphalt"));
    asphalt.add(surveyed("asphalt"));

    return [[paved, concrete, lawns], [painted, tarmac, asphalt]];
  };

  const [broad, fine] = await draw((of) => field(of === "fine" ? FINE_PX : paint.town ? TOWN_PX : BROAD_PX));
  /** By the lap the same again, on a grid fine enough for the tip of a wedge: a tile where there is an edge, the nearest first. */
  const writeNear = async (): Promise<GroundMap["near"]> => {
    const [cols, texels] = [Math.ceil(widthM / NEAR.tileM), NEAR.tileM / NEAR.texelM];
    const line = onPlane(coords);
    const beside: { col: number; row: number; away: number }[] = [];
    for (let row = 0; row * NEAR.tileM < depthM; row++) {
      for (let col = 0; col < cols; col++) {
        const middle = { x: minX + (col + 0.5) * NEAR.tileM, z: minZ + (row + 0.5) * NEAR.tileM };
        const away = Math.min(...line.map((b, i) => segmentDistance(middle.x, middle.z, line.at(i - 1)!.x, line.at(i - 1)!.z, b.x, b.z)));
        if (away < NEAR.reachM) beside.push({ col, row, away });
      }
    }
    const [col0, row0] = [Math.min(...beside.map(({ col }) => col)), Math.min(...beside.map(({ row }) => row))];
    const across = (Math.max(...beside.map(({ col }) => col)) + 1 - col0) * texels + 2;
    const down = (Math.max(...beside.map(({ row }) => row)) + 1 - row0) * texels + 2;
    const corner = { x: minX + col0 * NEAR.tileM - NEAR.texelM, z: minZ + row0 * NEAR.tileM - NEAR.texelM };
    const layers = await draw(() => new DistanceField(across, down, corner, NEAR.texelM, NEAR.rangeM));
    const fields = layers.flat();
    // One texel of the neighbours' all round, or the tile's edge shows.
    const side = texels + 2;
    const tiles = beside
      .map((tile) => ({ ...tile, from: (tile.row - row0) * texels * across + (tile.col - col0) * texels }))
      .filter(({ from }) => fields.some(({ values }) => {
        for (let i = 0; i < side * side; i++) if (Math.abs(values[from + Math.floor(i / side) * across + (i % side)]) < NEAR.rangeM) return true;
        return false;
      }))
      .sort((a, b) => a.away - b.away)
      .slice(0, NEAR.maxTiles);
    const perRow = Math.ceil(Math.sqrt(tiles.length));
    const [width, height] = [perRow * side, Math.ceil(tiles.length / perRow) * side];
    const files = await Promise.all(layers.map(async (three, n) => {
      const pixels = new Uint8Array(width * height * 3);
      tiles.forEach(({ from }, t) => {
        const to = Math.floor(t / perRow) * side * width + (t % perRow) * side;
        for (let i = 0; i < side * side; i++) {
          const [r, c] = [Math.floor(i / side), i % side];
          three.forEach(({ values }, channel) => {
            pixels[(to + r * width + c) * 3 + channel] = Math.round(127.5 * (1 + values[from + r * across + c] / NEAR.rangeM));
          });
        }
      });
      const file = `ground-near-${n ? "upper" : "lower"}.webp`;
      await sharp(pixels, { raw: { width, height, channels: 3 } }).webp({ lossless: true }).toFile(join(outDir, file));
      return { file };
    }));
    return { files, tileM: NEAR.tileM, texelM: NEAR.texelM, rangeM: NEAR.rangeM, perRow, cols, cells: tiles.map(({ col, row }) => row * cols + col) };
  };

  return {
    minX,
    minZ,
    widthM,
    depthM,
    rangeM: EDGE_RANGE_M,
    base: paint.base,
    sky: paint.sky,
    daylight: paint.daylight,
    asphalt: paint.asphalt,
    walkM: paint.town?.walkM,
    layers: [
      { file: await write("ground-broad.webp", broad), colors: [paint.paved, paint.concrete, paint.green] },
      { file: await write("ground-fine.webp", fine), colors: [paint.painted, paint.tarmac, paint.asphalt] },
    ],
    art: survey.art.length ? await writeArt("ground-art.webp") : undefined,
    detail: survey.detail && (await writeDetail("ground-detail.webp", survey.detail)),
    // Guessed gardens are a share of the town at large, which a window of it does not know.
    near: survey.outline && !hasGardens ? await writeNear() : undefined,
  };
}
