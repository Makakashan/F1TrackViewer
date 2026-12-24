import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { BoatKind, HelicopterRoute } from "@/data/traffic";
import { seaClock, seaWaves } from "@/lib/env/water";

/** What sails and flies, in metres, facing +z, a few hundred triangles each: they are seen from the hillside. */

const WHITE = "#f4f5f3";
const GLASS = "#26323d";
const TEAK = "#b08a5e";
const STEEL = "#8d949a";

type Corner = [number, number, number];

/** One colour over a shape, ready to be merged with others. */
function painted(shape: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const flat = shape.index ? shape.toNonIndexed() : shape;
  flat.deleteAttribute("uv");
  const { r, g, b } = new THREE.Color(color);
  flat.setAttribute("color", new THREE.Float32BufferAttribute(new Array(flat.attributes.position.count).fill([r, g, b]).flat(), 3));
  flat.computeVertexNormals();
  return flat;
}

const box = (across: number, tall: number, long: number, x: number, y: number, z: number, color: string) =>
  painted(new THREE.BoxGeometry(across, tall, long).translate(x, y + tall / 2, z), color);

const tube = (radius: number, end: number, long: number, color: string) =>
  painted(new THREE.CylinderGeometry(end, radius, long, 7).rotateX(-Math.PI / 2), color);

function faces(corners: Corner[], color: string): THREE.BufferGeometry {
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.Float32BufferAttribute(corners.flat(), 3));
  return painted(shape, color);
}

const merged = (parts: THREE.BufferGeometry[]) => mergeGeometries(parts);

/** Half the beam from stern to bow. */
const STATIONS: [number, number][] = [[0, 0.41], [0.12, 0.47], [0.45, 0.5], [0.7, 0.43], [0.87, 0.24], [1, 0]];

/** Topsides raked in to the waterline, and a flat deck with some sheer. */
function hull(lengthM: number, beamM: number, freeboardM: number, color: string, deckColor: string): THREE.BufferGeometry[] {
  const [sides, deck]: Corner[][] = [[], []];
  const rim = ([t, half]: [number, number], side: number): Corner => [side * half * beamM, freeboardM * (1 + 0.35 * t * t), (t - 0.5) * lengthM];
  const foot = ([t, half]: [number, number], side: number): Corner => [side * half * beamM * 0.8, -0.5, (t * 0.93 - 0.5) * lengthM];
  for (let i = 0; i + 1 < STATIONS.length; i++) {
    const [a, b] = [STATIONS[i], STATIONS[i + 1]];
    for (const side of [-1, 1]) {
      const quad = [rim(a, side), rim(b, side), foot(b, side), foot(a, side)];
      const [p, q, r, s] = side > 0 ? quad : [quad[1], quad[0], quad[3], quad[2]];
      sides.push(p, r, q, p, s, r);
    }
    deck.push(rim(a, -1), rim(a, 1), rim(b, 1), rim(a, -1), rim(b, 1), rim(b, -1));
  }
  const [left, right] = [-1, 1].map((side) => [rim(STATIONS[0], side), foot(STATIONS[0], side)]);
  sides.push(left[0], right[1], right[0], left[0], left[1], right[1]);
  return [faces(sides, color), faces(deck, deckColor)];
}

/** Built at this length and scaled to the boat's own. */
export const BOAT_LENGTH_M: Record<BoatKind, number> = { sail: 14, motor: 12, yacht: 55 };

export function boatGeometry(kind: BoatKind): THREE.BufferGeometry {
  if (kind === "sail") {
    const [boom, top] = [2.4, 18.5];
    return merged([
      ...hull(14, 4, 1.1, WHITE, TEAK),
      box(2, 0.6, 4.6, 0, 1.15, 0.6, WHITE),
      box(0.16, top - 1, 0.16, 0, 1.1, 1.2, STEEL),
      box(0.12, 0.12, 5.6, 0, boom - 0.2, -1.7, STEEL),
      // The wind is on the beam: both sails belly out to the same side.
      faces([[0, boom, 1.05], [0, top, 1.05], [0.75, 7, -1.4], [0, boom, 1.05], [0.75, 7, -1.4], [0.55, boom, -4.4], [0, top, 1.05], [0.1, top - 0.6, 0.5], [0.75, 7, -1.4]], "#fbfaf5"),
      faces([[0, 1.5, 6.7], [0, top - 2, 1.4], [1.1, 4.5, 2.6], [0, 1.5, 6.7], [1.1, 4.5, 2.6], [0.9, 1.9, 1.7]], "#f3f1ea"),
    ]);
  }
  if (kind === "motor") {
    return merged([
      ...hull(12, 3.6, 1.3, WHITE, TEAK),
      box(2.6, 0.9, 4.6, 0, 1.4, 0.4, GLASS),
      box(2.8, 0.18, 4.2, 0, 2.3, 0, WHITE),
      box(2.9, 0.5, 1.2, 0, 1.3, -4.6, "#e8e3d6"),
    ]);
  }
  const decks: [number, number, number, number][] = [[8.4, 31, -5, 3.9], [7.4, 23, -6, 6.6], [5.6, 13, -5, 9.3]];
  return merged([
    ...hull(55, 10, 3.6, WHITE, TEAK),
    ...decks.flatMap(([across, long, z, y]) => [
      box(across, 1.5, long, 0, y, z, GLASS),
      box(across + 0.7, 1.2, long + 3, 0, y + 1.5, z - 0.8, WHITE),
    ]),
    box(0.5, 5, 0.9, 0, 12, -7, WHITE),
    box(4, 0.4, 0.6, 0, 14.6, -7, WHITE),
  ]);
}

/** Of a five-bladed kind of the H130's size: 10.7 m of rotor, its tail fan in a shroud. */
export const ROTOR = { aboveM: 3.15, radiusM: 5.35 };

const LIVERY: Record<HelicopterRoute["livery"], [string, string]> = { tv: ["#23408f", WHITE], shuttle: [WHITE, "#c22a30"] };

export function helicopterGeometry(livery: HelicopterRoute["livery"]): THREE.BufferGeometry {
  const [body, trim] = LIVERY[livery];
  const shell = (sphere: THREE.SphereGeometry, grown: number, color: string) =>
    painted(sphere.scale(1.02 * grown, 1.12 * grown, 2.3 * grown).translate(0, 1.55, 0.9), color);
  return merged([
    shell(new THREE.SphereGeometry(1, 14, 10), 1, body),
    // The nose is all glass, bar the belly.
    shell(new THREE.SphereGeometry(1, 10, 5, 0.08 * Math.PI, 0.84 * Math.PI, 0.24 * Math.PI, 0.36 * Math.PI), 1.015, GLASS),
    box(0.9, 0.7, 2.2, 0, 2.35, 0.1, trim),
    tube(0.42, 0.2, 5.4, body).translate(0, 1.95, -3.7),
    painted(new THREE.CylinderGeometry(0.75, 0.75, 0.28, 12).rotateZ(Math.PI / 2).translate(0, 2.1, -6.4), trim),
    box(0.14, 1.1, 0.6, 0, 2.7, -6.7, trim),
    box(0.1, 0.5, 0.1, 0, 2.95, 0.2, STEEL),
    ...[-1, 1].flatMap((side) => [
      box(0.1, 0.1, 3.4, side * 1.05, 0, 0.7, STEEL),
      box(0.08, 0.8, 0.08, side * 0.95, 0, 1.6, STEEL),
      box(0.08, 0.8, 0.08, side * 0.95, 0, -0.2, STEEL),
    ]),
  ]);
}

export function rotorGeometry(): THREE.BufferGeometry {
  return merged([0, 1, 2].map((n) =>
    painted(new THREE.BoxGeometry(0.3, 0.05, ROTOR.radiusM).translate(0, 0, ROTOR.radiusM / 2).rotateY((n * 2 * Math.PI) / 3), "#30343a")));
}

/** Wing tips flap by how far out they are; each bird has its own beat, and glides in between. */
export function gullMaterial(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.seaTime = seaClock;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float beat;\nuniform float seaTime;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
float glide = smoothstep(-0.2, 0.5, sin(seaTime * 0.6 + beat * 6.28));
transformed.y += abs(position.x) * (0.12 + 0.55 * glide * sin(seaTime * (9.0 + 2.0 * beat) + beat * 50.0) - 0.18 * max(0.0, abs(position.x) - 0.35));`);
  };
  return material;
}

/** A yellow-legged gull: 1.4 m from tip to tip, grey above with black tips. */
export function gullGeometry(): THREE.BufferGeometry {
  const wing = (side: number) => [
    faces([[0, 0, 0.16], [side * 0.36, 0, 0.2], [side * 0.36, 0, -0.06], [0, 0, 0.16], [side * 0.36, 0, -0.06], [0, 0, -0.14]], "#c3c9ce"),
    faces([[side * 0.36, 0, 0.2], [side * 0.62, 0, 0.06], [side * 0.36, 0, -0.06]], "#c3c9ce"),
    faces([[side * 0.62, 0, 0.06], [side * 0.72, 0, -0.08], [side * 0.36, 0, -0.06]], "#24262a"),
  ];
  return merged([
    painted(new THREE.OctahedronGeometry(1).scale(0.08, 0.08, 0.3), "#fbfbf8"),
    faces([[0, 0, -0.2], [0.09, 0, -0.42], [-0.09, 0, -0.42]], "#fbfbf8"),
    ...wing(-1), ...wing(1),
  ]);
}

/** Behind a boat: a wave off its bow to each side, foam off its stern, and pale churned water long after. */
const TRAIL = { seconds: 38, stepM: 3, raiseM: 0.1, armSeconds: 7, armSlope: 0.2, foamSlope: 0.045, foamMostM: 12 };

export interface TrailWay {
  line: THREE.CatmullRomCurve3;
  lapM: number;
  speedMs: number;
  lengthM: number;
  /** How far apart boats follow one another on it, and where on it one of them starts. */
  apartM: number;
  startM: number;
  /** How much of a stir it makes, of 1. */
  stir: number;
}

/** A strip all along each way, so what a boat leaves bends as its way did. The shader finds how far ahead the boat is. */
export function trailGeometry(ways: TrailWay[]): THREE.BufferGeometry {
  const [positions, passing, running, indices]: number[][] = [[], [], [], []];
  const [at, along] = [new THREE.Vector3(), new THREE.Vector3()];
  for (const { line, lapM, speedMs, lengthM, apartM, startM, stir } of ways) {
    const steps = Math.ceil(lapM / TRAIL.stepM);
    const wideM = 0.2 * lengthM + Math.max(TRAIL.foamMostM, speedMs * TRAIL.armSeconds * TRAIL.armSlope);
    for (let i = 0; i <= steps; i++) {
      line.getPointAt(i / steps, at);
      line.getTangentAt(i / steps, along);
      const first = positions.length / 3;
      if (i < steps) indices.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
      for (const acrossM of [-wideM, wideM]) {
        positions.push(at.x + along.z * acrossM, TRAIL.raiseM, at.z - along.x * acrossM);
        passing.push((i / steps) * lapM, acrossM, stir);
        running.push(startM, speedMs, apartM, lengthM);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("passing", new THREE.Float32BufferAttribute(passing, 3));
  geometry.setAttribute("running", new THREE.Float32BufferAttribute(running, 4));
  geometry.setIndex(indices);
  return geometry;
}

export function trailMaterial(): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.seaTime = seaClock;
    shader.uniforms.seaWaves = { value: seaWaves() };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 passing;\nattribute vec4 running;\nvarying vec3 vPassing;\nvarying vec4 vRunning;\nvarying vec2 vInScene;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPassing = passing;\nvRunning = running;\nvInScene = position.xz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vPassing;\nvarying vec4 vRunning;\nvarying vec2 vInScene;\nuniform float seaTime;\nuniform sampler2D seaWaves;")
      .replace("#include <color_fragment>", `#include <color_fragment>
float lengthM = vRunning.w;
float asternM = mod(vRunning.x + seaTime * vRunning.y + 0.45 * lengthM - vPassing.x, vRunning.z);
float gone = min(asternM / min(vRunning.y * ${TRAIL.seconds.toFixed(1)}, vRunning.z), 1.0);
float offM = abs(vPassing.y);
// Long along the way and short across it, at sizes that never fall in step.
float broken = 0.75 * texture2D(seaWaves, vPassing.xy / vec2(17.3, 8.1)).b + 0.6 * texture2D(seaWaves, mat2(0.8, 0.6, -0.6, 0.8) * vInScene / 13.7).b + 0.6 * texture2D(seaWaves, vInScene / 53.0).b - 0.97;
float armGone = min(asternM / (vRunning.y * ${TRAIL.armSeconds.toFixed(1)}), 1.0);
float arm = (1.0 - smoothstep(0.0, 0.5 + 0.03 * asternM, abs(offM - 0.05 * lengthM - ${TRAIL.armSlope} * asternM))) * pow(1.0 - armGone, 1.4) * smoothstep(0.0, 0.1 * lengthM, asternM);
float sternM = max(asternM - 0.85 * lengthM, 0.0);
float foamM = min(0.09 * lengthM + ${TRAIL.foamSlope} * sternM, ${TRAIL.foamMostM.toFixed(1)});
// Its edge is as ragged as the water it spreads over.
float inFoam = (1.0 - smoothstep(0.45, 1.0, offM / foamM - 0.9 * broken * (0.3 + gone))) * step(0.001, sternM);
float foam = inFoam * pow(1.0 - gone, 3.0) * (0.3 + 0.7 * smoothstep(-0.35, 0.3, broken - 0.4 * gone)) + 0.7 * arm * smoothstep(-0.4, 0.3, broken);
float churned = 0.22 * inFoam * (1.0 - gone);
diffuseColor.rgb = mix(vec3(0.13, 0.42, 0.52), vec3(0.88, 0.95, 0.97), foam / (foam + churned + 0.001));
diffuseColor.a *= clamp(foam + churned, 0.0, 0.88) * vPassing.z;`);
  };
  return material;
}
