/** The centreline as the app draws it, corrections included. Every script reads this one. */

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { CircuitGeoJSON } from "../src/lib/f1-circuits";

const DIR = join(new URL("..", import.meta.url).pathname, "public", "circuits");

/** Null for a circuit the app does not ship. */
export async function readCircuitGeoJson(id: string): Promise<CircuitGeoJSON | null> {
  try {
    return JSON.parse(await readFile(join(DIR, `${id}.geojson`), "utf8")) as CircuitGeoJSON;
  } catch {
    return null;
  }
}
