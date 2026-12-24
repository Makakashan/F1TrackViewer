import * as THREE from "three";

/**
 * The walk along the far side of a pit lane that lies above the lap: paved level with the lane,
 * a parapet over the road below, and the wall it all stands on. After Monaco's over the pool's exit:
 * commons.wikimedia.org/wiki/File:Circuit_de_Monaco_-_Pit_Lane_(54799715330).jpg
 */
export interface PitTerrace {
  /** Its outer edge: along the lap, and off its centreline. */
  edge: [number, number][];
  /** The same past the parapet's end, where the ground beside it is as high. */
  onward: [number, number][];
  /** Along the lap: lamp posts, and scaffolds with a deck to look over the parapet from. */
  lamps: number[];
  decks: number[];
}

const STEP_M = 4;
const PARAPET = { depthM: 0.3, baseM: 0.5, topM: 1.1, capM: 0.12, postM: 0.25 };
/** Down from the walk: past the road below, and into the ground where that is level with it. */
const DROP_M = 4.2;
const KERB_M = 0.5;
/** Under the lane's way in, which crosses its end. */
const SUNK = -0.04;
const LAMP = { heightM: 9, halfM: 0.09, armM: 1.6 };
const DECK = { lengthM: 3.2, depthM: 1.8, heightM: 2, railM: 1.1, tubeM: 0.08 };

const PAVING = new THREE.Color("#86655c");
const STONE = new THREE.Color("#d2cabb");
const MAST = new THREE.Color("#3a3230");
const TUBE = new THREE.Color("#a3a8ac");
const PLANK = new THREE.Color("#2f55b0");

interface TerraceTools {
  at(atM: number, offset: number, lift: number): THREE.Vector3;
  /** Across the lap, away from the road. */
  out(atM: number): THREE.Vector3;
  quad(corners: THREE.Vector3[], color: THREE.Color, facing: THREE.Vector3): void;
  box(atM: number, lengthM: number, one: number, other: number, bottom: number, top: number, color: THREE.Color): void;
}

export function buildTerrace(
  { at, out, quad, box }: TerraceTools,
  { edge, onward, lamps, decks }: PitTerrace,
  /** Where the lane's own barrier stands. */
  innerAt: (atM: number) => number,
) {
  const up = new THREE.Vector3(0, 1, 0);
  const whole = [...edge, ...onward];
  const edgeAt = (m: number) => {
    const next = Math.max(1, whole.findIndex(([atM]) => atM >= m));
    const [[m0, o0], [m1, o1]] = [whole[next - 1], whole[next]];
    return THREE.MathUtils.mapLinear(m, m0, m1, o0, o1);
  };
  const steps = (from: number, to: number) => {
    const count = Math.ceil((to - from) / STEP_M);
    return Array.from({ length: count }, (_, i) => [i, i + 1].map((k) => from + ((to - from) * k) / count));
  };
  const pave = (m0: number, m1: number) =>
    quad([at(m0, innerAt(m0), SUNK), at(m1, innerAt(m1), SUNK), at(m1, edgeAt(m1), SUNK), at(m0, edgeAt(m0), SUNK)], PAVING, up);

  const [from, parapetTo] = [edge[0][0], edge[edge.length - 1][0]];
  for (const [m0, m1] of steps(from, parapetTo)) {
    const [e0, e1] = [edgeAt(m0), edgeAt(m1)];
    const facing = out(m0);
    const back = facing.clone().negate();
    const band = (inset0: number, inset1: number, lift: number, color: THREE.Color) =>
      quad([at(m0, e0 - inset0, lift), at(m1, e1 - inset0, lift), at(m1, e1 - inset1, lift), at(m0, e0 - inset1, lift)], color, up);
    const side = (inset: number, bottom: number, top: number, way: THREE.Vector3) =>
      quad([at(m0, e0 - inset, bottom), at(m1, e1 - inset, bottom), at(m1, e1 - inset, top), at(m0, e0 - inset, top)], STONE, way);

    pave(m0, m1);
    side(0, -DROP_M, PARAPET.baseM, facing);
    side(PARAPET.depthM, 0, PARAPET.baseM, back);
    band(0, PARAPET.depthM, PARAPET.baseM, STONE);
    const cap = PARAPET.topM - PARAPET.capM;
    side(0, cap, PARAPET.topM, facing);
    side(PARAPET.depthM, cap, PARAPET.topM, back);
    band(0, PARAPET.depthM, PARAPET.topM, STONE);
    for (const m of [m0, (m0 + m1) / 2])
      box(m, PARAPET.postM, edgeAt(m) - PARAPET.depthM + 0.04, edgeAt(m) - 0.04, PARAPET.baseM, cap, STONE);
  }

  for (const [m0, m1] of steps(parapetTo, onward[onward.length - 1][0])) {
    pave(m0, m1);
    const [e0, e1] = [edgeAt(m0), edgeAt(m1)];
    quad([at(m0, e0, -KERB_M), at(m1, e1, -KERB_M), at(m1, e1, 0), at(m0, e0, 0)], STONE, out(m0));
  }
  // Closed across where it begins, over the drop; past its other end the ground is level with it.
  box(from + PARAPET.depthM / 2, PARAPET.depthM, innerAt(from), edgeAt(from), -DROP_M, PARAPET.topM, STONE);
  box(parapetTo, PARAPET.depthM, edgeAt(parapetTo) - PARAPET.depthM, edgeAt(parapetTo), -DROP_M, PARAPET.topM, STONE);

  for (const m of lamps) {
    const o = edgeAt(m) - PARAPET.depthM - 0.3;
    box(m, LAMP.halfM * 2, o - LAMP.halfM, o + LAMP.halfM, 0, LAMP.heightM, MAST);
    box(m, 0.1, o - LAMP.armM, o + LAMP.armM, LAMP.heightM, LAMP.heightM + 0.08, MAST);
  }

  for (const m of decks) {
    const outer = edgeAt(m) - PARAPET.depthM - 0.1;
    const inner = outer - DECK.depthM;
    const top = DECK.heightM + DECK.railM;
    box(m, DECK.lengthM, inner, outer, DECK.heightM - 0.12, DECK.heightM, PLANK);
    for (const end of [-1, 1]) {
      const post = m + end * (DECK.lengthM / 2);
      for (const o of [inner, outer]) box(post, DECK.tubeM, o - DECK.tubeM / 2, o + DECK.tubeM / 2, 0, top, TUBE);
      for (const y of [DECK.heightM / 2, DECK.heightM + DECK.railM / 2, top]) box(post, DECK.tubeM, inner, outer, y - DECK.tubeM, y, TUBE);
    }
    for (const y of [DECK.heightM + DECK.railM / 2, top]) box(m, DECK.lengthM, outer - DECK.tubeM / 2, outer + DECK.tubeM / 2, y - DECK.tubeM, y, TUBE);
  }
}
