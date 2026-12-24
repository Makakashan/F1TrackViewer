import * as THREE from "three";

/**
 * What a team has over its garages where the pit building stands between the road and the lane:
 * its pit wall stand behind open windows, a floor up, and a balcony under a canopy over that.
 * After Monaco's: commons.wikimedia.org/wiki/File:Circuit_de_Monaco_-_Pit_Lane_(54798540117).jpg
 */

/** Heights over the lane: the garages' top, the ceiling, the balcony's floor, its rail, the eaves. */
export const FLOOR = { roomM: 4.5, ceilingM: 7, balconyM: 7.6, railM: 8.6, eavesM: 9.9 };
/** Glass between the teams, a pane to each, leaning out as it rises. */
const PANE = { lengthM: 1.8, leanM: 0.7, frameM: 0.12 };
/** Windows either side of the opening the team looks through. */
const WINDOW_M = 2.2;
const CHECKER = { rows: 2, cellM: 0.2 };
/** How far the balcony stands out at its ends and, more, in its middle: off the FIA's 2024 drawing. */
const BALCONY = { endM: 0.5, bowM: 1.4, pieces: 10 };
const CANOPY = { reachM: 1.6, riseM: 0.6, slabM: 0.15 };

const GLASS = new THREE.Color("#22303c");
const FRAME = new THREE.Color("#a9aeb2");
const SLAB = new THREE.Color("#d9dadc");
const ROOM = new THREE.Color("#b4bac1");
/** Past white: it gives its own light. */
const LAMP = new THREE.Color("#ffffff").multiplyScalar(2);
const WHITE = new THREE.Color("#f2f4f7");
const BLACK = new THREE.Color("#17181b");
const CANOPY_RED = new THREE.Color("#c8322b");
const CANOPY_UNDER = new THREE.Color("#8e2a2e");

/** The pit lane's own tools, in metres along the lap, off its centreline and over the lane. */
export interface PitTools {
  at(atM: number, offset: number, lift: number): THREE.Vector3;
  /** Across the lap, away from the road. */
  out(atM: number): THREE.Vector3;
  quad(corners: THREE.Vector3[], color: THREE.Color, facing: THREE.Vector3): void;
  /** The team's name, on a face that may bend along the way. */
  board(offset: (atM: number) => number, fromM: number, toM: number, bottom: number, top: number, pieces: number): void;
}

export function buildUpperFloors(
  { at, out, quad, board }: PitTools,
  /** Along the lap; and from the building's face to the front of the garages. */
  { fromM, toM, back, front }: { fromM: number; toM: number; back: number; front: number },
) {
  const up = new THREE.Vector3(0, 1, 0);
  const down = new THREE.Vector3(0, -1, 0);
  const facing = out((fromM + toM) / 2);
  const along = facing.clone().cross(up).negate();
  const against = along.clone().negate();
  /** A face from one offset at its foot to another at its top. */
  const face = (m0: number, m1: number, o0: number, o1: number, y0: number, y1: number, color: THREE.Color) =>
    quad([at(m0, o0, y0), at(m1, o0, y0), at(m1, o1, y1), at(m0, o1, y1)], color, facing);

  const [left, right] = [fromM + PANE.lengthM, toM - PANE.lengthM];
  for (const [m0, m1] of [[fromM, left], [right, toM]]) {
    for (const [y0, y1] of [[FLOOR.roomM, FLOOR.ceilingM + 0.2], [FLOOR.ceilingM + 0.3, FLOOR.eavesM]]) {
      const lean = front + PANE.leanM;
      const f = PANE.frameM;
      const inner = front + (PANE.leanM * (y1 - y0 - f)) / (y1 - y0);
      face(m0, m0 + f, front, inner, y0, y1 - f, FRAME);
      face(m0 + f, m1 - f, front, inner, y0, y1 - f, GLASS);
      face(m1 - f, m1, front, inner, y0, y1 - f, FRAME);
      face(m0, m1, inner, lean, y1 - f, y1, FRAME);
      quad([at(m0, back, y1), at(m1, back, y1), at(m1, lean, y1), at(m0, lean, y1)], FRAME, up);
      for (const [m, way] of [[m0, against], [m1, along]] as const)
        quad([at(m, back, y0), at(m, front, y0), at(m, lean, y1), at(m, back, y1)], FRAME, way);
    }
  }

  // The room the stand is in, seen through the opening between its windows.
  face(left, right, back, back, FLOOR.roomM, FLOOR.ceilingM - 0.25, ROOM);
  face(left, right, back, back, FLOOR.ceilingM - 0.25, FLOOR.ceilingM, LAMP);
  for (const [m0, m1] of [[left, left + WINDOW_M], [right - WINDOW_M, right]]) {
    const middle = (m0 + m1) / 2;
    const half = PANE.frameM / 2;
    face(m0, middle - half, front, front, FLOOR.roomM, FLOOR.ceilingM, GLASS);
    face(middle - half, middle + half, front, front, FLOOR.roomM, FLOOR.ceilingM, FRAME);
    face(middle + half, m1, front, front, FLOOR.roomM, FLOOR.ceilingM, GLASS);
  }

  const cells = Math.round((right - left) / CHECKER.cellM);
  const cellM = (right - left) / cells;
  for (let row = 0; row < CHECKER.rows; row++) {
    const y = FLOOR.ceilingM + row * CHECKER.cellM;
    for (let i = 0; i < cells; i++)
      face(left + i * cellM, left + (i + 1) * cellM, front, front, y, y + CHECKER.cellM, (row + i) % 2 ? BLACK : WHITE);
  }

  const edge = (m: number) => front + BALCONY.endM + BALCONY.bowM * Math.sin((Math.PI * (m - left)) / (right - left));
  const under = FLOOR.ceilingM + CHECKER.rows * CHECKER.cellM;
  quad([at(left, back, FLOOR.ceilingM), at(right, back, FLOOR.ceilingM), at(right, front, FLOOR.ceilingM), at(left, front, FLOOR.ceilingM)], SLAB, down);
  for (let i = 0; i < BALCONY.pieces; i++) {
    const [m0, m1] = [i, i + 1].map((k) => left + ((right - left) * k) / BALCONY.pieces);
    const [e0, e1] = [edge(m0), edge(m1)];
    const across = (o0: number, o1: number, y: number) => [at(m0, o0, y), at(m1, o0, y), at(m1, e1, y), at(m0, o1, y)];
    quad(across(back, e0, FLOOR.balconyM), SLAB, up);
    quad(across(front, e0, under), SLAB, down);
    quad([at(m0, e0, under), at(m1, e1, under), at(m1, e1, FLOOR.balconyM), at(m0, e0, FLOOR.balconyM)], SLAB, facing);
    quad([at(m0, e0, FLOOR.balconyM), at(m1, e1, FLOOR.balconyM), at(m1, e1, FLOOR.railM), at(m0, e0, FLOOR.railM)], BLACK, facing.clone().negate());
  }
  // From the leaning pane on: its side is in the same plane, and two faces there flicker.
  const pane = (y: number) => front + (PANE.leanM * (y - FLOOR.ceilingM - 0.3)) / (FLOOR.eavesM - FLOOR.ceilingM - 0.3);
  for (const [m, way] of [[left, against], [right, along]] as const)
    quad([at(m, pane(FLOOR.balconyM), FLOOR.balconyM), at(m, edge(m), FLOOR.balconyM), at(m, edge(m), FLOOR.railM), at(m, pane(FLOOR.railM), FLOOR.railM)], BLACK, way);
  board(edge, left, right, FLOOR.balconyM, FLOOR.railM, BALCONY.pieces);

  const eaves = FLOOR.eavesM + CANOPY.riseM;
  const reach = front + CANOPY.reachM;
  for (const [lift, color, way] of [[0, CANOPY_UNDER, down], [CANOPY.slabM, SLAB, up]] as const)
    quad([at(left, back, FLOOR.eavesM + lift), at(right, back, FLOOR.eavesM + lift), at(right, reach, eaves + lift), at(left, reach, eaves + lift)], color, way);
  face(left, right, reach, reach, eaves, eaves + CANOPY.slabM, CANOPY_RED);
  for (const [m, way] of [[left, against], [right, along]] as const)
    quad([at(m, back, FLOOR.eavesM), at(m, reach, eaves), at(m, reach, eaves + CANOPY.slabM), at(m, back, FLOOR.eavesM + CANOPY.slabM)], CANOPY_RED, way);
}
