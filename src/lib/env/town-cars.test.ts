import { expect, test } from "bun:test";
import * as THREE from "three";

// The glow's picture is drawn on a canvas, which there is none of here.
const context = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} };
Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => context }) } });
const { buildTownCars } = await import("./town-cars");

test("a car's matrix is the turn, the pitch and the scale three.js would compose", () => {
  // Uphill to the north-east.
  const { group, drive } = buildTownCars([{ speedMs: 12, everyM: 400, at: [0, 0, 0, 3000, 600, -4000], stops: [] }]);
  drive(0.1);
  const cars = group.children.find((node) => node instanceof THREE.InstancedMesh) as THREE.InstancedMesh;
  const matrix = new THREE.Matrix4();
  cars.getMatrixAt(0, matrix);
  const [at, turn, size] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
  matrix.decompose(at, turn, size);
  const nose = new THREE.Vector3(0, 0, 1).applyQuaternion(turn);
  const way = new THREE.Vector3(300, 60, -400).normalize();
  expect(nose.distanceTo(way)).toBeLessThan(0.01);
  expect(new THREE.Vector3(0, 1, 0).applyQuaternion(turn).y).toBeGreaterThan(0.9);
  expect(size.y).toBeGreaterThan(0.9);
  expect(new THREE.Matrix4().compose(at, turn, size).elements.every((value, i) => Math.abs(value - matrix.elements[i]) < 1e-3)).toBe(true);
});
