/**
 * A city painted in its own colours: each roof as a survey read it from above, and walls
 * that go with it. A circuit without a survey keeps the one pale building colour.
 */

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Color } from "three";

type Rgb = [number, number, number];

export interface BuildingColors {
  roof: Rgb;
  wall: Rgb;
}

const SURVEYS_DIR = join(new URL("../..", import.meta.url).pathname, "scripts", "roof-surveys");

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
  const text = await readFile(join(SURVEYS_DIR, `${circuitId}.json`), "utf8").catch(() => null);
  if (!text) return null;
  const { roofs } = JSON.parse(text) as { roofs: Record<RoofKind, string[]> };
  const kinds = new Map(
    Object.entries(roofs).flatMap(([kind, ids]) => ids.map((id) => [id, kind as RoofKind] as const)),
  );
  return (id) => {
    const kind = kinds.get(id) ?? "stone";
    const walls = kind === "tile" || kind === "paleTile" ? WALLS.tiled : WALLS.flat;
    return { roof: linear(ROOFS[kind]), wall: linear(walls[hash(id) % walls.length]) };
  };
}
