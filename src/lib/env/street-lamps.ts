import * as THREE from "three";
import { lampGlow } from "@/lib/env/floodlight";
import { nearFirst } from "@/lib/env/near-instances";
import { townLamps } from "@/lib/env/town-lamps";

/** Numbers to a lamp: x, y, z of its foot and how tall it is, in decimetres; less than nought for a car park's white mast. */
export const LAMP_STRIDE = 4;
/** Metres across of a lamp's glow. */
const GLOW_M = 11;
const NEAR_COUNT = 700;
const AMBER = [1, 0.74, 0.42];
const WHITE = [0.85, 0.9, 1];

/** Points of light that are there after dark only, and never smaller than `leastPx`. */
export function nightGlow(geometry: THREE.BufferGeometry, sizeM: number, leastPx: number): THREE.Points {
  const material = new THREE.PointsMaterial({ map: lampGlow(), vertexColors: true, size: sizeM, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.townLamps = townLamps;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float townLamps;")
      .replace("#include <color_vertex>", "#include <color_vertex>\nvColor *= townLamps;")
      .replace("#include <fog_vertex>", `gl_PointSize = townLamps > 0.0 ? max(gl_PointSize, ${leastPx.toFixed(1)}) : 0.0;\n#include <fog_vertex>`);
  };
  const glow = new THREE.Points(geometry, material);
  glow.renderOrder = 1000;
  return glow;
}

/** The posts, and what shines at the top of them. */
export function buildStreetLamps(lamps: Int16Array): THREE.Object3D[] {
  const count = lamps.length / LAMP_STRIDE;
  const post = new THREE.CylinderGeometry(0.07, 0.13, 1, 4, 1, true).translate(0, 0.5, 0);
  const posts = new THREE.InstancedMesh(post, new THREE.MeshStandardMaterial({ color: "#8A8D90", roughness: 0.7 }), count);
  posts.name = "model";
  const place = new THREE.Object3D();
  const [points, colors]: number[][] = [[], []];
  for (let i = 0; i < count; i++) {
    const [x, y, z, tall] = lamps.subarray(i * LAMP_STRIDE, (i + 1) * LAMP_STRIDE);
    place.position.set(x / 10, y / 10, z / 10);
    place.scale.set(1, Math.abs(tall) / 10, 1);
    place.updateMatrix();
    posts.setMatrixAt(i, place.matrix);
    points.push(x / 10, (y + Math.abs(tall)) / 10, z / 10);
    colors.push(...(tall > 0 ? AMBER : WHITE).map((value) => value * 0.55));
  }
  posts.computeBoundingSphere();
  const heads = new THREE.BufferGeometry();
  heads.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  heads.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return [nearFirst(posts, NEAR_COUNT), nightGlow(heads, GLOW_M, 1.8)];
}
