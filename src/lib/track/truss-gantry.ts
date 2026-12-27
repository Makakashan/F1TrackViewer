import type * as THREE from "three";
import { FOOT_M, gantryParts, type BannerPlace, type Place, type PlaceAt } from "@/lib/track/gantry-parts";

/** A gantry of tubes with a banner down either side: legs that lean out, a beam that bows up. */

/** Metres over the road. */
export const TRUSS = { kneeM: 9.3, crownM: 10.8, bottomM: 7.6, bannerTopM: 9.75, halfDepthM: 1.5 };
/** How far in from the knee the feet stand, and the end of the beam's lower tube. */
const FOOT_IN_M = 1.5;
const LOWER_IN_M = 3.1;
const FOOT_HALF_DEPTH_M = 2;
const BANNER_IN_M = 3.4;
const BAYS = 8;
const TUBE_M = { main: 0.16, brace: 0.08 };

/** The banner covers the beam's truss, short of the knees. */
export function trussBanner(fromM: number, toM: number): BannerPlace {
  return {
    fromM: fromM + BANNER_IN_M,
    toM: toM - BANNER_IN_M,
    bottomM: TRUSS.bottomM,
    topM: TRUSS.bannerTopM,
    halfDepthM: TRUSS.halfDepthM + TUBE_M.main + 0.04,
  };
}

export function buildTrussGantry(fromM: number, toM: number, at: PlaceAt): THREE.BufferGeometry {
  const { tube, build } = gantryParts(at);
  const [mid, half] = [(fromM + toM) / 2, (toM - fromM) / 2];
  const { kneeM, crownM, bottomM, halfDepthM } = TRUSS;
  const topAt = (t: number, side: number): Place => [
    mid + half * t,
    crownM - (crownM - kneeM) * t * t,
    side * halfDepthM,
  ];
  const lowerHalf = half - LOWER_IN_M;
  const lowerAt = (across: number): Place => [mid + Math.max(-lowerHalf, Math.min(lowerHalf, across)), bottomM, 0];

  tube(lowerAt(-half), lowerAt(half), TUBE_M.main);
  for (let i = 0; i <= BAYS; i++) {
    const t = (2 * i) / BAYS - 1;
    tube(topAt(t, -1), topAt(t, 1), TUBE_M.brace);
    if (i === BAYS) break;
    const next = (2 * (i + 1)) / BAYS - 1;
    for (const side of [-1, 1]) {
      tube(topAt(t, side), topAt(next, side), TUBE_M.main);
      const foot = lowerAt((half * (t + next)) / 2);
      tube(topAt(t, side), foot, TUBE_M.brace);
      tube(foot, topAt(next, side), TUBE_M.brace);
    }
  }
  for (const end of [-1, 1]) {
    const lower = lowerAt(end * half);
    const footAt = (side: number, share: number): Place => [
      mid + end * (half - FOOT_IN_M * (1 - share)),
      kneeM * share,
      side * (FOOT_HALF_DEPTH_M + (halfDepthM - FOOT_HALF_DEPTH_M) * share),
    ];
    for (const side of [-1, 1]) {
      tube(footAt(side, FOOT_M / kneeM), topAt(end, side), TUBE_M.main);
      tube(lower, topAt(end, side), TUBE_M.main);
      tube(lower, footAt(side, 0.04), TUBE_M.main);
      tube(lower, footAt(side, 0.5), TUBE_M.brace);
      tube(footAt(side, 0.04), footAt(-side, 0.5), TUBE_M.brace);
    }
    tube(footAt(-1, 0.5), footAt(1, 0.5), TUBE_M.brace);
  }
  return build();
}
