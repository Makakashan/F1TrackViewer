/**
 * A city painted in its own colours: each roof as a survey read it from above, and walls
 * that go with it, or as a photograph has them. A circuit without a survey keeps the one pale building colour.
 */

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Color } from "three";

import type { Gable } from "./gables";
import type { FacadeKind } from "../../src/lib/env/facade-paint";

type Rgb = [number, number, number];

export interface BuildingColors {
  roof: Rgb;
  wall: Rgb;
  isTiled: boolean;
  /** Where somebody has seen the wall. */
  facade?: FacadeKind;
  /** Where its roof is pitched. */
  gable?: Gable;
}

const SCRIPTS_DIR = join(new URL("../..", import.meta.url).pathname, "scripts");

/** Under the light the scene gives them, not as the picture has them: that one is in the sun. */
const ROOFS = {
  tile: "#CE8564",
  paleTile: "#D8AA8A",
  copper: "#9FBBA8",
  planted: "#7F9764",
  white: "#F3EEE6",
  stone: "#D9CFBC",
  grey: "#B3AEA3",
  dark: "#7E7A72",
  red: "#C23A30",
  blue: "#4F78A6",
};
type RoofKind = keyof typeof ROOFS;

/** Lime wash under the tiles, render and stone under everything else. */
const WALLS = {
  tiled: ["#F2DDB4", "#F6E8CF", "#EDC79C", "#EFC9AE", "#FAF5EA", "#E9BD8E", "#F0D398"],
  flat: ["#FBF9F4", "#F8F0E0", "#F3E4CB", "#FAF6EC", "#F2DECA", "#F7F3EB"],
};

const linear = (hex: string): Rgb => new Color(hex).toArray() as Rgb;

function hash(id: string): number {
  let value = 7;
  for (let i = 0; i < id.length; i++) value = (value * 31 + id.charCodeAt(i)) % 1_000_003;
  return value;
}

/** Colours by building id, or null where nobody surveyed the roofs. */
export async function loadCityColors(circuitId: string): Promise<((id: string) => BuildingColors) | null> {
  const survey = (of: string) => readFile(join(SCRIPTS_DIR, `${of}-surveys`, `${circuitId}.json`), "utf8").catch(() => null);
  const [text, walls] = await Promise.all([survey("roof"), survey("facade")]);
  if (!text) return null;
  const seen: Record<string, { kind: FacadeKind; wall: string }> = walls ? JSON.parse(walls).walls : {};
  // `walls` are of a town that is not of render and stone: brick, where the houses are brick.
  const { roofs, walls: ownWalls, gables = {} } = JSON.parse(text) as {
    roofs: Record<RoofKind, string[]>;
    walls?: string[];
    /** The ridge's bearing, the eave over the sea, what the ridge adds to it, and whether the ends slope too. */
    gables?: Record<string, [bearingDeg: number, eaveM: number, riseM: number, isHipped: 0 | 1]>;
  };
  const kinds = new Map(
    Object.entries(roofs).flatMap(([kind, ids]) => ids.map((id) => [id, kind as RoofKind] as const)),
  );
  return (id) => {
    const kind = kinds.get(id) ?? "stone";
    const isTiled = kind === "tile" || kind === "paleTile";
    const washes = ownWalls ?? (isTiled ? WALLS.tiled : WALLS.flat);
    return {
      isTiled,
      facade: seen[id]?.kind,
      gable: gables[id] && { bearingDeg: gables[id][0], eaveM: gables[id][1], riseM: gables[id][2], isHipped: !!gables[id][3] },
      roof: linear(ROOFS[kind]),
      wall: linear(seen[id]?.wall ?? washes[hash(id) % washes.length]),
    };
  };
}
