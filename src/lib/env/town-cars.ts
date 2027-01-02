import * as THREE from "three";
import { nightGlow } from "@/lib/env/street-lamps";
import { townLamps } from "@/lib/env/town-lamps";
import { TownTraffic, type TrafficLane } from "@/lib/env/town-traffic";

/** In the shares they are bought in under this sun: white first, then silver and grey. */
const PAINTS = [
  ..."#EFEFEB #EFEFEB #EFEFEB #E6E7E4 #E6E7E4 #E6E7E4 #DADCDB #DADCDB #C6C9CB #C6C9CB #B1B5B8 #B1B5B8 #8E9397 #8E9397 #6A6E72 #4B4E52 #33363A #33363A #2A2C2F #B3A78F #A3967C #6B2F2B #3B4E63".split(" "),
].map((color) => new THREE.Color(color));
const [GLASS, RUBBER, SHADE, WHITE, TAIL] = ["#1D242B", "#1A1A1B", "#3B3A38", "#FFFFFF", "#7A1712"].map((color) => new THREE.Color(color));
/** What shines after dark. */
const LAMP = { none: 0, head: 1, tail: 2 };
/** Metres across of a headlight's glow, seen from the air long after the lamp itself is too small. */
const GLOW_M = 8;

type Corner = [number, number, number];

/** A saloon five metres long, its nose toward +z. */
function carShell(): THREE.BufferGeometry {
  const [positions, colors, lamps]: number[][] = [[], [], []];
  /** Corners in order round the face, seen from where they run anticlockwise. */
  const quad = ([a, b, c, d]: [Corner, Corner, Corner, Corner], color: THREE.Color, lamp = LAMP.none) => {
    for (const corner of [a, b, c, a, c, d]) {
      positions.push(...corner);
      colors.push(color.r, color.g, color.b);
      lamps.push(lamp);
    }
  };
  /** A box narrower at the top, with no floor: half widths and ends at either height. */
  const hull = (y0: number, y1: number, half: [number, number], back: [number, number], front: [number, number], sides: THREE.Color) => {
    const at = (x: number, up: 0 | 1, z: [number, number]): Corner => [x * half[up], up ? y1 : y0, z[up]];
    quad([at(-1, 0, front), at(1, 0, front), at(1, 1, front), at(-1, 1, front)], sides);
    quad([at(1, 0, back), at(-1, 0, back), at(-1, 1, back), at(1, 1, back)], sides);
    quad([at(1, 0, front), at(1, 0, back), at(1, 1, back), at(1, 1, front)], sides);
    quad([at(-1, 0, back), at(-1, 0, front), at(-1, 1, front), at(-1, 1, back)], sides);
    quad([at(-1, 1, front), at(1, 1, front), at(1, 1, back), at(-1, 1, back)], WHITE);
  };
  // The dark under it, which no shadow map is fine enough for.
  quad([[-1.05, 0.12, 2.5], [1.05, 0.12, 2.5], [1.05, 0.12, -2.5], [-1.05, 0.12, -2.5]], SHADE);
  hull(0.28, 0.92, [0.92, 0.88], [-2.35, -2.3], [2.4, 2.25], WHITE);
  hull(0.92, 1.5, [0.84, 0.66], [-1.75, -1.2], [1.15, 0.35], GLASS);
  for (const side of [-1, 1]) {
    const [near, far] = [side * 0.55 - 0.2, side * 0.55 + 0.2];
    quad([[near, 0.6, 2.36], [far, 0.6, 2.36], [far, 0.78, 2.33], [near, 0.78, 2.33]], WHITE, LAMP.head);
    quad([[far, 0.6, -2.36], [near, 0.6, -2.36], [near, 0.78, -2.34], [far, 0.78, -2.34]], TAIL, LAMP.tail);
    for (const z of [-1.45, 1.45]) {
      const x = side * 0.94;
      const wheel: Corner[] = [[x, 0.04, z + 0.2], [x, 0.24, z + 0.34], [x, 0.5, z + 0.24], [x, 0.6, z], [x, 0.5, z - 0.24], [x, 0.24, z - 0.34], [x, 0.04, z - 0.2]];
      const round = side > 0 ? wheel : wheel.reverse();
      for (const i of [1, 3, 5]) quad([round[0], round[i], round[i + 1], round[Math.min(6, i + 2)]], RUBBER);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("lamp", new THREE.Float32BufferAttribute(lamps, 1));
  geometry.computeVertexNormals();
  return geometry;
}

function carMaterial(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.townLamps = townLamps;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float lamp;\nvarying float vLamp;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLamp = lamp;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float townLamps;\nvarying float vLamp;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
// What the lamps over a street leave on a roof.
totalEmissiveRadiance += townLamps * diffuseColor.rgb * vec3(1.0, 0.86, 0.68) * 0.22 * max(0.0, vNormal.y * 0.5 + 0.5);
if (vLamp > 0.5) totalEmissiveRadiance += townLamps * (vLamp > 1.5 ? vec3(1.6, 0.10, 0.05) : vec3(2.2, 2.1, 1.8));`);
  };
  return material;
}

/** The town's cars and their lights, and what drives them on by so many seconds. */
export function buildTownCars(lanes: TrafficLane[]): { group: THREE.Group; drive: (seconds: number) => void } {
  const traffic = new TownTraffic(lanes);
  const { count } = traffic;
  const cars = new THREE.InstancedMesh(carShell(), carMaterial(), count);
  cars.name = "traffic";
  cars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let n = 0; n < count; n++) cars.setColorAt(n, PAINTS[(n * 7) % PAINTS.length]);

  // Two to a car: white ahead and red behind.
  const spots = new THREE.BufferAttribute(new Float32Array(count * 6), 3).setUsage(THREE.DynamicDrawUsage);
  const glows = new THREE.BufferGeometry();
  glows.setAttribute("position", spots);
  glows.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [1, 0.95, 0.82, 0.9, 0.06, 0.02]).flat(), 3));
  const lights = nightGlow(glows, GLOW_M, 3);
  lights.name = "traffic";
  // All over the town, and never the same.
  for (const mesh of [cars, lights]) mesh.frustumCulled = false;

  const matrices = cars.instanceMatrix.array;
  const ends = spots.array;
  const drive = (seconds: number) => {
    traffic.step(seconds);
    traffic.each((n, { x, y, z, heading, pitch, size }) => {
      const [sinH, cosH, sinP, cosP] = [Math.sin(heading), Math.cos(heading), Math.sin(pitch), Math.cos(pitch)];
      const shown = Math.max(0, size);
      // A saloon, a four by four, a small one.
      const [wide, tall, long] = [0.96 * shown, (n % 3 ? 1 : 1.17) * shown, (0.9 + (n % 5) * 0.035) * shown];
      // Turned, then pitched, then scaled, written out: composed by three.js it is the dearest thing in the frame.
      const m = n * 16;
      matrices[m] = cosH * wide;
      matrices[m + 2] = -sinH * wide;
      matrices[m + 4] = sinH * sinP * tall;
      matrices[m + 5] = cosP * tall;
      matrices[m + 6] = cosH * sinP * tall;
      matrices[m + 8] = sinH * cosP * long;
      matrices[m + 9] = -sinP * long;
      matrices[m + 10] = cosH * cosP * long;
      matrices[m + 12] = x;
      matrices[m + 13] = y;
      matrices[m + 14] = z;
      matrices[m + 15] = 1;
      // Under the ground while it is not all there.
      const up = size > 0.6 ? y + 0.8 : y - 50;
      const s = n * 6;
      ends[s] = x + sinH * 2.7;
      ends[s + 1] = ends[s + 4] = up;
      ends[s + 2] = z + cosH * 2.7;
      ends[s + 3] = x - sinH * 2.7;
      ends[s + 5] = z - cosH * 2.7;
    });
    cars.instanceMatrix.needsUpdate = true;
    spots.needsUpdate = true;
  };
  drive(0);
  return { group: new THREE.Group().add(cars, lights), drive };
}
