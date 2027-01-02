import * as THREE from "three";
import { nearFirst } from "@/lib/env/near-instances";
import { townLamps } from "@/lib/env/town-lamps";

/** Small things by the thousand, each a box: what stands on a town's roofs, and the walls round its plots. */
export const BOX = ["wall", "hut", "tank", "cooler"] as const;
export type BoxKind = (typeof BOX)[number];

/** Numbers to a box: x, y, z of its foot in decimetres, its three sizes in half decimetres, its turn in ten-thousandths of a radian, its kind. */
const STRIDE = 8;
const NEAR_COUNT = 1500;
const COLORS: Record<BoxKind, string[]> = {
  wall: ["#E9DFCC", "#DDD0B8", "#F0E9DC", "#D6C6AA"],
  hut: ["#EFE9DD", "#E4DAC7", "#F3EFE6"],
  tank: ["#F2F2EE", "#E4E6E4"],
  cooler: ["#B9BCBC", "#A4A8A9", "#CBCDCB"],
};

export function buildTownBoxes(boxes: Int16Array): THREE.InstancedMesh {
  const count = boxes.length / STRIDE;
  const geometry = new THREE.BoxGeometry().translate(0, 0.5, 0);
  geometry.deleteAttribute("uv");
  // Nobody sees the floor.
  geometry.setIndex([...geometry.getIndex()!.array].filter((_, i) => i < 18 || i >= 24));
  const material = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.townLamps = townLamps;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float townLamps;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n// What of the street's light comes over the wall.\ntotalEmissiveRadiance += townLamps * diffuseColor.rgb * vec3(0.16, 0.125, 0.085);");
  };
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.name = "model";
  const colors = BOX.map((kind) => COLORS[kind].map((color) => new THREE.Color(color)));
  const place = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const [x, y, z, along, across, tall, turn, kind] = boxes.subarray(i * STRIDE, (i + 1) * STRIDE);
    place.position.set(x / 10, y / 10, z / 10);
    place.rotation.y = turn / 10_000;
    place.scale.set(along / 20, tall / 20, across / 20);
    place.updateMatrix();
    mesh.setMatrixAt(i, place.matrix);
    mesh.setColorAt(i, colors[kind][Math.abs(x * 7 + z * 13) % colors[kind].length]);
  }
  mesh.computeBoundingSphere();
  return nearFirst(mesh, NEAR_COUNT);
}
