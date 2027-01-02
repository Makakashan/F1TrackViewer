import { expect, test } from "bun:test";
import * as THREE from "three";
import { nearFirst, setLowDetail } from "./near-instances";

test("low detail keeps the nearest instances, and full detail brings the rest back", () => {
  const mesh = () => new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 10);
  const [thinned, short, whole] = [nearFirst(mesh(), 4), nearFirst(mesh(), 40), mesh()];
  const town = new THREE.Group().add(thinned, short, whole);
  setLowDetail(town, true);
  expect([thinned.count, short.count, whole.count]).toEqual([4, 10, 10]);
  setLowDetail(town, false);
  expect(thinned.count).toBe(10);
});
