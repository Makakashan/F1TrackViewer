import * as THREE from "three";

/** A surveyed town's trees: a file of where each stands and how large it is, and two crowns to draw them all with. */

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
  const post = new THREE.CylinderGeometry(TRUNK.radius * 0.7, TRUNK.radius, 0.55, 4, 1, true).translate(0, 0.225, 0).toNonIndexed();
  post.deleteAttribute("uv");
  post.setAttribute("color", new THREE.Float32BufferAttribute(new Array(post.attributes.position.count).fill(TRUNK.color.toArray()).flat(), 3));
  return post;
}

/** Lifts trees whose heights are over the ground to where it lies, and a little into it. */
export function standTrees(trees: Int16Array, groundAt: (x: number, z: number) => number): Int16Array {
  return trees.map((value, i) =>
    i % TREE_STRIDE === 1 ? Math.round((groundAt(trees[i - 1] / 10, trees[i + 1] / 10) - SUNK_M) * 10) : value);
}

/** The first of them are drawn finer, unless all are far from the lap. */
export function buildTrees(trees: Int16Array, areFar = false): THREE.InstancedMesh[] {
  const total = trees.length / TREE_STRIDE;
  const [leafy, trunks] = [LEAFY_COUNT, TRUNK_COUNT].map((count) => (areFar ? 0 : Math.min(count, total)));
  const material = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const rows: [THREE.BufferGeometry, number, number, boolean][] = [
    [crown(true), 0, leafy, true],
    [crown(false), leafy, total, true],
    [trunk(), 0, trunks, false],
  ];
  const place = new THREE.Object3D();
  return rows.filter(([, from, to]) => to > from).map(([geometry, from, to, isGreen]) => {
    const mesh = new THREE.InstancedMesh(geometry, material(), to - from);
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
      if (isGreen) mesh.setColorAt(i - from, GREENS[Math.abs(x * 7 + z * 13) % GREENS.length]);
    }
    mesh.computeBoundingSphere();
    return mesh;
  });
}
