import * as THREE from "three";
import { nearFirst } from "@/lib/env/near-instances";

/** A surveyed town's trees: a file of where each stands and how large it is, and a few crowns to draw them all with. */

/** Numbers to a tree: x, y, z, height and the crown's radius, in decimetres. */
export const TREE_STRIDE = 5;
/** So many by the lap are drawn leafy, and so many with a trunk. */
const LEAFY_COUNT = 700;
const TRUNK_COUNT = 3000;
/** The land past the block is long triangles, and a tree a little over one floats. */
const SUNK_M = 1;
/** The crown hangs from this share of the height up. */
const CROWN_FROM = 0.28;
const TRUNK = { radius: 0.09, color: new THREE.Color("#6B5B4A") };
/** Holm oak, pine and olive. */
const GREENS = ["#586B3F", "#657545", "#4E5F3D", "#717E52", "#5D7043"].map((color) => new THREE.Color(color));

/** A crown a unit in radius and in height, dark underneath: 80 triangles of leaves, or 20. */
function crown(isLeafy: boolean): THREE.BufferGeometry {
  const ball = new THREE.IcosahedronGeometry(1, isLeafy ? 1 : 0);
  const { position } = ball.attributes;
  const colors: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    // Boughs: the same corner of every triangle goes in or out with it.
    const bough = isLeafy ? 0.9 + 0.2 * Math.sin(x * 9 + y * 14 + z * 23) : 1;
    const up = (y * bough + 1) / 2;
    position.setXYZ(i, x * bough, CROWN_FROM + (1 - CROWN_FROM) * up, z * bough);
    const shade = 0.55 + 0.45 * up;
    colors.push(shade, shade, shade);
  }
  ball.deleteAttribute("uv");
  ball.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  ball.computeVertexNormals();
  return ball;
}

function trunk(): THREE.BufferGeometry {
  return painted(new THREE.CylinderGeometry(TRUNK.radius * 0.7, TRUNK.radius, 0.55, 4, 1, true).translate(0, 0.225, 0), TRUNK.color);
}

function painted(indexed: THREE.BufferGeometry, color: THREE.Color): THREE.BufferGeometry {
  const post = indexed.toNonIndexed();
  post.deleteAttribute("uv");
  post.setAttribute("color", new THREE.Float32BufferAttribute(new Array(post.attributes.position.count).fill(color.toArray()).flat(), 3));
  return post;
}

/** So many spruces by the lap have their boughs in tiers; past them one is a cone. */
const TIERED_SPRUCES = 1500;
const SPRUCE_GREENS = ["#3D4F33", "#465A39", "#35462E", "#4C6040", "#405535"].map((color) => new THREE.Color(color));

/** Cones one over another, each dark underneath where the next one shades it: `sides` triangles a tier. */
function spruceCrown(tiers: number, sides: number): THREE.BufferGeometry {
  const points: number[] = [];
  const colors: number[] = [];
  const foot = 0.1;
  for (let tier = 0; tier < tiers; tier++) {
    const from = foot + ((1 - foot) * tier) / (tiers + 0.35);
    const to = tier === tiers - 1 ? 1 : from + ((1 - foot) / tiers) * 1.45;
    const radius = 1 - 0.82 * (tier / tiers);
    const rim = (i: number) => {
      const angle = ((i + tier / 2) / sides) * 2 * Math.PI;
      // Every other bough hangs lower and further out, or the tier is a parasol.
      const out = radius * (tiers > 1 && i % 2 ? 0.8 : 1);
      return [Math.cos(angle) * out, from + (out < radius ? 0.03 : 0), Math.sin(angle) * out];
    };
    for (let i = 0; i < sides; i++) {
      points.push(...rim((i + 1) % sides), ...rim(i), 0, to, 0);
      for (const shade of [0.62, 0.62, 1]) colors.push(shade, shade, shade);
    }
  }
  const crown = new THREE.BufferGeometry();
  crown.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  crown.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  crown.computeVertexNormals();
  return crown;
}

/** So many palms by the lap have all their fronds; the rest make do with a few. */
const FULL_PALMS = 900;
/** And so many are drawn at all where detail is low. */
const NEAR_PALMS = 2600;
/** Shares of the palm's height and of its crown's radius. */
const FROND = { from: 0.86, shoulder: 0.52, rise: 0.09, droop: 0.09, halfWidth: 0.15 };
const PALM_GREENS = ["#5F6F3A", "#6E7D43", "#556436", "#7A8449"].map((color) => new THREE.Color(color));

/** Leaves to an umbrella of `fronds` blades, every other one hanging lower: two triangles each. */
function palmCrown(fronds: number): THREE.BufferGeometry {
  const points: number[] = [];
  const colors: number[] = [];
  const wide = (FROND.halfWidth * 9) / fronds;
  for (let i = 0; i < fronds; i++) {
    const angle = (i / fronds) * 2 * Math.PI;
    const drop = i % 2 ? 0.08 : 0;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const at = (out: number, aside: number, up: number) => [cos * out - sin * aside, up, sin * out + cos * aside];
    const root = at(0, 0, FROND.from);
    const [left, right] = [wide, -wide].map((aside) => at(FROND.shoulder, aside, FROND.from + FROND.rise - drop));
    const tip = at(1, 0, FROND.from - FROND.droop - drop);
    points.push(...root, ...left, ...right, ...left, ...tip, ...right);
    for (const shade of [0.55, 1, 1, 1, 0.8, 1]) colors.push(shade, shade, shade);
  }
  const crown = new THREE.BufferGeometry();
  crown.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  crown.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  crown.computeVertexNormals();
  return crown;
}

function palmTrunk(): THREE.BufferGeometry {
  return painted(new THREE.CylinderGeometry(0.055, 0.075, 1, 4, 1, true).translate(0, 0.4, 0), new THREE.Color("#7D684C"));
}

/** Lifts trees whose heights are over the ground to where it lies, and a little into it. */
export function standTrees(trees: Int16Array, groundAt: (x: number, z: number) => number): Int16Array {
  return trees.map((value, i) =>
    i % TREE_STRIDE === 1 ? Math.round((groundAt(trees[i - 1] / 10, trees[i + 1] / 10) - SUNK_M) * 10) : value);
}

type Row = { geometry: THREE.BufferGeometry; from: number; to: number; colors?: THREE.Color[]; material: THREE.Material };

function plant(trees: Int16Array, rows: Row[]): THREE.InstancedMesh[] {
  const place = new THREE.Object3D();
  return rows.filter(({ from, to }) => to > from).map(({ geometry, from, to, colors, material }) => {
    const mesh = new THREE.InstancedMesh(geometry, material, to - from);
    // Named as the models are, whose colours are their own in either theme.
    mesh.name = "model";
    for (let i = from; i < to; i++) {
      const [x, y, z, tall, across] = trees.subarray(i * TREE_STRIDE, (i + 1) * TREE_STRIDE);
      place.position.set(x / 10, y / 10, z / 10);
      // Turned and squashed a little each its own way, by where it stands.
      place.rotation.y = (x * 0.37 + z * 0.73) % (2 * Math.PI);
      place.scale.set(across / 10, tall / 10, (across / 10) * (0.85 + (Math.abs(x + z) % 30) / 100));
      place.updateMatrix();
      mesh.setMatrixAt(i - from, place.matrix);
      if (colors) mesh.setColorAt(i - from, colors[Math.abs(x * 7 + z * 13) % colors.length]);
    }
    mesh.computeBoundingSphere();
    return mesh;
  });
}

/** The first of them are drawn finer, unless all are far from the lap. */
export function buildTrees(trees: Int16Array, areFar = false): THREE.InstancedMesh[] {
  const total = trees.length / TREE_STRIDE;
  const [leafy, trunks] = [LEAFY_COUNT, TRUNK_COUNT].map((count) => (areFar ? 0 : Math.min(count, total)));
  const material = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  return plant(trees, [
    { geometry: crown(true), from: 0, to: leafy, colors: GREENS, material: material() },
    { geometry: crown(false), from: leafy, to: total, colors: GREENS, material: material() },
    { geometry: trunk(), from: 0, to: trunks, material: material() },
  ]);
}

export function buildSpruces(spruces: Int16Array, areFar = false): THREE.InstancedMesh[] {
  const total = spruces.length / TREE_STRIDE;
  const tiered = areFar ? 0 : Math.min(TIERED_SPRUCES, total);
  const material = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  return plant(spruces, [
    { geometry: spruceCrown(4, 8), from: 0, to: tiered, colors: SPRUCE_GREENS, material: material() },
    { geometry: spruceCrown(1, 6), from: tiered, to: total, colors: SPRUCE_GREENS, material: material() },
    { geometry: trunk(), from: 0, to: tiered, material: material() },
  ]);
}

export function buildPalms(palms: Int16Array): THREE.InstancedMesh[] {
  const total = palms.length / TREE_STRIDE;
  const full = Math.min(FULL_PALMS, total);
  // A frond is one sheet and is seen from under too.
  const leaves = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
  const [near, far, trunks] = plant(palms, [
    { geometry: palmCrown(13), from: 0, to: full, colors: PALM_GREENS, material: leaves() },
    { geometry: palmCrown(7), from: full, to: total, colors: PALM_GREENS, material: leaves() },
    { geometry: palmTrunk(), from: 0, to: total, material: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }) },
  ]);
  if (!trunks) return [near, far].filter(Boolean);
  return [near, nearFirst(far, NEAR_PALMS - full), nearFirst(trunks, NEAR_PALMS)];
}
