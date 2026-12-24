import * as THREE from "three";
import type { HalfWidth } from "@/lib/track/track-geometry";

/** Starting grid markings — the staggered boxes behind the start/finish line. */

const GRID_SLOTS = 20;
/** Longitudinal gap between consecutive (staggered) boxes. Same-side rows end up 16 m apart. */
const SLOT_PITCH_M = 8;
/** Gap between the start line and the front of the pole box. */
const FIRST_SLOT_SETBACK_M = 3.5;
const BOX_LENGTH_M = 5;
const BOX_WIDTH_M = 2.7;
/** The line a car stops at, and the two that run back from it. */
const FRONT_M = 0.2;
const ARM = { widthM: 0.1, lengthM: 3 };
/** The yellow line that shows the driver, who cannot see the box, where to stop. */
const GUIDE = { widthM: 0.24, insideM: 0.9, outsideM: 4.4, behindM: 0.35 };
const WHITE = new THREE.Color("#f2f4f7");
const YELLOW = new THREE.Color("#f0b400");
/** Box center offset from the centerline, as a fraction of the half-width. */
const LATERAL_FRACTION = 0.45;

function wrap01(value: number): number {
  return ((value % 1) + 1) % 1;
}

function halfWidthAt(halfWidth: HalfWidth, s: number): number {
  return typeof halfWidth === "function" ? halfWidth(s) : halfWidth;
}

export interface GridSlot {
  /** Center of the painted box, on the track surface. */
  position: THREE.Vector3;
  /** Unit vector along the direction of travel. */
  forward: THREE.Vector3;
  /** Unit vector across the track, to the left of `forward`. */
  across: THREE.Vector3;
  /** Normalized curve position of the box center. */
  s: number;
  /** Which side of the centerline the box sits on, along `across`. */
  side: 1 | -1;
  /** Signed distance from the centerline along `across`, in meters. */
  lateralOffset: number;
  /** 1 for pole, 2 for second, and so on. */
  place: number;
  /** How far behind the start line its center is, in metres. */
  setbackM: number;
}

/** How one circuit's grid is painted, where it is known. */
export interface GridLayout {
  /** The side of the road pole is on, along `across`. */
  poleSide: 1 | -1;
  /** Boxes on the road: as many as its longest field has, not only Formula 1. */
  boxes: number;
  /** From the start line back to the front of the pole box. */
  setbackM?: number;
}

/** Where each car stands on the grid — shared by the painted boxes and by whatever is placed in them. */
export function startGridSlots(
  curve: THREE.CatmullRomCurve3,
  startFinishS: number,
  halfWidth: HalfWidth,
  directionSign: 1 | -1 = 1,
  layout?: GridLayout,
  slots: number = GRID_SLOTS,
): GridSlot[] {
  const totalLength = curve.getLength();
  if (!(totalLength > 0)) return [];

  const up = new THREE.Vector3(0, 1, 0);
  const result: GridSlot[] = [];

  for (let slot = 0; slot < slots; slot++) {
    const distanceBehind = (layout?.setbackM ?? FIRST_SLOT_SETBACK_M) + BOX_LENGTH_M / 2 + slot * SLOT_PITCH_M;
    // Behind the line means against the direction of travel.
    const s = wrap01(
      startFinishS - (directionSign * distanceBehind) / totalLength,
    );

    const center = curve.getPointAt(s);
    const forward = curve
      .getTangentAt(s)
      .normalize()
      .multiplyScalar(directionSign);
    const across = new THREE.Vector3().crossVectors(forward, up);
    if (across.lengthSq() < 1e-6) across.set(1, 0, 0);
    across.normalize();

    const poleSide = layout?.poleSide ?? 1;
    const sideSign = (slot % 2 === 0 ? poleSide : -poleSide) as 1 | -1;
    const localHalfWidth = halfWidthAt(halfWidth, s);
    const lateralOffset = sideSign * localHalfWidth * LATERAL_FRACTION;
    result.push({
      position: center.clone().addScaledVector(across, lateralOffset),
      forward,
      across,
      s,
      side: sideSign,
      lateralOffset,
      place: slot + 1,
      setbackM: distanceBehind,
    });
  }

  return result;
}

/** The grid boxes, and the yellow guide each has, as flat quads. */
export function buildStartGridGeometry(
  curve: THREE.CatmullRomCurve3,
  startFinishS: number,
  halfWidth: HalfWidth,
  topRaise: number,
  directionSign: 1 | -1 = 1,
  layout?: GridLayout,
): THREE.BufferGeometry | null {
  const totalLength = curve.getLength();
  if (!(totalLength > 0)) return null;

  const boxes = layout?.boxes ?? GRID_SLOTS;
  const gridLength = FIRST_SLOT_SETBACK_M + boxes * SLOT_PITCH_M;
  if (totalLength < gridLength * 1.5) return null;

  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const point = new THREE.Vector3();

  /** One painted rectangle in the local frame of the box center. */
  function pushRect(
    center: THREE.Vector3,
    forward: THREE.Vector3,
    sideVec: THREE.Vector3,
    y: number,
    alongCenter: number,
    lateralCenter: number,
    alongSize: number,
    lateralSize: number,
    color: THREE.Color,
  ) {
    const base = positions.length / 3;
    const halfAlong = alongSize / 2;
    const halfLateral = lateralSize / 2;

    for (const [da, dl] of [
      [-halfAlong, -halfLateral],
      [halfAlong, -halfLateral],
      [-halfAlong, halfLateral],
      [halfAlong, halfLateral],
    ]) {
      point
        .copy(center)
        .addScaledVector(forward, alongCenter + da)
        .addScaledVector(sideVec, lateralCenter + dl);
      positions.push(point.x, y, point.z);
      colors.push(color.r, color.g, color.b);
    }

    indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
  }

  for (const { position, forward, across, side } of startGridSlots(
    curve,
    startFinishS,
    halfWidth,
    directionSign,
    layout,
    boxes,
  )) {
    // Paint sits on the asphalt: a physical lift reads as levitating markings from inside the car.
    const y = position.y + topRaise;

    // Front transverse line plus two arms back from it: an open-backed box.
    const front = BOX_LENGTH_M / 2;
    pushRect(position, forward, across, y, front - FRONT_M / 2, 0, FRONT_M, BOX_WIDTH_M, WHITE);
    for (const edge of [-1, 1]) {
      const arm = (edge * (BOX_WIDTH_M - ARM.widthM)) / 2;
      pushRect(position, forward, across, y, front - ARM.lengthM / 2, arm, ARM.lengthM, ARM.widthM, WHITE);
    }
    // From inside the box towards the middle of the road and past it.
    const guide = GUIDE.insideM + GUIDE.outsideM;
    const inner = -side * (BOX_WIDTH_M / 2 - GUIDE.insideM + guide / 2);
    pushRect(position, forward, across, y, front - GUIDE.behindM, inner, GUIDE.widthM, guide, YELLOW);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
