import type * as THREE from "three";
import { FOOT_M, gantryParts, type BannerPlace, type Place, type PlaceAt } from "@/lib/track/gantry-parts";

/** A hoarding across the road: a box of tubes on four posts, cloth down both sides. */

/** Metres over the road. */
export const FRAME = { bottomM: 4.6, topM: 7, halfDepthM: 0.6 };
const TUBE_M = { main: 0.08, brace: 0.04 };
const BAY_M = 2;

export function frameBanner(fromM: number, toM: number): BannerPlace {
  return { fromM, toM, bottomM: FRAME.bottomM, topM: FRAME.topM, halfDepthM: FRAME.halfDepthM + TUBE_M.main + 0.02 };
}

/** Held out over the road from its further end, or over the pit lane from the pit wall: the other end has nowhere to stand. */
export function buildArmHoarding(fromM: number, toM: number, at: PlaceAt): THREE.BufferGeometry {
  const overLane = fromM > 0 || toM < 0;
  const mastAtFrom = -fromM > toM !== overLane;
  return buildFrameHoarding(fromM, toM, at, mastAtFrom ? [fromM, fromM + 1.6] : [toM - 1.6, toM]);
}

export function buildFrameHoarding(fromM: number, toM: number, at: PlaceAt, feetM = [fromM, toM]): THREE.BufferGeometry {
  const { tube, build } = gantryParts(at);
  const { bottomM, topM, halfDepthM } = FRAME;
  for (const side of [-halfDepthM, halfDepthM]) {
    for (const over of [bottomM, topM]) tube([fromM, over, side], [toM, over, side], TUBE_M.main);
    for (const across of feetM) tube([across, FOOT_M, side], [across, topM, side], TUBE_M.main);
  }
  const bays = Math.round((toM - fromM) / BAY_M);
  const place = (i: number, over: number, side: number): Place => [fromM + ((toM - fromM) * i) / bays, over, side];
  for (const over of [bottomM, topM]) {
    for (let i = 0; i <= bays; i++) {
      tube(place(i, over, -halfDepthM), place(i, over, halfDepthM), TUBE_M.brace);
      if (i < bays) tube(place(i, over, -halfDepthM), place(i + 1, over, halfDepthM), TUBE_M.brace);
    }
  }
  return build();
}
