import * as THREE from "three";

/** Only so many of a mesh's instances, which come nearest the lap first, are drawn where detail is low: past them they are a pixel each, and cost a phone as much. */
export function nearFirst<T extends THREE.InstancedMesh>(mesh: T, nearCount: number): T {
  mesh.userData.nearCount = nearCount;
  return mesh;
}

export function setLowDetail(root: THREE.Object3D, isLow: boolean) {
  root.traverse((node) => {
    if (!(node instanceof THREE.InstancedMesh) || node.userData.nearCount === undefined) return;
    const all = node.instanceMatrix.count;
    node.count = isLow ? Math.min(all, node.userData.nearCount) : all;
  });
}
