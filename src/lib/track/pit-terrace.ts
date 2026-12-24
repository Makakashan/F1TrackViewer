import * as THREE from "three";

/**
 * The walk along the far side of a pit lane that lies above the lap: paved level with the lane,
 * a parapet over the road below, and the wall it all stands on. After Monaco's over the pool's exit:
 * commons.wikimedia.org/wiki/File:Circuit_de_Monaco_-_Pit_Lane_(54799715330).jpg
 */
export interface PitTerrace {
  /** Its outer edge: along the lap, and off its centreline. */
  edge: [number, number][];
  /** Along the lap: lamp posts, and scaffolds with a television camera over the parapet. */
  lamps: number[];
  cameras: number[];
  /** What else stands on it: people and cable reels by the parapet, the rest against the lane's rail. */
  gear: [atM: number, kind: "marshal" | "crew" | "reel" | "cases" | "bins" | "board"][];
}

const STEP_M = 4;
const PARAPET = { depthM: 0.3, baseM: 0.5, topM: 1.1, capM: 0.12, postM: 0.25 };
/** Down from the walk: past the road below, and into the ground where that is level with it. */
const DROP_M = 4.2;
/** Under the lane's way in, which crosses its end. */
const SUNK = -0.04;
const LAMP = { heightM: 9, halfM: 0.09, armM: 1.6 };
const DECK = { lengthM: 3.2, depthM: 1.8, heightM: 2, railM: 1.1, tubeM: 0.08 };

const PAVING = new THREE.Color("#86655c");
const STONE = new THREE.Color("#d2cabb");
const MAST = new THREE.Color("#3a3230");
const TUBE = new THREE.Color("#a3a8ac");
const PLANK = new THREE.Color("#2f55b0");
const BLACK = new THREE.Color("#1f2225");
const COVER = new THREE.Color("#1f6b45");
const REEL = new THREE.Color("#c8352c");
const BAGS = ["#e9ebea", "#e8cf3a", "#e8cf3a"].map((color) => new THREE.Color(color));
const BOARDS = ["#1f3f7a", "#b3202a", "#1c6b4e"].map((color) => new THREE.Color(color));
const SKIN = ["#c99a7c", "#8a5a3f", "#e0b596"].map((color) => new THREE.Color(color));
const HI_VIS = new THREE.Color("#d8e23a");
const SHIRTS = ["#2b4f9c", "#e8eaec", "#c0392f", "#2a2d33"].map((color) => new THREE.Color(color));

interface TerraceTools {
  at(atM: number, offset: number, lift: number): THREE.Vector3;
  /** Across the lap, away from the road. */
  out(atM: number): THREE.Vector3;
  quad(corners: THREE.Vector3[], color: THREE.Color, facing: THREE.Vector3): void;
  box(atM: number, lengthM: number, one: number, other: number, bottom: number, top: number, color: THREE.Color): void;
}

export function buildTerrace(
  { at, out, quad, box }: TerraceTools,
  { edge, lamps, cameras, gear }: PitTerrace,
  /** Where the lane's own barrier stands. */
  innerAt: (atM: number) => number,
) {
  const up = new THREE.Vector3(0, 1, 0);
  const edgeAt = (m: number) => {
    const next = Math.max(1, edge.findIndex(([atM]) => atM >= m));
    const [[m0, o0], [m1, o1]] = [edge[next - 1], edge[next]];
    return THREE.MathUtils.mapLinear(m, m0, m1, o0, o1);
  };
  const steps = (from: number, to: number) => {
    const count = Math.ceil((to - from) / STEP_M);
    return Array.from({ length: count }, (_, i) => [i, i + 1].map((k) => from + ((to - from) * k) / count));
  };

  const [from, to] = [edge[0][0], edge[edge.length - 1][0]];
  for (const [m0, m1] of steps(from, to)) {
    const [e0, e1] = [edgeAt(m0), edgeAt(m1)];
    const facing = out(m0);
    const back = facing.clone().negate();
    const band = (inset0: number, inset1: number, lift: number, color: THREE.Color) =>
      quad([at(m0, e0 - inset0, lift), at(m1, e1 - inset0, lift), at(m1, e1 - inset1, lift), at(m0, e0 - inset1, lift)], color, up);
    const side = (inset: number, bottom: number, top: number, way: THREE.Vector3) =>
      quad([at(m0, e0 - inset, bottom), at(m1, e1 - inset, bottom), at(m1, e1 - inset, top), at(m0, e0 - inset, top)], STONE, way);

    quad([at(m0, innerAt(m0), SUNK), at(m1, innerAt(m1), SUNK), at(m1, e1, SUNK), at(m0, e0, SUNK)], PAVING, up);
    // The bundle of cables along its foot.
    band(PARAPET.depthM, PARAPET.depthM + 0.18, 0.05, BLACK);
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

  for (const m of [from + PARAPET.depthM / 2, to - PARAPET.depthM / 2])
    box(m, PARAPET.depthM, innerAt(m), edgeAt(m), -DROP_M, PARAPET.topM, STONE);

  for (const m of lamps) {
    const o = edgeAt(m) - PARAPET.depthM - 0.3;
    box(m, LAMP.halfM * 2, o - LAMP.halfM, o + LAMP.halfM, 0, LAMP.heightM, MAST);
    box(m, 0.1, o - LAMP.armM, o + LAMP.armM, LAMP.heightM, LAMP.heightM + 0.08, MAST);
    for (const way of [-1, 1]) {
      const head = o + way * LAMP.armM;
      box(m, 0.45, head - 0.3, head + 0.3, LAMP.heightM - 0.08, LAMP.heightM + 0.1, MAST);
    }
  }

  /** Somebody standing, `facing` the road below or the lane behind. */
  const person = (m: number, o: number, floor: number, shirt: THREE.Color, facing: number) => {
    const part = (along: number, lengthM: number, one: number, other: number, bottom: number, top: number, color: THREE.Color) =>
      box(m + along, lengthM, o + facing * one, o + facing * other, floor + bottom, floor + top, color);
    for (const way of [-0.11, 0.11]) part(way, 0.16, -0.1, 0.1, 0, 0.85, BLACK);
    part(0, 0.42, -0.13, 0.13, 0.85, 1.45, shirt);
    for (const way of [-0.27, 0.27]) part(way, 0.11, -0.06, 0.22, 1.02, 1.4, shirt);
    part(0, 0.19, -0.1, 0.11, 1.48, 1.72, SKIN[Math.round(Math.abs(m)) % SKIN.length]);
    part(0, 0.21, -0.12, 0.12, 1.68, 1.78, BLACK);
  };

  for (const m of cameras) {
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
    // The camera under its cover, and whoever turns it.
    box(m, 0.12, outer - 0.75, outer - 0.63, DECK.heightM, DECK.heightM + 1.2, BLACK);
    box(m, 0.5, outer - 1.05, outer - 0.3, DECK.heightM + 1.2, DECK.heightM + 1.65, COVER);
    box(m, 0.24, outer - 0.3, outer - 0.02, DECK.heightM + 1.3, DECK.heightM + 1.54, BLACK);
    person(m + 0.35, outer - 1.35, DECK.heightM, SHIRTS[3], 1);
  }

  gear.forEach(([m, kind], i) => {
    const parapet = edgeAt(m) - PARAPET.depthM;
    const rail = innerAt(m) + 0.45;
    if (kind === "marshal" || kind === "crew") {
      const isMarshal = kind === "marshal";
      person(m, parapet - (isMarshal ? 0.7 : 0.45), 0, isMarshal ? HI_VIS : SHIRTS[i % SHIRTS.length], isMarshal && i % 2 ? -1 : 1);
    } else if (kind === "reel") {
      const rim = (k: number): [number, number] => [
        parapet - 0.6 + 0.42 * Math.cos(((k + 0.5) * Math.PI) / 4), 0.4 + 0.42 * Math.sin(((k + 0.5) * Math.PI) / 4),
      ];
      const along = at(m + 1, parapet, 0).sub(at(m, parapet, 0));
      for (const [disc, way] of [[m - 0.3, -1], [m + 0.3, 1]])
        for (const [a, b, c, d] of [[0, 1, 2, 3], [0, 3, 4, 7], [4, 5, 6, 7]])
          for (const facing of [way, -way]) quad([a, b, c, d].map((k) => at(disc, ...rim(k))), REEL, along.clone().multiplyScalar(facing));
      box(m, 0.56, parapet - 0.8, parapet - 0.35, 0.2, 0.7, BLACK);
    } else if (kind === "cases") {
      box(m, 1.4, rail, rail + 0.7, 0.1, 0.85, BLACK);
      box(m, 1.42, rail - 0.01, rail + 0.71, 0.55, 0.6, TUBE);
      box(m + 1.25, 0.8, rail, rail + 0.7, 0.1, 1.25, BLACK);
      box(m + 1.25, 0.82, rail - 0.01, rail + 0.71, 0.75, 0.8, TUBE);
    } else if (kind === "bins") {
      BAGS.forEach((color, k) => {
        box(m + k * 0.6, 0.42, rail, rail + 0.42, 0.15, 0.95, color);
        box(m + k * 0.6, 0.46, rail - 0.02, rail + 0.44, 0.95, 1, BLACK);
      });
    } else {
      box(m, 3, rail, rail + 0.06, 0.1, 1.5, BOARDS[i % BOARDS.length]);
      for (const way of [-1.2, 1.2]) box(m + way, 0.06, rail, rail + 0.6, 0, 0.1, TUBE);
    }
  });
}
