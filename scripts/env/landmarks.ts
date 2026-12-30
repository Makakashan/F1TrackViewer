/**
 * Buildings a circuit is recognised by, built instead of the boxes the map gives them:
 * grandstands with a rake and a roof, pit buildings under a tensile roof, a round tower,
 * flats behind balconies.
 */

import { ShapeUtils, SplineCurve, Vector2 } from "three";

import { TRACK_SURFACE_RAISE } from "../../src/lib/scene-config";
import { balconyPits, observationTower, sailStand, seatBowl, type SeatTier } from "./austin";
import { deckBridge, latticeGrove, letteredStand, pole, roofGarden, screenTower, twinLamp, type DeckBridge, type LetteredStand, type RoofGarden } from "./jeddah";
import { hospitality, latticeRoof, latticeTree, lightMast, longStand, paddockGate, pitBuilding, teamHouses } from "./lusail";
import { biosphere, finnedDrum, glassHall, pyramidRoof, suites, timberPits, type GlassHall, type PyramidRoof, type Suites, type TimberPits } from "./montreal";
import { addFlatTriangle, createMesh, type Mesh } from "./mesh";
import type { ScenePlane } from "./plane";
import { toLinear } from "./props";
import { podium, type PodiumStyle } from "./podiums";
import { airDome, amphitheatre, carport, mediaCentre } from "./sakhir";
import { shed, type Shed } from "./sheds";
import { beamStand, openTent, raceTower, redStand, stageTowers, tentedPits, timberedHouse, type BeamStand, type TimberedHouse } from "./spa";
import { bigScreen, bull, pleatedStand, ringPits, standingLetters, type BigScreen, type PleatedStand } from "./spielberg";
import { lodge, roadBridge, skybridge, wing } from "./trackside";
import { foldedStand, marquee, radioMast, terracePits } from "./zandvoort";

type LonLat = [number, number];

interface Straight {
  /** The face towards the track, walked with the building on the right. */
  front: [LonLat, LonLat];
  depthM: number;
  /** How far its back reaches past each end of the front, by the metre of depth: it closes the wedge between two that meet at an angle. */
  flare?: [number, number];
  /** Height over the sea of what it stands on, where that is a deck over water and not the ground. */
  baseM?: number;
}

export type Landmark = { note?: string } & (
  | (Straight & { kind: "tent-stand"; bays: number; /** Lantern towers behind the roof, one to a bay. */ lanterns?: boolean })
  | (Straight & { kind: "truss-stand" })
  | (Straight & { kind: "scaffold-stand" } & Scaffold)
  | (Straight & { kind: "folded-stand" })
  | (Straight & { kind: "terrace-pits"; teams: [number, number][] })
  | (Straight & { kind: "balcony-pits"; teams: [number, number][] })
  | (Straight & { kind: "sail-stand" })
  /** The front is where its pipes come down, the stage before it. */
  | (Straight & { kind: "observation-tower" })
  | { kind: "seat-bowl"; centre: LonLat; tiers: SeatTier[]; color: string; shade: string }
  | (Straight & { kind: "marquee"; heightM: number; ridgeM?: number; glazed?: boolean; color?: string })
  /** Under a saw-toothed white roof on thin posts. */
  | (Straight & { kind: "canopy-stand" })
  /** A stretched roof with nothing under it but what else stands there. */
  | (Straight & { kind: "sails"; heightM: number; masts: number })
  | (Straight & { kind: "wing" })
  | (Straight & { kind: "pleated-stand" } & PleatedStand)
  | (Straight & { kind: "beam-stand" } & BeamStand)
  | (Straight & { kind: "red-stand"; seatsM: [number, number]; eaveM: number })
  | (Straight & { kind: "tented-pits"; teams: [number, number][] })
  /** Only a roof, over what else stands there. */
  | (Straight & { kind: "open-tent"; heightM: number; ridgeM: number })
  | (Straight & { kind: "stage-towers" })
  | (Straight & { kind: "timbered-house" } & TimberedHouse)
  | (Straight & { kind: "ring-pits"; teams: [number, number][] })
  /** `headingDeg` is the compass bearing it leaps on. */
  | { kind: "bull"; centre: LonLat; headingDeg: number }
  | (Straight & { kind: "letters"; text: string; color: string })
  | (Straight & { kind: "big-screen" } & BigScreen)
  | (Straight & { kind: "skybridge"; deckM: number; legs: number[] })
  | (Straight & { kind: "lodge" })
  /** A lane over the lap, foot to foot; its girders lie between `spanM` along it. */
  | (Straight & { kind: "road-bridge"; spanM: [number, number]; hoarding?: string })
  /** `topM` is over the ground; the ball goes on under it. */
  | { kind: "biosphere"; centre: LonLat; radiusM: number; topM: number }
  | { kind: "finned-drum"; centre: LonLat; radiusM: number; heightM: number }
  | (Straight & { kind: "glass-hall" } & GlassHall)
  | (Straight & { kind: "suites" } & Suites)
  | (Straight & { kind: "pyramid-roof" } & PyramidRoof)
  /** `teams` are the stretches where the pit lane draws the garages itself. */
  | (Straight & { kind: "pit-building"; teams: [number, number][] })
  /** `ramps` are how far along it one winds up behind, and the way round it goes. */
  | (Straight & { kind: "long-stand"; ramps: number[] })
  | (Straight & { kind: "team-houses"; count: number })
  | (Straight & { kind: "paddock-gate" })
  | (Straight & { kind: "hospitality"; heightM: number })
  /** Woven bars over a ramp, on that many pairs of trees. */
  | (Straight & { kind: "lattice-roof"; heightM: number; pairs: number })
  | { kind: "lattice-tree"; centre: LonLat; radiusM: number; heightM: number }
  /** `halfM` is half the side of the square its feet stand on. */
  | { kind: "radio-mast"; centre: LonLat; heightM: number; halfM: number; /** Painted for aircraft, in seven bands. */ bands?: [string, string] }
  /** Floodlights, each with its height and the compass bearing it faces. `twin` ones are a street's: a lamp to each side of an arm. */
  | { kind: "light-masts"; twin?: true; at: [lon: number, lat: number, heightM: number, bearingDeg: number][] }
  | (Straight & { kind: "roof-garden" } & RoofGarden)
  /** Woven timber on trunks, in pairs that stand `rows` deep. */
  | (Straight & { kind: "lattice-grove"; heightM: number; rows: number[] })
  | (Straight & { kind: "lettered-stand" } & LetteredStand)
  | (Straight & { kind: "timber-pits" } & TimberPits)
  /** `topsM` are over the ground at the line's first point; `legs` number points of the line. */
  | { kind: "deck-bridge"; line: LonLat[]; topsM: number[]; widthM: number; style: DeckBridge["style"]; color?: string; crownsM?: number[]; legs: number[] }
  | { kind: "screen-tower"; centre: LonLat; sides: number; radiusM: number; heightM: number; bearingDeg: number }
  | { kind: "pole"; centre: LonLat; heightM: number; radiusM: number; color?: string }
  /** Low walls and terraces, as high over the ground as they are. */
  | { kind: "plinths"; outlines: LonLat[][]; heightM: number; color?: string }
  | (Straight & { kind: "tent-hall"; heightM: number; bays: number; /** Masts under the roof of each bay. */ masts: number; /** Metres between bays, where a plain block stands. */ blockM: number })
  | (Straight & { kind: "media-centre" })
  /** A roof over parked cars on a row of posts. */
  | (Straight & { kind: "carport"; heightM: number })
  /** Rows cut into a hill round a stage, between two compass bearings from it. */
  | { kind: "amphitheatre"; centre: LonLat; radiiM: [number, number]; bearings: [number, number]; heightM: number }
  /** Cloth held up by air: an ellipsoid's upper half. */
  | { kind: "air-dome"; centre: LonLat; radiusM: number; heightM: number }
  /** Walked with the crowd on the left. */
  | (Straight & { kind: "podium"; style: PodiumStyle })
  | (Straight & { kind: "block"; heightM: number; color?: string; top?: string })
  /** A hall, a workshop, a tent: told by its roof, doors and windows. */
  | (Straight & { kind: "shed" } & Shed)
  | ({ kind: "storeys" } & Storeys)
  /** Caissons facing the sea, walked with the sea on the left. Heights over the sea. */
  | { kind: "sea-wall"; line: LonLat[]; heightM: number; plain?: boolean }
  /** Boulders heaped against a shore, walked with the sea on the left. Heights over the sea. */
  | { kind: "riprap"; line: LonLat[]; widthM: number; topM: number }
  /** A bed of bushes on a roof, where no tree of the town's can stand. `topM` is their height over the sea. */
  | { kind: "shrubs"; line: LonLat[]; widthM: number; topM: number }
  /** A deck with an upright edge down to `footM`, or to the sea: what the terrain raster is too coarse for. `topM` may be given corner by corner, where it slopes. One that `hangs` has an underside. */
  | { kind: "slab"; outline: LonLat[]; topM: number | number[]; /** One level, or one to a corner, as the top. */ footM?: number | number[]; hangs?: boolean; color?: string; top?: string }
  /** Sunshades on a terrace. `baseM` is its height over the sea. */
  | { kind: "parasols"; at: LonLat[]; baseM?: number; color?: string }
  | { kind: "round-tower"; centre: LonLat; radiusM: number; floors: number }
  | { kind: "race-tower"; centre: LonLat; radiusM: number; heightM: number }
  /** A retaining wall on arches, walked with the open side on the left. `tops` are the wall's heights over the sea at the line's points. */
  | { kind: "arcade"; line: LonLat[]; tops: number[]; footM: number; everyM: number; archM: number }
  /** A roof swept up from a square with its corners cut to a lantern. Heights over the sea. */
  | { kind: "dome"; centre: LonLat; headingDeg: number; halfM: number; footM: number; eaveM: number; topM: number; color: string }
  /** An open belfry under a little dome and a finial. Heights over the sea; the dome starts at `capM`. */
  | { kind: "turret"; centre: LonLat; radiusM: number; footM: number; capM: number; topM: number; color?: string; cap?: string }
);

interface Scaffold {
  /** Its last row, where that was measured. */
  topM?: number;
  /** Its first row, on poles where that is high. */
  firstM?: number;
  /** Two shades of its benches. */
  seats?: string[];
  /** Those of some of its blocks, by number from the front's start, where they are others. */
  others?: { seats: string[]; blocks: number[] };
  /** Those before the walk across its middle, where they are others. */
  low?: string[];
  /** Blocks between white stairs, each with a way in from below. */
  blocks?: number;
  /** The colour of a row of them along its top. */
  flags?: string;
  /** Hung over its front and ends. */
  cloth?: string;
}

/** Glass set back behind the edges of its floors. */
interface Storeys {
  outline: LonLat[];
  /** Open courts inside it, with balconies all round. */
  courts?: LonLat[][];
  floors: number;
  floorM?: number;
  /** Height over the sea of what it stands on, where that is a deck and not the ground. */
  baseM?: number;
  /** Open height under it, where it stands on columns. */
  stiltsM?: number;
  /** Columns before the glass, this far apart, where it has no stilts. */
  columnsM?: number;
  /** The only places it has columns, where a road runs under it. */
  piers?: LonLat[];
  /** Walls between the balconies, this far apart. */
  finsM?: number;
  /** Sides that are a plain wall, by the outline's corner they start from. */
  blank?: number[];
  /** Blinds down over some of the balconies, on the sides named the same way. Needs `finsM`. */
  awnings?: { color: string; sides: number[] };
  /** Every other floor ends this much further in. */
  staggerM?: number;
  color?: string;
  glass?: string;
  roof?: string;
}

const CREAM = "#fbf5e8";
const CREAM_UNDER = "#f3e3c2";
const STONE = "#e2d3b6";
const STONE_SHADE = "#a8957a";
const ARCH_SHADE = "#5d5347";
const GLASS = "#5b6874";
/** Glass in the shade of a balcony: near enough to the walls not to shimmer from afar. */
const GLASS_PALE = "#97a0a6";
const STEEL = "#eceae4";
const CONCRETE = "#ebe7de";
const CONCRETE_SHADE = "#a9a79f";
const SEATS = ["#a3aec4", "#8f9cb6"];
const SEATS_NAVY = ["#5a6a90", "#4c5b80"];
const SEATS_BLUE = ["#3f66ad", "#36599a"];
const FLAG_RED = "#ce1126";
const SHADE = "#2b2d33";
/** The shade under a stand, through the poles behind it. */
const SCAFFOLD = "#6f7378";

type Point = [number, number, number];
type Facing = [number, number, number];

/** Where along, how far back and how high, in a building's own terms. */
export interface Frame {
  at(u: number, v: number, y: number): Point;
  along: Facing;
  back: Facing;
}

const UP: Facing = [0, 1, 0];
const DOWN: Facing = [0, -1, 0];
const minus = ([x, y, z]: Facing): Facing => [-x, -y, -z];

export class Builder {
  readonly mesh: Mesh = { ...createMesh(), albedo: [] };

  paint(hex: string) {
    const value = Number.parseInt(hex.slice(1), 16);
    const color = [value >> 16, (value >> 8) & 255, value & 255].map(toLinear);
    const { albedo, positions } = this.mesh;
    while (albedo!.length < positions.length) albedo!.push(...color);
  }

  /** Level, and seen from the side `toward` looks from. */
  flat(corners: Point[], toward: Facing, color: string) {
    const [a, b, c] = corners;
    const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    if (up * toward[1] >= 0) addFlatTriangle(this.mesh, ...a, ...b, ...c);
    else addFlatTriangle(this.mesh, ...a, ...c, ...b);
    this.paint(color);
  }

  /** Corners in order round the face, drawn on the side `toward` looks from. */
  quad(a: Point, b: Point, c: Point, d: Point, toward: Facing, color: string) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const facing =
      (u[1] * v[2] - u[2] * v[1]) * toward[0] + (u[2] * v[0] - u[0] * v[2]) * toward[1] + (u[0] * v[1] - u[1] * v[0]) * toward[2];
    const [q, s] = facing >= 0 ? [b, d] : [d, b];
    addFlatTriangle(this.mesh, ...a, ...q, ...c);
    addFlatTriangle(this.mesh, ...a, ...c, ...s);
    this.paint(color);
  }

  box(f: Frame, [u0, u1]: number[], [v0, v1]: number[], [y0, y1]: number[], color: string, top = color) {
    const p = f.at;
    this.quad(p(u0, v0, y1), p(u1, v0, y1), p(u1, v1, y1), p(u0, v1, y1), UP, top);
    this.quad(p(u0, v0, y0), p(u1, v0, y0), p(u1, v0, y1), p(u0, v0, y1), minus(f.back), color);
    this.quad(p(u0, v1, y0), p(u1, v1, y0), p(u1, v1, y1), p(u0, v1, y1), f.back, color);
    this.quad(p(u0, v0, y0), p(u0, v1, y0), p(u0, v1, y1), p(u0, v0, y1), minus(f.along), color);
    this.quad(p(u1, v0, y0), p(u1, v1, y0), p(u1, v1, y1), p(u1, v0, y1), f.along, color);
  }

  /** A square bar between two points; which way it is turned does not show at this size. */
  bar(a: Point, b: Point, half: number, color: string) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const length = Math.hypot(...d);
    const flat = Math.hypot(d[0], d[2]);
    const side: Facing = flat > 1e-6 ? [-d[2] / flat, 0, d[0] / flat] : [1, 0, 0];
    const lift: Facing = [
      (d[1] * side[2] - d[2] * side[1]) / length,
      (d[2] * side[0] - d[0] * side[2]) / length,
      (d[0] * side[1] - d[1] * side[0]) / length,
    ];
    const off = (p: Point, s: number, l: number): Point => [
      p[0] + (side[0] * s + lift[0] * l) * half,
      p[1] + (side[1] * s + lift[1] * l) * half,
      p[2] + (side[2] * s + lift[2] * l) * half,
    ];
    for (const [s0, l0, s1, l1] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) {
      const out: Facing = [0, 1, 2].map((i) => side[i] * (s0 + s1) + lift[i] * (l0 + l1)) as Facing;
      this.quad(off(a, s0, l0), off(a, s1, l1), off(b, s1, l1), off(b, s0, l0), out, color);
    }
  }

  /** Stretched cloth: a grid of points with smooth light, seen from above and from under. */
  cloth(rows: Point[][], closed = false, [over, under] = [CREAM, CREAM_UNDER]) {
    const { mesh } = this;
    const [n, m] = [rows.length, rows[0].length];
    const normals = rows.map((row, i) =>
      row.map((_, j) => {
        const i0 = closed ? (i + n - 1) % n : Math.max(0, i - 1);
        const i1 = closed ? (i + 1) % n : Math.min(n - 1, i + 1);
        const [a, b] = [rows[i0][j], rows[i1][j]];
        const [c, d] = [row[Math.max(0, j - 1)], row[Math.min(m - 1, j + 1)]];
        const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const [vx, vy, vz] = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
        const normal = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
        const length = Math.hypot(...normal) * (normal[1] < 0 ? -1 : 1) || 1;
        return normal.map((value) => value / length);
      }),
    );
    for (const side of [1, -1]) {
      const base = mesh.positions.length / 3;
      rows.forEach((row, i) =>
        row.forEach((point, j) => {
          // A hand's breadth apart, or the two skins flicker.
          mesh.positions.push(point[0], point[1] + (side > 0 ? 0.08 : 0), point[2]);
          mesh.normals.push(...normals[i][j].map((value) => value * side));
        }),
      );
      this.paint(side > 0 ? over : under);
      for (let i = 0; i < (closed ? n : n - 1); i++) {
        for (let j = 0; j + 1 < m; j++) {
          const [a, b, c, d] = [base + i * m + j, base + ((i + 1) % n) * m + j, base + ((i + 1) % n) * m + j + 1, base + i * m + j + 1];
          this.cell(a, b, c, side);
          this.cell(a, c, d, side);
        }
      }
    }
  }

  private cell(a: number, b: number, c: number, side: number) {
    const p = this.mesh.positions;
    const up = (p[b * 3 + 2] - p[a * 3 + 2]) * (p[c * 3] - p[a * 3]) - (p[b * 3] - p[a * 3]) * (p[c * 3 + 2] - p[a * 3 + 2]);
    if (up * side >= 0) this.mesh.indices.push(a, b, c);
    else this.mesh.indices.push(a, c, b);
  }
}

const CANOPY = { bayM: 5, pitchM: 1.1, wallM: 2.4, wall: "#35524c" };

const ease = (t: number) => t * t * (3 - 2 * t);
/** Cloth hung from a mast: steep at the mast, flat away from it. */
const mast = (d: number, reach: number) => Math.max(0, 1 - d / reach) ** 2.4;
/** 0 at the ends of each of `count` spans, 1 in the middle. */
const span = (t: number, count: number) => Math.abs(Math.sin(Math.PI * t * count));

const grid = (n: number, m: number, at: (s: number, t: number) => Point) =>
  Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => at(i / n, j / m)));

/** The seats, their end walls, and the wall under the first row. */
function rake(b: Builder, f: Frame, length: number, v0: number, v1: number, y0: number, y1: number, rows: number, colors: string[], wall = STONE, [starts, ends] = [true, true]) {
  const p = f.at;
  b.quad(p(0, v0, 0), p(length, v0, 0), p(length, v0, y0), p(0, v0, y0), minus(f.back), wall);
  for (let row = 0; row < rows; row++) {
    const [va, vb] = [row, row + 1].map((i) => v0 + ((v1 - v0) * i) / rows);
    const [ya, yb] = [row, row + 1].map((i) => y0 + ((y1 - y0) * i) / rows);
    const color = colors[row % colors.length];
    b.quad(p(0, va, ya), p(length, va, ya), p(length, va, yb), p(0, va, yb), minus(f.back), color);
    b.quad(p(0, va, yb), p(length, va, yb), p(length, vb, yb), p(0, vb, yb), UP, color);
    if (starts) b.quad(p(0, va, 0), p(0, vb, 0), p(0, vb, yb), p(0, va, yb), minus(f.along), wall);
    if (ends) b.quad(p(length, va, 0), p(length, vb, 0), p(length, vb, yb), p(length, va, yb), f.along, wall);
  }
}

/** A stand under one long tent: seats, a glazed level behind them, arched beams, lantern towers. */
function tentStand(b: Builder, f: Frame, length: number, depth: number, bays: number, lanterns: boolean) {
  const bay = length / bays;
  const [seats, rooms] = [depth * 0.5, depth * 0.84];
  const deck = 9.4;
  const roomTop = 15;
  rake(b, f, length, 1, seats, 2, deck, 14, SEATS);
  b.box(f, [0, length], [seats, depth], [0, deck], STONE);
  b.box(f, [1, length - 1], [seats + 1.2, rooms], [deck, roomTop], STEEL);
  const p = f.at;
  for (let i = 0; i < bays; i++) {
    const [u0, u1] = [i * bay + 1.4, (i + 1) * bay - 1.4];
    for (const [y0, y1] of [[deck + 0.3, deck + 2.6], [deck + 3.2, roomTop - 0.4]]) {
      b.quad(p(u0, seats + 1.15, y0), p(u1, seats + 1.15, y0), p(u1, seats + 1.15, y1), p(u0, seats + 1.15, y1), minus(f.back), GLASS);
    }
    // The concourse behind is an arcade.
    const arches = 3;
    for (let k = 0; k < arches; k++) {
      const mid = i * bay + ((k + 0.5) * bay) / arches;
      const half = bay / arches / 2 - 1.6;
      for (const [y0, y1] of [[0, 3.6], [4.8, 8.4]]) {
        b.quad(p(mid - half, depth + 0.05, y0), p(mid + half, depth + 0.05, y0), p(mid + half, depth + 0.05, y1), p(mid - half, depth + 0.05, y1), f.back, STONE_SHADE);
      }
    }
  }

  const tower = depth * 0.95;
  const backEdge = depth + 8;
  const roofAt = (u: number, t: number): Point => {
    const s = u / length;
    // Arched beams push the front edge out between the points they stand on.
    const lip = -1.5 - 2 * span(s, bays * 3);
    const tail = backEdge - 3.2 * span(s, bays);
    const v = lip + (tail - lip) * t;
    const cone = lanterns ? 6 * mast(Math.hypot(((u / bay) % 1) * bay - bay / 2, v - tower), 13) : 0;
    const ridge = t < 0.5 ? 17.5 + 3 * ease(t / 0.5) : 20.5 - 6.5 * ease((t - 0.5) / 0.5);
    return p(u, v, ridge + 0.9 * span(s, bays * 3) * (1 - t) + cone);
  };
  b.cloth(grid(bays * 18, 14, (s, t) => roofAt(s * length, t)));
  for (let i = 0; i <= bays * 3; i++) {
    const u = (i / (bays * 3)) * length;
    const inside = Math.min(length - 0.01, Math.max(0.01, u));
    for (let k = 0; k < 6; k++) {
      const [q, r] = [roofAt(inside, k / 8), roofAt(inside, (k + 1) / 8)];
      b.bar([q[0], q[1] - 0.35, q[2]], [r[0], r[1] - 0.35, r[2]], 0.18, STEEL);
    }
    if (i % 3 === 0) b.bar(p(inside, rooms + 0.6, deck), p(inside, rooms + 0.6, 19), 0.4, STEEL);
  }
  if (!lanterns) return;
  for (let i = 0; i < bays; i++) {
    const [u, half] = [(i + 0.5) * bay, 2.8];
    const corners = [[-half, -half], [half, -half], [half, half], [-half, half]];
    corners.forEach(([du, dv], k) => {
      const [eu, ev] = corners[(k + 1) % 4];
      b.bar(p(u + du, tower + dv, 17), p(u + du, tower + dv, 33), 0.32, STEEL);
      for (const y of [25.5, 28.6, 31.8]) b.bar(p(u + du, tower + dv, y), p(u + eu, tower + ev, y), y > 31 ? 0.45 : 0.16, STEEL);
    });
  }
}

/** Seats under a flat roof hung from masts leaning out behind it. */
function trussStand(b: Builder, f: Frame, length: number, depth: number) {
  const p = f.at;
  const top = 8.5;
  rake(b, f, length, 0.5, depth * 0.8, 1.8, top, 12, SEATS_NAVY);
  b.quad(p(0, depth * 0.8, 0), p(length, depth * 0.8, 0), p(length, depth * 0.8, top + 1.2), p(0, depth * 0.8, top + 1.2), f.back, STEEL);
  const [front, back] = [12.6, 11.2];
  b.quad(p(-1, -1.5, front), p(length + 1, -1.5, front), p(length + 1, depth, back), p(-1, depth, back), UP, CREAM);
  b.quad(p(-1, -1.5, front - 0.3), p(length + 1, -1.5, front - 0.3), p(length + 1, depth, back - 0.3), p(-1, depth, back - 0.3), DOWN, CREAM_UNDER);
  b.quad(p(-1, -1.5, front - 0.3), p(length + 1, -1.5, front - 0.3), p(length + 1, -1.5, front), p(-1, -1.5, front), minus(f.back), STEEL);
  const count = Math.max(2, Math.round(length / 9));
  for (let i = 0; i <= count; i++) {
    const u = (i / count) * length;
    b.bar(p(u, depth * 0.8 + 0.4, 0), p(u, depth + 2.5, 15.5), 0.22, STEEL);
    b.bar(p(u, depth + 2.5, 15.5), p(u, 1, front + 0.2), 0.12, STEEL);
    b.bar(p(u, depth + 2.5, 15.5), p(u, depth + 5.5, 0), 0.14, STEEL);
  }
}

/** Open seats on scaffolding, put up for the race. */
function scaffoldStand(b: Builder, f: Frame, length: number, depth: number, { seats = SEATS_BLUE, others, low, blocks = 1, flags, cloth, topM, firstM = 1.4 }: Scaffold) {
  const p = f.at;
  const rows = Math.max(3, Math.round(depth / 0.9));
  const top = topM ?? firstM + depth * 0.45;
  const walk = Math.round(rows * 0.42);
  const isOther = (block: number) => !!others?.blocks.includes(block);
  for (let from = 0, to = 1; from < blocks; from = to++) {
    while (to < blocks && isOther(to) === isOther(from)) to++;
    const [u0, u1] = [from, to].map((block) => (block / blocks) * length);
    const colors: string[] = Array.from({ length: rows }, (_, row) => (isOther(from) ? others!.seats : low && row < walk ? low : seats)[row % 2]);
    rake(b, { ...f, at: (u, v, y) => p(u0 + u, v, y) }, u1 - u0, 0, depth, firstM, top, rows, colors, cloth, [from === 0, to === blocks]);
  }
  // A cloth all over the back, and the rail of the last row above it.
  b.quad(p(0, depth, 0), p(length, depth, 0), p(length, depth, top + 1.1), p(0, depth, top + 1.1), f.back, cloth ? SCAFFOLD : STEEL);
  b.quad(p(0, depth - 0.05, top), p(length, depth - 0.05, top), p(length, depth - 0.05, top + 1.1), p(0, depth - 0.05, top + 1.1), minus(f.back), STEEL);

  if (cloth) {
    // Its poles show against the cloth from behind.
    for (let i = 0, poles = Math.round(length / 5); i <= poles; i++) b.bar(p((i / poles) * length, depth + 0.1, 0), p((i / poles) * length, depth + 0.1, top + 1.1), 0.09, STEEL);
    for (let y = 2.5; y < top; y += 2.5) b.bar(p(0, depth + 0.1, y), p(length, depth + 0.1, y), 0.07, STEEL);
  }

  const rowM = depth / rows;
  /** Over the edges of the steps, so nothing of them comes through. */
  const over = (v: number) => firstM + ((v + rowM) / depth) * (top - firstM) + 0.06;
  for (let block = 1; block < blocks; block++) {
    const u = (block / blocks) * length;
    b.quad(p(u - 0.7, 0, over(0)), p(u + 0.7, 0, over(0)), p(u + 0.7, depth - rowM, over(depth - rowM)), p(u - 0.7, depth - rowM, over(depth - rowM)), UP, STEEL);
    const [v0, v1] = [walk * rowM, (walk + 2) * rowM];
    b.box(f, [u + 0.8, u + 3], [v1, v1 + 0.15], [over(v1), over(v1) + 1], STEEL);
    b.quad(p(u + 0.8, v0, over(v0) + 0.05), p(u + 3, v0, over(v0) + 0.05), p(u + 3, v1, over(v1) + 0.05), p(u + 0.8, v1, over(v1) + 0.05), UP, SHADE);
  }
  for (let i = 0; flags && i <= Math.round(length / 5); i++) {
    const u = 0.2 + ((length - 2.4) * i) / Math.round(length / 5);
    b.bar(p(u, depth + 0.1, top), p(u, depth + 0.1, top + 5), 0.05, STEEL);
    for (const side of [f.back, minus(f.back)]) b.quad(p(u, depth + 0.1, top + 3.4), p(u + 2.1, depth + 0.1, top + 3.2), p(u + 2.1, depth + 0.1, top + 4.7), p(u, depth + 0.1, top + 4.9), side, flags);
  }
}

/** Blue seats on a green wall, and over them a roof of little pitches, open to the road. */
function canopyStand(b: Builder, f: Frame, length: number, depth: number) {
  const p = f.at;
  const seats = Math.max(depth * 0.6, depth - 5);
  const top = CANOPY.wallM + seats * 0.42;
  rake(b, f, length, 0.5, seats, CANOPY.wallM, top, Math.max(5, Math.round(seats / 1.1)), SEATS_BLUE, CANOPY.wall);
  b.quad(p(0, seats, 0), p(length, seats, 0), p(length, seats, top + 1.1), p(0, seats, top + 1.1), f.back, CANOPY.wall);
  const roofAt = (v: number) => top + 5.4 - (v / depth) * 2.4;
  const [lip, tail] = [-1.2, depth + 0.6];
  const bays = Math.max(2, Math.round(length / CANOPY.bayM));
  for (let i = 0; i < bays; i++) {
    const [u0, u1, u2] = [0, 0.5, 1].map((t) => ((i + t) / bays) * length);
    const ridge = (v: number) => p(u1, v, roofAt(v) + CANOPY.pitchM);
    for (const u of [u0, u2]) {
      b.quad(p(u, lip, roofAt(lip)), ridge(lip), ridge(tail), p(u, tail, roofAt(tail)), UP, STEEL);
    }
    b.quad(p(u0, lip, roofAt(lip) - 0.3), p(u2, lip, roofAt(lip) - 0.3), p(u2, tail, roofAt(tail) - 0.3), p(u0, tail, roofAt(tail) - 0.3), DOWN, CONCRETE_SHADE);
    b.quad(p(u0, lip, roofAt(lip) - 0.3), p(u2, lip, roofAt(lip) - 0.3), ridge(lip), p(u0, lip, roofAt(lip)), minus(f.back), STEEL);
    b.quad(p(u0, tail, roofAt(tail) - 0.3), p(u2, tail, roofAt(tail) - 0.3), ridge(tail), p(u0, tail, roofAt(tail)), f.back, STEEL);
  }
  const posts = Math.max(1, Math.round(length / (2 * CANOPY.bayM)));
  for (let i = 0; i <= posts; i++) {
    const u = Math.min(length - 0.3, Math.max(0.3, (i / posts) * length));
    b.bar(p(u, 0.2, 0), p(u, 0.2, roofAt(0.2) - 0.3), 0.12, STONE_SHADE);
    b.bar(p(u, depth - 0.4, 0), p(u, depth - 0.4, roofAt(depth) - 0.3), 0.16, STONE_SHADE);
  }
}

/** A stretched roof over masts, and the struts of its front edge. */
function sails(b: Builder, f: Frame, from: number, wide: number, depth: number, height: number, masts: number) {
  const p = f.at;
  const cell = wide / masts;
  b.cloth(
    grid(masts * 8, 10, (s, t) => {
      const front = -3.4 + 1.1 * span(s, masts);
      const rear = depth + 1.6 - 0.8 * span(s, masts);
      const v = front + (rear - front) * t;
      const u = s * wide;
      const cone = 4.6 * mast(Math.hypot((((u / cell) % 1) - 0.5) * cell, v - depth * 0.42), Math.min(cell, depth) * 0.62);
      return p(from + u, v, height + 0.7 + 1.1 * span(t, 1) + cone);
    }),
  );
  for (let k = 0; k < masts; k++) {
    const u = from + (k + 0.5) * cell;
    b.bar(p(u, depth * 0.42, 0), p(u, depth * 0.42, height + 7.6), 0.14, STEEL);
    b.bar(p(from + k * cell + 0.2, -3.1, height + 0.7), p(from + k * cell + 0.2, 0.4, height * 0.7), 0.12, STEEL);
  }
}

/** Rooms under stretched roofs, bay after bay, with a plain block between two of them. */
function tentHall(b: Builder, f: Frame, length: number, depth: number, height: number, bays: number, masts: number, block: number) {
  const p = f.at;
  b.box(f, [0, length], [0, depth], [0, height * 0.42], STONE);
  b.box(f, [0, length], [2.4, depth], [height * 0.42, height], STONE);
  // A gallery all along the upper floor, over the garages.
  b.quad(p(0.6, 2.35, height * 0.42 + 0.5), p(length - 0.6, 2.35, height * 0.42 + 0.5), p(length - 0.6, 2.35, height - 0.7), p(0.6, 2.35, height - 0.7), minus(f.back), GLASS);
  b.box(f, [0, length], [0, 0.12], [height * 0.42, height * 0.42 + 1], STEEL);
  b.quad(p(0.6, depth + 0.05, height * 0.5), p(length - 0.6, depth + 0.05, height * 0.5), p(length - 0.6, depth + 0.05, height - 0.8), p(0.6, depth + 0.05, height - 0.8), f.back, GLASS);

  const pitch = (length + block) / bays;
  for (let i = 0; i < bays; i++) {
    const from = i * pitch;
    const wide = pitch - block;
    if (block > 0 && i + 1 < bays) b.box(f, [from + wide, from + pitch], [3.5, depth * 0.68], [height, height + 2.4], STONE);
    sails(b, f, from, wide, depth, height, masts);
  }
}

/** Glass floors between light rings, a crown of tents, and the flag. */
function roundTower(b: Builder, f: Frame, radius: number, floors: number) {
  const storey = 4.1;
  const sides = 32;
  const p = (angle: number, r: number, y: number) => f.at(Math.cos(angle) * r, Math.sin(angle) * r, y);
  const out = (angle: number): Facing => {
    const [a, c] = [p(angle, 1, 0), p(angle, 0, 0)];
    return [a[0] - c[0], 0, a[2] - c[2]];
  };
  const top = floors * storey;
  for (let k = 0; k < sides; k++) {
    const [a0, a1] = [(k / sides) * Math.PI * 2, ((k + 1) / sides) * Math.PI * 2];
    const mid = out((a0 + a1) / 2);
    // Wider towards the top, as the real one is.
    const wide = (y: number) => radius * (0.86 + 0.1 * (y / top));
    b.quad(p(a0, wide(0), 0), p(a1, wide(0), 0), p(a1, wide(top), top), p(a0, wide(top), top), mid, GLASS);
    for (let floor = 1; floor <= floors; floor++) {
      const y = floor * storey;
      const [r0, r1] = [wide(y) - 0.1, wide(y) + 1.5];
      b.quad(p(a0, r1, y - 0.5), p(a1, r1, y - 0.5), p(a1, r1, y), p(a0, r1, y), mid, STEEL);
      b.quad(p(a0, r0, y), p(a1, r0, y), p(a1, r1, y), p(a0, r1, y), UP, STEEL);
      b.quad(p(a0, r0, y - 0.5), p(a1, r0, y - 0.5), p(a1, r1, y - 0.5), p(a0, r1, y - 0.5), DOWN, STONE_SHADE);
    }
    b.quad(p(a0, 0, top), p(a1, wide(top), top), p(a0, wide(top), top), p(a0, 0, top), UP, STONE);
  }
  const spikes = 14;
  const crown = top + 3;
  b.cloth(
    grid(spikes * 6 - 1, 6, (s, t) => {
      const angle = ((s * (spikes * 6 - 1)) / (spikes * 6)) * Math.PI * 2;
      const petal = span(angle / (Math.PI * 2), spikes);
      const r = radius * (0.58 + (0.52 - 0.07 * petal) * t);
      const turn = (((angle / (Math.PI * 2)) * spikes) % 1) - 0.5;
      const away = Math.hypot(((turn + (turn < 0 ? 0.5 : -0.5)) * Math.PI * 2 * radius * 0.84) / spikes, r - radius * 0.84);
      return p(angle, r, crown + 0.4 - 0.8 * t + 3.4 * mast(away, 5));
    }),
    true,
  );
  for (let k = 0; k < spikes; k++) {
    const angle = (k / spikes) * Math.PI * 2;
    b.bar(p(angle, radius * 0.84, top), p(angle, radius * 0.84, crown + 6.5), 0.14, STEEL);
  }
  const pole = top + 17;
  b.bar(f.at(0, 0, top), f.at(0, 0, pole), 0.22, STEEL);
  const [fly, drop, teeth] = [9, 5.4, 5];
  for (const side of [f.back, minus(f.back)]) {
    b.quad(f.at(0, 0, pole), f.at(fly * 0.3, 0, pole), f.at(fly * 0.3, 0, pole - drop), f.at(0, 0, pole - drop), side, STEEL);
    b.quad(f.at(fly * 0.42, 0, pole), f.at(fly, 0, pole), f.at(fly, 0, pole - drop), f.at(fly * 0.42, 0, pole - drop), side, FLAG_RED);
    for (let k = 0; k < teeth; k++) {
      const [y0, y1] = [pole - (drop * k) / teeth, pole - (drop * (k + 1)) / teeth];
      const tip = f.at(fly * 0.42, 0, (y0 + y1) / 2);
      const [a, c] = [f.at(fly * 0.3, 0, y0), f.at(fly * 0.3, 0, y1)];
      b.quad(a, tip, c, a, side, STEEL);
      b.quad(a, f.at(fly * 0.42, 0, y0), tip, a, side, FLAG_RED);
      b.quad(c, tip, f.at(fly * 0.42, 0, y1), c, side, FLAG_RED);
    }
  }
}

/** How far the glass stands back, and how the edge of a floor and its balustrade lie about the floor's level. */
const BALCONY = { recessM: 1.5, underM: 0.35, overM: 0.7 };
const COLUMN = { everyM: 8, halfM: 0.45 };
const FIN_HALF_M = 0.12;
const AWNING_DROP_M = 0.7;

/** The outline with each side moved in by its own distance. */
function inset(ring: Vector2[], by: (side: number) => number): Vector2[] {
  const n = ring.length;
  const sides = ring.map((a, i) => {
    const along = ring[(i + 1) % n].clone().sub(a).normalize();
    const inward = new Vector2(-along.y, along.x);
    return { from: a.clone().addScaledVector(inward, by(i)), along };
  });
  return sides.map((next, i) => {
    const last = sides[(i + n - 1) % n];
    const turn = last.along.cross(next.along);
    if (Math.abs(turn) < 0.05) return next.from;
    const gap = next.from.clone().sub(last.from);
    return last.from.clone().addScaledVector(last.along, gap.cross(next.along) / turn);
  });
}

function storeys(b: Builder, outline: Vector2[], courts: Vector2[][], base: number, options: Omit<Storeys, "piers">, piers?: Vector2[]) {
  const { floors, floorM = 3.3, stiltsM = 0, columnsM = 0, finsM = 0, awnings, blank = [], staggerM = 0 } = options;
  const { color = STEEL, glass = GLASS_PALE, roof = STONE } = options;
  const at = (p: Vector2, y: number): Point => [p.x, base + y, p.y];
  const top = stiltsM + floors * floorM;
  const lid = (rings: Vector2[][], y: number, toward: Facing, hex: string) => {
    const points = rings.flat();
    for (const corners of ShapeUtils.triangulateShape(rings[0], rings.slice(1))) b.flat(corners.map((i) => at(points[i], y)), toward, hex);
  };

  const walked = [outline, ...courts].map((given, which) => {
    // Walked so that the building is on the left: a court the other way round from the outline.
    const turned = ShapeUtils.area(given) < 0 !== which > 0;
    const ring = turned ? [...given].reverse() : given;
    const n = ring.length;
    const isOneOf = (sides: number[], side: number) => !which && sides.includes(turned ? (2 * n - 2 - side) % n : side);
    const isBlank = (side: number) => isOneOf(blank, side);
    const each = (visit: (side: number, next: number, out: Facing) => void) =>
      ring.forEach((a, i) => {
        const along = ring[(i + 1) % n].clone().sub(a).normalize();
        visit(i, (i + 1) % n, [along.y, 0, -along.x]);
      });

    const wall = inset(ring, (side) => (isBlank(side) ? 0 : BALCONY.recessM + staggerM));
    each((i, j, out) => {
      const high = isBlank(i) ? top + BALCONY.overM : top;
      b.quad(at(wall[i], stiltsM), at(wall[j], stiltsM), at(wall[j], high), at(wall[i], high), out, isBlank(i) ? color : glass);
    });
    for (let floor = 0; floor <= floors; floor++) {
      const y = stiltsM + floor * floorM;
      const edge = inset(ring, (side) => (isBlank(side) ? 0 : staggerM * (floor % 2)));
      const [low, high] = [y - (floor ? BALCONY.underM : 0), y + BALCONY.overM];
      each((i, j, out) => {
        if (isBlank(i)) return;
        b.quad(at(edge[i], low), at(edge[j], low), at(edge[j], high), at(edge[i], high), out, color);
        b.quad(at(edge[i], high), at(edge[j], high), at(wall[j], high), at(wall[i], high), UP, color);
        if (floor) b.quad(at(edge[i], low), at(edge[j], low), at(wall[j], low), at(wall[i], low), DOWN, STONE_SHADE);
        // Where the balcony runs out at a plain wall.
        const across: Facing = [-out[2], 0, out[0]];
        for (const [corner, side, toward] of [[i, (i + n - 1) % n, minus(across)], [j, j, across]] as const) {
          if (isBlank(side)) b.quad(at(edge[corner], low), at(wall[corner], low), at(wall[corner], high), at(edge[corner], high), toward, color);
        }
      });
    }

    if (finsM) {
      each((i, j, out) => {
        if (isBlank(i)) return;
        const across: Facing = [-out[2], 0, out[0]];
        const cloth = awnings && isOneOf(awnings.sides, i) ? awnings.color : null;
        const bays = Math.max(1, Math.round(ring[i].distanceTo(ring[j]) / finsM));
        const mark = (rail: Vector2[], bay: number, offM: number) =>
          rail[i].clone().lerp(rail[j], bay / bays).add(new Vector2(across[0], across[2]).multiplyScalar(offM));
        for (let bay = 0; bay < bays; bay++) {
          if (bay) {
            const [front, back] = [[-1, 1].map((s) => mark(ring, bay, s * FIN_HALF_M)), [-1, 1].map((s) => mark(wall, bay, s * FIN_HALF_M))];
            const face = (p: Vector2, q: Vector2, toward: Facing) => b.quad(at(p, stiltsM), at(q, stiltsM), at(q, top), at(p, top), toward, color);
            face(front[0], back[0], minus(across));
            face(front[1], back[1], across);
            face(front[0], front[1], out);
          }
          for (let floor = 1; cloth && floor <= floors; floor++) {
            // Down over one in three, in no order anybody would see.
            if ((bay * 7 + floor * 5 + i * 3) % 11 > 3) continue;
            const y = stiltsM + floor * floorM - BALCONY.underM;
            const [p, q] = [mark(ring, bay, 0), mark(ring, bay + 1, 0)];
            const [r, s] = [mark(wall, bay + 1, 0).lerp(q, 0.4), mark(wall, bay, 0).lerp(p, 0.4)];
            b.quad(at(p, y - AWNING_DROP_M), at(q, y - AWNING_DROP_M), at(r, y), at(s, y), out, cloth);
          }
        }
      });
    }
    return { ring, wall, isBlank, each };
  });
  lid(walked.map(({ wall }) => wall), top + BALCONY.overM, UP, roof);
  if (!stiltsM && !columnsM) return;
  if (stiltsM) lid(walked.map(({ ring }) => ring), stiltsM, DOWN, color);
  if (piers) {
    for (const foot of piers) b.bar(at(foot, -1), at(foot, stiltsM), COLUMN.halfM * 1.6, color);
    return;
  }
  const [everyM, headM] = stiltsM ? [COLUMN.everyM, stiltsM] : [columnsM, top];
  for (const { ring, isBlank, each } of walked) {
    const feet = inset(ring, () => BALCONY.recessM);
    each((i, j) => {
      if (isBlank(i)) return;
      const count = Math.max(1, Math.round(feet[i].distanceTo(feet[j]) / everyM));
      for (let k = 0; k <= count; k++) {
        const foot = feet[i].clone().lerp(feet[j], k / count);
        b.bar(at(foot, 0), at(foot, headM), COLUMN.halfM, color);
      }
    });
  }
}

const PARASOL = { radiusM: 1.7, eaveM: 2.3, tipM: 3, sides: 6, poleM: 0.05 };

function parasol(b: Builder, x: number, z: number, base: number, color: string) {
  const { radiusM, eaveM, tipM, sides, poleM } = PARASOL;
  const tip: Point = [x, base + tipM, z];
  const rim = (k: number): Point => [x + Math.cos((k / sides) * 2 * Math.PI) * radiusM, base + eaveM, z + Math.sin((k / sides) * 2 * Math.PI) * radiusM];
  for (let k = 0; k < sides; k++) b.flat([rim(k), rim(k + 1), tip], UP, color);
  b.bar([x, base, z], tip, poleM, STONE_SHADE);
}

/**
 * Ribs down the face of the caissons, which break the swell. The face stands clear of its line: the
 * ground's own edge follows that to within 0.4 m either way, and would show through in patches.
 */
const SEA_WALL = { footM: -1.5, thickM: 1.6, standM: 0.7, ribEveryM: 3.2, ribM: 0.9, ribOutM: 0.8, capM: 1 };

function seaWall(b: Builder, line: Vector2[], height: number, plain = false) {
  const { footM, thickM, standM, ribEveryM, ribM, ribOutM, capM } = SEA_WALL;
  const ways = line.slice(1).map((to, i) => to.clone().sub(line[i]).normalize());
  // Where the line turns from the sea its lengths part on the outside, and each runs on to close the corner.
  const past = (i: number) => Math.max(0.4, i > 0 && i < ways.length ? (standM + ribOutM) * Math.tan(ways[i - 1].angleTo(ways[i]) / 2) * Math.sign(ways[i - 1].cross(ways[i])) : 0);
  for (let i = 1; i < line.length; i++) {
    const [from, to] = [line[i - 1], line[i]];
    const length = from.distanceTo(to);
    const along = ways[i - 1];
    const f: Frame = {
      at: (u, v, y) => [from.x + along.x * u - along.y * v, y, from.y + along.y * u + along.x * v],
      along: [along.x, 0, along.y],
      back: [-along.y, 0, along.x],
    };
    const run: [number, number] = [-past(i - 1), length + past(i)];
    b.box(f, run, [-standM, thickM], [footM, height - capM], CONCRETE_SHADE);
    b.box(f, run, [-standM - ribOutM, thickM], [height - capM, height], CONCRETE);
    const ribs = plain ? 0 : Math.max(1, Math.round(length / ribEveryM));
    for (let k = 0; k < ribs; k++) {
      const u = ((k + 0.5) / ribs) * length;
      b.box(f, [u - ribM / 2, u + ribM / 2], [-standM - ribOutM, -standM], [footM, height - capM], CONCRETE);
    }
  }
}

const RIPRAP = { everyM: 1.5, rowM: 1.25, fallM: 0.5, sizeM: 1, heightM: 1.5, colors: ["#cdc7b4", "#bcb5a2", "#dad5c6"] };
const SHRUBS = { everyM: 2.8, rowM: 2.2, fallM: null, sizeM: 1.3, heightM: 1.8, colors: ["#55753a", "#456430", "#6a8a48"] };

/** Lumps in rows along a line, no two alike: boulders from the shore down into the water, or bushes on the level. */
function heap(b: Builder, line: Vector2[], widthM: number, topM: number, style: typeof RIPRAP | typeof SHRUBS) {
  const { everyM, rowM, fallM, sizeM, heightM, colors } = style;
  const curve = new SplineCurve(line);
  const count = Math.round(curve.getLength() / everyM);
  const rows = Math.max(1, Math.round(widthM / rowM));
  let seed = 1;
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let row = 0; row < rows; row++) {
    for (let k = 0; k < count; k++) {
      const u = (k + 0.2 + 0.6 * chance() + (row % 2) / 2) / (count + 0.5);
      const at = curve.getPointAt(u);
      const along = curve.getTangentAt(u);
      const down = (row + 0.3 + 0.4 * chance()) / rows;
      const across = (down - 0.5) * widthM;
      // Level over the shore, which the ground follows only to a metre or two, then down.
      const fall = fallM === null ? 0 : (topM + fallM) * Math.max(0, down - 0.5) * 2;
      const top = topM - fall + (chance() - 0.5) * 0.5;
      const turn = chance() * Math.PI;
      const corners = [0, 1, 2, 3, 4].map((i) => {
        const angle = turn + ((i + chance() * 0.6) * 2 * Math.PI) / 5;
        const reach = sizeM * (0.75 + 0.45 * chance());
        return [Math.cos(angle) * reach, Math.sin(angle) * reach];
      });
      const [x, z] = [at.x + along.y * across, at.y - along.x * across];
      const ring = (size: number, y: number, tilt: number) => corners.map(([cx, cz]): Point => [x + cx * size, y + cx * tilt, z + cz * size]);
      const [lid, foot] = [ring(0.6, top, (chance() - 0.5) * 0.5), ring(1, top - heightM, 0)];
      const color = colors[Math.floor(chance() * colors.length)];
      for (let i = 0; i < 5; i++) {
        const j = (i + 1) % 5;
        const out: Facing = [corners[i][0] + corners[j][0], 0.5, corners[i][1] + corners[j][1]];
        b.quad(foot[i], foot[j], lid[j], lid[i], out, color);
        if (i > 1) b.flat([lid[0], lid[i - 1], lid[i]], UP, color);
      }
    }
  }
}

function slab(b: Builder, outline: Vector2[], height: number | number[], foot: number | number[] = SEA_WALL.footM, color = CONCRETE, top = color, hangs = false) {
  const rim = outline.map(({ x, y }, i) => ({ at: new Vector2(x, y), topY: typeof height === "number" ? height : height[i], footY: typeof foot === "number" ? foot : foot[i] }));
  if (ShapeUtils.area(outline) < 0) rim.reverse();
  rim.forEach((from, i) => {
    const to = rim[(i + 1) % rim.length];
    const along = to.at.clone().sub(from.at).normalize();
    const point = (p: Vector2, y: number): Point => [p.x, y, p.y];
    b.quad(point(from.at, from.footY), point(to.at, to.footY), point(to.at, to.topY), point(from.at, from.topY), [along.y, 0, -along.x], color);
  });
  for (const corners of ShapeUtils.triangulateShape(rim.map(({ at }) => at), [])) {
    b.flat(corners.map((i): Point => [rim[i].at.x, rim[i].topY, rim[i].at.y]), UP, top);
    if (hangs) b.flat(corners.map((i): Point => [rim[i].at.x, rim[i].footY, rim[i].at.y]), DOWN, color);
  }
}

const ARCADE = { capM: 1.1, crownM: 0.9, deepM: 1.4, backM: 5.5, stepsPerArch: 8, leastM: 0.7 };

function arcade(b: Builder, line: Vector2[], tops: number[], foot: number, everyM: number, archM: number) {
  const { capM, crownM, deepM, backM, stepsPerArch, leastM } = ARCADE;
  for (let i = 1; i < line.length; i++) {
    const [from, to] = [line[i - 1], line[i]];
    const length = from.distanceTo(to);
    const along = to.clone().sub(from).divideScalar(length);
    const f: Frame = {
      at: (u, v, y) => [from.x + along.x * u - along.y * v, y, from.y + along.y * u + along.x * v],
      along: [along.x, 0, along.y],
      back: [-along.y, 0, along.x],
    };
    const out = minus(f.back);
    const top = (u: number) => tops[i - 1] + ((tops[i] - tops[i - 1]) * u) / length;
    // The parapet, and the strip behind it up to the pavement.
    const band = (v0: number, y0: number, v1: number, y1: number, toward: Facing, color: string) =>
      b.quad(f.at(0, v0, top(0) + y0), f.at(length, v0, top(length) + y0), f.at(length, v1, top(length) + y1), f.at(0, v1, top(0) + y1), toward, color);
    band(-0.25, -capM, -0.25, 0, out, STONE);
    band(-0.25, 0, backM, 0, UP, STONE);
    band(-0.25, -capM, 0, -capM, DOWN, STONE_SHADE);

    const count = Math.max(1, Math.round(length / everyM));
    const bay = length / count;
    for (let k = 0; k < count; k++) {
      const [u0, u1, mid] = [k * bay, (k + 1) * bay, (k + 0.5) * bay];
      const under = (u: number) => top(u) - capM;
      const half = archM / 2;
      const spring = under(mid) - crownM - half;
      const face = (a: number, ya: number, c: number, yc: number) => b.quad(f.at(a, 0, ya), f.at(c, 0, yc), f.at(c, 0, under(c)), f.at(a, 0, under(a)), out, STONE);
      if (spring + half < foot + leastM) {
        face(u0, foot, u1, foot);
        continue;
      }
      face(u0, foot, mid - half, foot);
      face(mid + half, foot, u1, foot);
      // Round the opening: the foot of one jamb, over the arch, the foot of the other.
      const ring: [number, number][] = [[mid - half, foot]];
      for (let s = 0; s <= stepsPerArch; s++) {
        const angle = Math.PI * (1 - s / stepsPerArch);
        ring.push([mid + half * Math.cos(angle), Math.max(foot, spring + half * Math.sin(angle))]);
      }
      ring.push([mid + half, foot]);
      for (let s = 1; s < ring.length; s++) {
        const [[a, ya], [c, yc]] = [ring[s - 1], ring[s]];
        const inward: Facing = [f.along[0] * (mid - (a + c) / 2), foot - Math.max(ya, yc), f.along[2] * (mid - (a + c) / 2)];
        b.quad(f.at(a, 0, ya), f.at(c, 0, yc), f.at(c, deepM, yc), f.at(a, deepM, ya), inward, STONE_SHADE);
        if (c > a) {
          face(a, ya, c, yc);
          b.quad(f.at(a, deepM, foot), f.at(c, deepM, foot), f.at(c, deepM, yc), f.at(a, deepM, ya), out, ARCH_SHADE);
        }
      }
    }
  }
}

/** Corners of a square with a third of each side cut off its corners, half a side being one. */
const CUT_SQUARE = [[-0.55, -1], [0.55, -1], [1, -0.55], [1, 0.55], [0.55, 1], [-0.55, 1], [-1, 0.55], [-1, -0.55]];
const OCTAGON = CUT_SQUARE.map((_, k) => [Math.cos(((k + 0.5) * Math.PI) / 4), Math.sin(((k + 0.5) * Math.PI) / 4)]);

/** Walls and roofs turned round an axis: `profile` is reach and height, from the foot up. */
function turned(b: Builder, f: Frame, plan: number[][], profile: [number, number][], color: string) {
  for (let i = 1; i < profile.length; i++) {
    const [[r0, y0], [r1, y1]] = [profile[i - 1], profile[i]];
    plan.forEach(([u0, v0], k) => {
      const [u1, v1] = plan[(k + 1) % plan.length];
      const [mu, mv] = [(u0 + u1) / 2, (v0 + v1) / 2];
      const out: Facing = [f.along[0] * mu + f.back[0] * mv, 0, f.along[2] * mu + f.back[2] * mv];
      const rise = y1 - y0;
      const toward: Facing = [out[0] * rise, r0 - r1, out[2] * rise];
      b.quad(f.at(u0 * r0, v0 * r0, y0), f.at(u1 * r0, v1 * r0, y0), f.at(u1 * r1, v1 * r1, y1), f.at(u0 * r1, v0 * r1, y1), toward, color);
    });
  }
}

/** Reach and height up a dome's side, of its foot's reach and its whole height. */
const swept = (reach: number, from: number, to: number, end: number): [number, number][] =>
  [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => [reach * (end + (1 - end) * Math.cos((t * Math.PI) / 2)), from + (to - from) * Math.sin((t * Math.PI) / 2)]);

function dome(b: Builder, f: Frame, half: number, foot: number, eave: number, top: number, color: string) {
  const shoulder = eave + (top - eave) * 0.78;
  turned(b, f, CUT_SQUARE, [[half * 1.06, foot], [half * 1.06, eave]], STONE);
  turned(b, f, CUT_SQUARE, [[half * 1.06, eave], ...swept(half, eave, shoulder, 0.42)], color);
  turned(b, f, CUT_SQUARE, [[half * 0.46, shoulder], [half * 0.46, top - 0.9], [0, top]], color);
}

const TURRET_SIDES = 8;

function turret(b: Builder, f: Frame, radius: number, foot: number, cap: number, top: number, color: string, capColor: string) {
  const [sill, head] = [cap - radius * 2.4, cap - radius * 0.35];
  turned(b, f, OCTAGON, [[radius, foot], [radius, sill], [radius * 1.1, sill], [radius * 1.1, sill + 0.4], [0, sill + 0.4]], color);
  turned(b, f, OCTAGON, [[radius * 0.55, sill + 0.4], [radius * 0.55, head]], ARCH_SHADE);
  for (let k = 0; k < TURRET_SIDES; k++) {
    const [u, v] = OCTAGON[k].map((part) => part * radius * 0.88);
    b.bar(f.at(u, v, sill), f.at(u, v, head), radius * 0.15, color);
  }
  turned(b, f, OCTAGON, [[0, head], [radius, head], [radius * 1.15, cap - 0.2], [radius * 1.15, cap], [radius * 0.9, cap]], color);
  const crown = cap + (top - cap) * 0.7;
  turned(b, f, OCTAGON, swept(radius * 0.9, cap, crown, 0.08), capColor);
  b.bar(f.at(0, 0, crown - 0.3), f.at(0, 0, top), 0.12, capColor);
}

/** Just before the middle of each floodlight's rows of lamps, so from behind they hide its glow: x, y, z. */
export function lampHeads(landmarks: Landmark[], plane: ScenePlane, groundAt: (x: number, z: number) => number): number[][] {
  return landmarks.flatMap((landmark) =>
    landmark.kind !== "light-masts" ? [] : landmark.at.map(([lon, lat, heightM, bearingDeg]) => {
      const [x, z] = [plane.x(lon), plane.z(lat)];
      const bearing = (bearingDeg * Math.PI) / 180;
      return [x + 0.9 * Math.sin(bearing), groundAt(x, z) + heightM - 1.6, z - 0.9 * Math.cos(bearing)].map((v) => Math.round(v * 10) / 10);
    }),
  );
}

export function buildLandmarks(landmarks: Landmark[], plane: ScenePlane, groundAt: (x: number, z: number) => number): Mesh {
  const b = new Builder();
  const scene = ([lon, lat]: LonLat) => ({ x: plane.x(lon), z: plane.z(lat) });
  for (const landmark of landmarks) {
    if (landmark.kind === "round-tower") {
      const { x, z } = scene(landmark.centre);
      const base = groundAt(x, z);
      roundTower(
        b,
        { at: (u, v, y) => [x + u, base + y, z + v], along: [1, 0, 0], back: [0, 0, 1] },
        landmark.radiusM,
        landmark.floors,
      );
      continue;
    }
    if (landmark.kind === "lattice-tree" || landmark.kind === "radio-mast" || landmark.kind === "race-tower") {
      const { x, z } = scene(landmark.centre);
      const base = groundAt(x, z);
      const frame: Frame = { at: (u, v, y) => [x + u, base + y, z + v], along: [1, 0, 0], back: [0, 0, 1] };
      if (landmark.kind === "radio-mast") radioMast(b, frame, landmark.heightM, landmark.halfM, landmark.bands);
      else if (landmark.kind === "race-tower") raceTower(b, frame, landmark.radiusM, landmark.heightM);
      else latticeTree(b, frame, landmark.radiusM, landmark.heightM);
      continue;
    }
    if (landmark.kind === "light-masts") {
      for (const [lon, lat, heightM, bearingDeg] of landmark.at) {
        const { x, z } = scene([lon, lat]);
        const base = groundAt(x, z);
        const bearing = (bearingDeg * Math.PI) / 180;
        const [sin, cos] = [Math.sin(bearing), Math.cos(bearing)];
        const frame: Frame = { at: (u, v, y) => [x + cos * u - sin * v, base + y, z + sin * u + cos * v], along: [cos, 0, sin], back: [-sin, 0, cos] };
        (landmark.twin ? twinLamp : lightMast)(b, frame, heightM);
      }
      continue;
    }
    if (landmark.kind === "bull") {
      const { x, z } = scene(landmark.centre);
      const base = groundAt(x, z);
      const heading = (landmark.headingDeg * Math.PI) / 180;
      const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
      bull(b, { at: (u, v, y) => [x + sin * u + cos * v, base + y, z - cos * u + sin * v], along: [sin, 0, -cos], back: [cos, 0, sin] });
      continue;
    }
    if (landmark.kind === "deck-bridge") {
      const line = landmark.line.map(scene);
      const ground = line.map(({ x, z }) => groundAt(x, z));
      deckBridge(b, { ...landmark, line, topsM: landmark.topsM.map((top) => ground[0] + top), legs: landmark.legs.map((at) => ({ at, groundM: ground[at] })) });
      continue;
    }
    if (landmark.kind === "screen-tower" || landmark.kind === "pole") {
      const { x, z } = scene(landmark.centre);
      const base = groundAt(x, z);
      const turn = landmark.kind === "pole" ? 0 : (landmark.bearingDeg * Math.PI) / 180;
      const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
      const frame: Frame = { at: (u, v, y) => [x + cos * u - sin * v, base + y, z + sin * u + cos * v], along: [cos, 0, sin], back: [-sin, 0, cos] };
      if (landmark.kind === "pole") pole(b, frame, landmark.heightM, landmark.radiusM, landmark.color);
      else screenTower(b, frame, landmark.sides, landmark.radiusM, landmark.heightM);
      continue;
    }
    if (landmark.kind === "plinths") {
      for (const outline of landmark.outlines) {
        const ring = outline.map(scene).map(({ x, z }) => new Vector2(x, z));
        const base = Math.min(...ring.map(({ x, y }) => groundAt(x, y)));
        slab(b, ring, base + landmark.heightM, base - 1, landmark.color);
      }
      continue;
    }
    if (landmark.kind === "sea-wall") {
      seaWall(b, landmark.line.map(scene).map(({ x, z }) => new Vector2(x, z)), landmark.heightM, landmark.plain);
      continue;
    }
    if (landmark.kind === "riprap" || landmark.kind === "shrubs") {
      const line = landmark.line.map(scene).map(({ x, z }) => new Vector2(x, z));
      heap(b, line, landmark.widthM, landmark.topM, landmark.kind === "riprap" ? RIPRAP : SHRUBS);
      continue;
    }
    if (landmark.kind === "slab") {
      slab(b, landmark.outline.map(scene).map(({ x, z }) => new Vector2(x, z)), landmark.topM, landmark.footM, landmark.color, landmark.top, landmark.hangs);
      continue;
    }
    if (landmark.kind === "parasols") {
      for (const { x, z } of landmark.at.map(scene)) parasol(b, x, z, landmark.baseM ?? groundAt(x, z), landmark.color ?? STEEL);
      continue;
    }
    if (landmark.kind === "storeys") {
      const outline = landmark.outline.map(scene).map(({ x, z }) => new Vector2(x, z));
      const courts = (landmark.courts ?? []).map((court) => court.map(scene).map(({ x, z }) => new Vector2(x, z)));
      storeys(b, outline, courts, landmark.baseM ?? Math.min(...outline.map(({ x, y }) => groundAt(x, y))) - 0.1, landmark, landmark.piers?.map(scene).map(({ x, z }) => new Vector2(x, z)));
      continue;
    }
    if (landmark.kind === "amphitheatre") {
      const { x, z } = scene(landmark.centre);
      amphitheatre(b, [x, groundAt(x, z), z], landmark.radiiM, landmark.bearings, landmark.heightM);
      continue;
    }
    if (landmark.kind === "seat-bowl") {
      const { x, z } = scene(landmark.centre);
      seatBowl(b, x, z, landmark.tiers, landmark.color, landmark.shade);
      continue;
    }
    if (landmark.kind === "biosphere" || landmark.kind === "finned-drum") {
      const { x, z } = scene(landmark.centre);
      const foot: Point = [x, groundAt(x, z), z];
      if (landmark.kind === "biosphere") biosphere(b, foot, landmark.radiusM, landmark.topM);
      else finnedDrum(b, foot, landmark.radiusM, landmark.heightM);
      continue;
    }
    if (landmark.kind === "air-dome") {
      const { x, z } = scene(landmark.centre);
      airDome(b, [x, groundAt(x, z), z], landmark.radiusM, landmark.heightM);
      continue;
    }
    if (landmark.kind === "arcade") {
      arcade(b, landmark.line.map(scene).map(({ x, z }) => new Vector2(x, z)), landmark.tops, landmark.footM, landmark.everyM, landmark.archM);
      continue;
    }
    if (landmark.kind === "dome" || landmark.kind === "turret") {
      const { x, z } = scene(landmark.centre);
      const heading = landmark.kind === "dome" ? (landmark.headingDeg * Math.PI) / 180 : 0;
      const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
      const f: Frame = { at: (u, v, y) => [x + sin * u + cos * v, y, z - cos * u + sin * v], along: [sin, 0, -cos], back: [cos, 0, sin] };
      if (landmark.kind === "dome") dome(b, f, landmark.halfM, landmark.footM, landmark.eaveM, landmark.topM, landmark.color);
      else turret(b, f, landmark.radiusM, landmark.footM, landmark.capM, landmark.topM, landmark.color ?? STONE, landmark.cap ?? STONE);
      continue;
    }
    const [from, to] = landmark.front.map(scene);
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    const [ux, uz] = [(to.x - from.x) / length, (to.z - from.z) / length];
    const { depthM, flare: [flare0, flare1] = [0, 0] } = landmark;
    const at = (atM: number, v: number) => {
      const share = atM / length;
      const u = atM + v * (flare1 * share - flare0 * (1 - share));
      return { x: from.x + ux * u - uz * v, z: from.z + uz * u + ux * v };
    };
    // Stands on the lowest ground under it, and a little in it.
    const levels = [0, 0.5, 1].map((s) => {
      if (landmark.baseM !== undefined) return landmark.baseM + 0.1;
      // Its back may reach over the water, where there is no ground.
      const [front, back] = [0, 1].map((t) => at(s * length, t * depthM)).map(({ x, z }) => groundAt(x, z));
      return Number.isNaN(back) ? front : Math.min(front, back);
    });
    const base = Math.min(...levels) - 0.1;
    // These are too long to be level: their floor runs with the ground from end to end.
    const isLong = ["wing", "canopy-stand", "pit-building", "terrace-pits", "balcony-pits", "long-stand", "roof-garden", "lattice-grove", "lettered-stand", "timber-pits"].includes(landmark.kind);
    const [start, climb] = isLong ? [levels[0] - 0.1, levels[2] - levels[0]] : [base, 0];
    /** The garages' floor is level with the pit lane, which is laid as high as the road. */
    const floor = ["wing", "pit-building", "terrace-pits", "balcony-pits", "roof-garden", "timber-pits", "ring-pits", "tented-pits", "podium"].includes(landmark.kind) ? TRACK_SURFACE_RAISE + 0.1 : 0;
    const frame: Frame = {
      at: (u, v, y) => {
        const { x, z } = at(u, v);
        return [x, start + floor + (climb * u) / length + y, z];
      },
      along: [ux, 0, uz],
      back: [-uz, 0, ux],
    };
    if (landmark.kind === "tent-stand") tentStand(b, frame, length, depthM, landmark.bays, !!landmark.lanterns);
    else if (landmark.kind === "truss-stand") trussStand(b, frame, length, depthM);
    else if (landmark.kind === "scaffold-stand") scaffoldStand(b, frame, length, depthM, landmark);
    else if (landmark.kind === "folded-stand") foldedStand(b, frame, length);
    else if (landmark.kind === "terrace-pits") terracePits(b, frame, landmark.teams);
    else if (landmark.kind === "balcony-pits") balconyPits(b, frame, length, landmark.teams);
    else if (landmark.kind === "sail-stand") sailStand(b, frame, length);
    else if (landmark.kind === "observation-tower") observationTower(b, frame);
    else if (landmark.kind === "marquee") marquee(b, frame, length, depthM, landmark);
    else if (landmark.kind === "canopy-stand") canopyStand(b, frame, length, depthM);
    else if (landmark.kind === "roof-garden") roofGarden(b, frame, length, depthM, landmark);
    else if (landmark.kind === "lattice-grove") latticeGrove(b, frame, length, depthM, landmark.heightM, landmark.rows);
    else if (landmark.kind === "lettered-stand") letteredStand(b, frame, length, depthM, landmark);
    else if (landmark.kind === "glass-hall") glassHall(b, frame, length, depthM, landmark);
    else if (landmark.kind === "suites") suites(b, frame, length, depthM, landmark);
    else if (landmark.kind === "pyramid-roof") pyramidRoof(b, frame, length, depthM, landmark);
    else if (landmark.kind === "timber-pits") timberPits(b, frame, length, depthM, landmark);
    else if (landmark.kind === "letters") standingLetters(b, frame, length, landmark.text, landmark.color);
    else if (landmark.kind === "big-screen") bigScreen(b, frame, landmark);
    else if (landmark.kind === "ring-pits") ringPits(b, frame, landmark.teams);
    else if (landmark.kind === "beam-stand") beamStand(b, frame, length, depthM, landmark);
    else if (landmark.kind === "red-stand") redStand(b, frame, length, depthM, landmark.seatsM, landmark.eaveM);
    else if (landmark.kind === "tented-pits") tentedPits(b, frame, length, landmark.teams);
    else if (landmark.kind === "open-tent") openTent(b, frame, length, depthM, landmark.heightM, landmark.ridgeM);
    else if (landmark.kind === "stage-towers") stageTowers(b, frame, length, depthM);
    else if (landmark.kind === "timbered-house") timberedHouse(b, frame, length, depthM, landmark);
    else if (landmark.kind === "pleated-stand") pleatedStand(b, frame, length, depthM, landmark);
    else if (landmark.kind === "wing") wing(b, frame, length, depthM);
    else if (landmark.kind === "pit-building") pitBuilding(b, frame, length, depthM, landmark.teams);
    else if (landmark.kind === "long-stand") longStand(b, frame, length, depthM, landmark.ramps);
    else if (landmark.kind === "team-houses") teamHouses(b, frame, length, depthM, landmark.count);
    else if (landmark.kind === "paddock-gate") paddockGate(b, frame, length, depthM);
    else if (landmark.kind === "hospitality") hospitality(b, frame, length, depthM, landmark.heightM);
    else if (landmark.kind === "lattice-roof") latticeRoof(b, frame, length, depthM, landmark.heightM, landmark.pairs);
    else if (landmark.kind === "skybridge") skybridge(b, frame, length, depthM, landmark.deckM, landmark.legs);
    else if (landmark.kind === "road-bridge") {
      const [near, far] = [levels[0] - base, levels[2] - base];
      roadBridge(b, frame, length, depthM, landmark.spanM, [near, far], landmark.hoarding);
    } else if (landmark.kind === "sails") sails(b, frame, 0, length, depthM, landmark.heightM, landmark.masts);
    else if (landmark.kind === "carport") carport(b, frame, length, depthM, landmark.heightM, groundAt);
    else if (landmark.kind === "media-centre") mediaCentre(b, frame, length, depthM);
    else if (landmark.kind === "podium") podium(b, frame, length, depthM, landmark.style);
    else if (landmark.kind === "shed") shed(b, frame, length, depthM, landmark);
    else if (landmark.kind === "lodge") lodge(b, frame, length, depthM);
    else if (landmark.kind === "tent-hall") tentHall(b, frame, length, depthM, landmark.heightM, landmark.bays, landmark.masts, landmark.blockM);
    else b.box(frame, [0, length], [0, depthM], [0, landmark.heightM], landmark.color ?? STONE, landmark.top);
  }
  return b.mesh;
}
