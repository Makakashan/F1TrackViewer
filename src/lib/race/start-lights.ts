import * as THREE from "three";
import { FOOT_M, gantryParts } from "@/lib/track/gantry-parts";
import { gantryFrame, placeAt, type BuiltGantry, type GantryFrame, type LightArm } from "@/lib/track/start-finish";
import type { HalfWidth } from "@/lib/track/track-geometry";

/** The FIA start lights: hung under the start/finish gantry, or held out on an arm. */

const COLUMNS = 5;
const ROWS = 2;
/** Lamps per column pitch, and the panel's inner padding, in meters. */
const COLUMN_PITCH_M = 0.8;
const ROW_PITCH_M = 0.72;
const LAMP_RADIUS_M = 0.26;
const LAMP_SEGMENTS = 14;
const PANEL_PADDING_M = 0.3;
const PANEL_DEPTH_M = 0.25;
/** Proud of the panel face, so the lens never z-fights its housing. */
const LENS_M = 0.02;

/** On an arm: a board, a column of lamps below it for each light, a taller board beside them. */
const ARM = { overM: 5.65, heightM: 0.3 };
const ARM_BOARD = { bottomM: 5, topM: 5.8, halfWidthM: 1.15 };
const ARM_SIDE_BOARD = { bottomM: 4.3, widthM: 1.2 };
const ARM_COLUMN = { pitchM: 0.42, widthM: 0.32, bottomM: 3.95, lampM: 4.2, radiusM: 0.13 };

export interface StartLights {
  /** Dark backing panel the lamps are set into. */
  panel: THREE.BufferGeometry;
  /** A disc per lamp in one mesh, column after column: its first material is lit, its second is not. */
  lamps: THREE.BufferGeometry;
}

/** How many columns glow. */
export function lightColumns({ lamps }: StartLights, lit: number) {
  const from = (lit * lamps.index!.count) / COLUMNS;
  lamps.clearGroups();
  lamps.addGroup(0, from, 0);
  lamps.addGroup(from, lamps.index!.count - from, 1);
}

export const START_LIGHT_COLUMNS = COLUMNS;
export const START_LIGHT_ROWS = ROWS;

/** `directionSign` follows the TrackMarkers convention (+1 when lap distance increases with s). */
export function buildStartLightsGeometry(
  curve: THREE.CatmullRomCurve3,
  s: number,
  halfWidth: HalfWidth,
  topRaise: number,
  directionSign: 1 | -1 = 1,
  built?: BuiltGantry,
): StartLights {
  if (built?.lightArm) {
    const armS = built.lightArm.atM / curve.getLength();
    return buildLightsOnArm(gantryFrame(curve, armS, halfWidth, topRaise, "plain"), built.lightArm);
  }
  const frame = gantryFrame(curve, s, halfWidth, topRaise, "plain", built);
  const { center, tangent, across, up } = frame;

  const panelWidth = COLUMN_PITCH_M * COLUMNS + PANEL_PADDING_M;
  const panelHeight = ROW_PITCH_M * ROWS + PANEL_PADDING_M;
  // Hung under the beam, on the side the cars approach from.
  const facing = tangent.clone().multiplyScalar(-directionSign);
  const panelCenter = center
    .clone()
    .setY(frame.beamCenterY - frame.beamHeight / 2 - panelHeight / 2)
    .addScaledVector(facing, frame.beamDepth / 2 + PANEL_DEPTH_M / 2);

  const housing = gantryParts((x, over, along) =>
    panelCenter.clone().addScaledVector(across, x).addScaledVector(up, over).addScaledVector(facing, along),
  );
  housing.prism(
    [-panelWidth / 2, -panelHeight / 2, 0],
    [panelWidth / 2, -panelHeight / 2, 0],
    [0, 0, PANEL_DEPTH_M],
    panelHeight,
  );

  const positions: number[] = [];
  const indices: number[] = [];
  for (let column = 0; column < COLUMNS; column++) {
    const acrossOffset = (column - (COLUMNS - 1) / 2) * COLUMN_PITCH_M;
    for (let row = 0; row < ROWS; row++) {
      const upOffset = ((ROWS - 1) / 2 - row) * ROW_PITCH_M;
      const lampCenter = panelCenter
        .clone()
        .addScaledVector(across, acrossOffset)
        .addScaledVector(up, upOffset)
        .addScaledVector(facing, PANEL_DEPTH_M / 2 + LENS_M);
      addDisc(positions, indices, lampCenter, across, up, LAMP_RADIUS_M);
    }
  }

  return assemble(housing.build(), positions, indices);
}

/** The lights on their arm show the same lamps to the cars and to whoever stands past them. */
function buildLightsOnArm(frame: GantryFrame, { acrossM, mastM }: LightArm): StartLights {
  const at = placeAt(frame);
  const { prism, tube, build } = gantryParts(at);
  const board = (fromM: number, toM: number, bottomM: number, topM: number) =>
    prism([fromM, bottomM, 0], [toM, bottomM, 0], [0, 0, PANEL_DEPTH_M], topM - bottomM);

  const { halfWidthM, bottomM, topM } = ARM_BOARD;
  const end = acrossM + halfWidthM + ARM_SIDE_BOARD.widthM;
  tube([mastM, FOOT_M, 0], [mastM, topM + 0.2, 0], 0.16);
  prism([mastM, ARM.overM, 0], [end, ARM.overM, 0], [0, 0, PANEL_DEPTH_M / 2], ARM.heightM);
  board(acrossM - halfWidthM, acrossM + halfWidthM, bottomM, topM);
  board(acrossM + halfWidthM, end, ARM_SIDE_BOARD.bottomM, topM);

  const positions: number[] = [];
  const indices: number[] = [];
  for (let column = 0; column < COLUMNS; column++) {
    const x = acrossM + (column - (COLUMNS - 1) / 2) * ARM_COLUMN.pitchM;
    board(x - ARM_COLUMN.widthM / 2, x + ARM_COLUMN.widthM / 2, ARM_COLUMN.bottomM, bottomM);
    for (const side of [-1, 1]) {
      const lens = at(x, ARM_COLUMN.lampM, side * (PANEL_DEPTH_M / 2 + LENS_M));
      addDisc(positions, indices, lens, frame.across, frame.up, ARM_COLUMN.radiusM);
    }
  }
  return assemble(build(), positions, indices);
}

function assemble(panel: THREE.BufferGeometry, positions: number[], indices: number[]): StartLights {
  const lamps = new THREE.BufferGeometry();
  lamps.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  lamps.setIndex(indices);
  const lights = { panel, lamps };
  lightColumns(lights, 0);
  return lights;
}

function addDisc(
  positions: number[],
  indices: number[],
  center: THREE.Vector3,
  across: THREE.Vector3,
  up: THREE.Vector3,
  radius: number,
): void {
  const base = positions.length / 3;
  positions.push(center.x, center.y, center.z);
  const point = new THREE.Vector3();

  for (let i = 0; i <= LAMP_SEGMENTS; i++) {
    const angle = (i / LAMP_SEGMENTS) * Math.PI * 2;
    point
      .copy(center)
      .addScaledVector(across, Math.cos(angle) * radius)
      .addScaledVector(up, Math.sin(angle) * radius);
    positions.push(point.x, point.y, point.z);
    if (i > 0) indices.push(base, base + i, base + i + 1);
  }
}
