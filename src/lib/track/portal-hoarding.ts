import type * as THREE from "three";
import { FOOT_M, gantryParts, type BannerPlace, type PlaceAt } from "@/lib/track/gantry-parts";

/** A square arch across the road, clad from its feet to its top. */

/** Metres over the road, along it, and across it for a leg. */
export const PORTAL = { bottomM: 6.2, topM: 8.7, halfDepthM: 1, legM: 1.9 };

export function portalBanner(fromM: number, toM: number): BannerPlace {
  return { fromM, toM, bottomM: PORTAL.bottomM, topM: PORTAL.topM, halfDepthM: PORTAL.halfDepthM + 0.03 };
}

export function buildPortalHoarding(fromM: number, toM: number, at: PlaceAt): THREE.BufferGeometry {
  const { prism, build } = gantryParts(at);
  const { bottomM, topM, halfDepthM, legM } = PORTAL;
  prism([fromM, bottomM, 0], [toM, bottomM, 0], [0, 0, 2 * halfDepthM], topM - bottomM);
  for (const across of [fromM, toM - legM]) prism([across, FOOT_M, 0], [across + legM, FOOT_M, 0], [0, 0, 2 * halfDepthM], bottomM - FOOT_M);
  return build();
}
