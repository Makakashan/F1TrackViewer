import type * as THREE from "three";
import { FOOT_M, gantryParts, type BannerPlace, type PlaceAt } from "@/lib/track/gantry-parts";

/** A footbridge over the road between two hoardings. Its stairs are left out: nobody measured where they land. */

/** Metres over the road. */
export const FOOTBRIDGE = { bottomM: 4.7, topM: 7.1, halfDepthM: 1.1 };
const DECK_M = 0.2;
const LATTICE_M = 0.35;
const COLUMN_M = 0.3;

export function footbridgeBanner(fromM: number, toM: number): BannerPlace {
  return { fromM, toM, bottomM: FOOTBRIDGE.bottomM, topM: FOOTBRIDGE.topM, halfDepthM: FOOTBRIDGE.halfDepthM + 0.06 };
}

export function buildFootbridge(fromM: number, toM: number, at: PlaceAt): THREE.BufferGeometry {
  const { tube, prism, build } = gantryParts(at);
  const { bottomM, topM, halfDepthM } = FOOTBRIDGE;

  prism([fromM, bottomM, 0], [toM, bottomM, 0], [0, 0, 2 * halfDepthM], DECK_M);
  const bays = Math.round((toM - fromM) / 1.6);
  const bayM = (toM - fromM) / bays;
  for (let i = 0; i <= bays; i++) {
    const x = fromM + bayM * i;
    // Bars over the walkway hold the hoardings; a zigzag under it carries the deck.
    tube([x, topM - 0.06, -halfDepthM], [x, topM - 0.06, halfDepthM], 0.05);
    if (i === bays) break;
    for (const z of [-halfDepthM, halfDepthM]) {
      tube([x, bottomM, z], [x + bayM / 2, bottomM - LATTICE_M, z], 0.05);
      tube([x + bayM / 2, bottomM - LATTICE_M, z], [x + bayM, bottomM, z], 0.05);
    }
  }
  for (const side of [-1, 1]) {
    tube([fromM, bottomM - LATTICE_M, side * halfDepthM], [toM, bottomM - LATTICE_M, side * halfDepthM], 0.07);
    for (const x of [fromM, toM]) {
      prism([x, FOOT_M, side * halfDepthM], [x, FOOT_M, side * (halfDepthM - COLUMN_M)], [COLUMN_M, 0, 0], bottomM - FOOT_M);
    }
  }
  return build();
}
