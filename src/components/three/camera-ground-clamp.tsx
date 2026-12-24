"use client";

/**
 * Keeps the camera out of the hill, and what it turns and zooms about on the ground in view.
 * Ground is read once into a grid of heights instead of raycasting 400k triangles per move.
 */

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";

/** How far above the ground the camera is held. Street level, not a helicopter. */
const CLEARANCE_M = 2;
/** Grid step. Fine enough to follow a street, coarse enough to stay small. */
const CELL_M = 4;
/** How far ahead the ground is looked for, and how near the pivot may come where the view meets none. */
const SIGHT_M = 3000;
const NEAREST_PIVOT_M = 20;
/** The datum the water quad lies on. Under it, the sea is a one-way surface too. */
const SEA_Y = 0;
/** The names the bake gives the ground. Buildings are not in it: they are scenery. */
const GROUND_MESHES = new Set(["terrain", "pier"]);
/** The tunnel's own body: under its roof the road runs below the hill, and the camera follows it in. */
const TUNNEL_MESHES = new Set(["tunnel", "portal", "gallery"]);

interface GroundGrid {
  minX: number;
  minZ: number;
  cols: number;
  rows: number;
  /** Ground at the middle of each cell, or `-Infinity` where the belts have none. */
  height: Float32Array;
  /** Highest tunnel in each cell, or `-Infinity` where there is no tunnel. */
  tunnelTop: Float32Array;
}

function sampleGround(scene: THREE.Object3D): GroundGrid | null {
  const meshes: { mesh: THREE.Mesh; tunnel: boolean }[] = [];
  const box = new THREE.Box3();
  scene.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const kind = node.name.replace(/_\d+$/, "");
    const tunnel = TUNNEL_MESHES.has(kind);
    if (!tunnel && !GROUND_MESHES.has(node.name)) return;
    meshes.push({ mesh: node, tunnel });
    box.expandByObject(node);
  });
  if (!meshes.length || box.isEmpty()) return null;

  const cols = Math.max(1, Math.ceil((box.max.x - box.min.x) / CELL_M));
  const rows = Math.max(1, Math.ceil((box.max.z - box.min.z) / CELL_M));
  const height = new Float32Array(cols * rows).fill(-Infinity);
  const tunnelTop = new Float32Array(cols * rows).fill(-Infinity);

  const corner = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const { mesh, tunnel } of meshes) {
    const position = mesh.geometry.getAttribute("position") as THREE.BufferAttribute | undefined;
    if (!position) continue;
    mesh.updateWorldMatrix(true, false);
    const index = mesh.geometry.getIndex();
    const count = index ? index.count : position.count;
    for (let i = 0; i + 2 < count; i += 3) {
      const [a, b, c] = corner;
      for (let k = 0; k < 3; k++) {
        corner[k].fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld);
      }
      const area = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
      const colFrom = Math.max(0, Math.floor((Math.min(a.x, b.x, c.x) - box.min.x) / CELL_M));
      const colTo = Math.min(cols - 1, Math.floor((Math.max(a.x, b.x, c.x) - box.min.x) / CELL_M));
      const rowFrom = Math.max(0, Math.floor((Math.min(a.z, b.z, c.z) - box.min.z) / CELL_M));
      const rowTo = Math.min(rows - 1, Math.floor((Math.max(a.z, b.z, c.z) - box.min.z) / CELL_M));
      for (let row = rowFrom; row <= rowTo; row++) {
        for (let col = colFrom; col <= colTo; col++) {
          const at = row * cols + col;
          if (tunnel) {
            tunnelTop[at] = Math.max(tunnelTop[at], a.y, b.y, c.y);
            continue;
          }
          // The triangle over the cell's middle is the ground there. A cell's highest corner is not:
          // by a cliff that held the camera tens of metres over the street.
          const x = box.min.x + (col + 0.5) * CELL_M;
          const z = box.min.z + (row + 0.5) * CELL_M;
          const u = ((x - a.x) * (c.z - a.z) - (c.x - a.x) * (z - a.z)) / area;
          const v = ((b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z)) / area;
          if (!(u >= 0 && v >= 0 && u + v <= 1)) continue;
          height[at] = Math.max(height[at], a.y + u * (b.y - a.y) + v * (c.y - a.y));
        }
      }
    }
  }

  return { minX: box.min.x, minZ: box.min.z, cols, rows, height, tunnelTop };
}

/** The ground under a point, off the four cell middles round it. Off the land it is the sea. */
function groundAt(grid: GroundGrid, x: number, y: number, z: number): number {
  const { minX, minZ, cols, rows, height, tunnelTop } = grid;
  const atCol = (x - minX) / CELL_M;
  const atRow = (z - minZ) / CELL_M;
  if (atCol < 0 || atRow < 0 || atCol >= cols || atRow >= rows) return -Infinity;
  // Under a tunnel's roof the hill above is not the floor: the road inside is.
  if (y <= tunnelTop[Math.floor(atRow) * cols + Math.floor(atCol)] + CLEARANCE_M) return -Infinity;
  const col = Math.min(cols - 2, Math.max(0, Math.floor(atCol - 0.5)));
  const row = Math.min(rows - 2, Math.max(0, Math.floor(atRow - 0.5)));
  const along = Math.min(1, Math.max(0, atCol - 0.5 - col));
  const down = Math.min(1, Math.max(0, atRow - 0.5 - row));
  // The sea is one quad at the datum: from below it is culled and the whole diorama shows through it.
  const cell = (dr: number, dc: number) => Math.max(height[(row + dr) * cols + col + dc], SEA_Y);
  return (
    (cell(0, 0) * (1 - along) + cell(0, 1) * along) * (1 - down) + (cell(1, 0) * (1 - along) + cell(1, 1) * along) * down
  );
}

/** How far along the view the ground is, or null where the view meets none. */
function groundAhead(grid: GroundGrid, from: THREE.Vector3, view: THREE.Vector3): number | null {
  let clear = 0;
  for (let away = CELL_M / 2; away < SIGHT_M; ) {
    const y = from.y + view.y * away;
    const over = y - Math.max(groundAt(grid, from.x + view.x * away, y, from.z + view.z * away), SEA_Y);
    if (over <= 0) return (clear + away) / 2;
    clear = away;
    away += Math.max(CELL_M / 2, over / 2);
  }
  return null;
}

export interface CameraGroundClampProps {
  /** Bumped when a belt lands, so the grid is read again over the new ground. */
  version: number;
  /** The camera is on a car, and turns about that. */
  isFollowing: boolean;
}

interface Orbit {
  target: THREE.Vector3;
  addEventListener(type: "start", listener: () => void): void;
  removeEventListener(type: "start", listener: () => void): void;
}

export default function CameraGroundClamp({ version, isFollowing }: CameraGroundClampProps) {
  const scene = useThree((state) => state.scene);
  const invalidate = useThree((state) => state.invalidate);
  const camera = useThree((state) => state.camera);
  const controls = useThree((state) => state.controls) as unknown as Orbit | null;
  const gridRef = useRef<GroundGrid | null>(null);

  useEffect(() => {
    gridRef.current = sampleGround(scene);
    invalidate();
  }, [scene, version, invalidate]);

  // A zoom closes on the pivot and never passes it, and a pan drags the pivot along at its own
  // height: left hanging in the air, it stopped the camera there. So each gesture starts by moving
  // it along the view to the ground, which does not turn the picture.
  useEffect(() => {
    if (!controls || isFollowing) return;
    const view = new THREE.Vector3();
    const settle = () => {
      const grid = gridRef.current;
      if (!grid) return;
      camera.getWorldDirection(view);
      const away = groundAhead(grid, camera.position, view)
        ?? Math.max(NEAREST_PIVOT_M, camera.position.distanceTo(controls.target));
      controls.target.copy(camera.position).addScaledVector(view, away);
    };
    controls.addEventListener("start", settle);
    return () => controls.removeEventListener("start", settle);
  }, [camera, controls, isFollowing]);

  // After `OrbitControls`, which runs at priority -1 and writes the position
  // this corrects. The next update reads the corrected position back, so the
  // controls follow the clamp rather than fighting it.
  useFrame(({ camera }) => {
    const grid = gridRef.current;
    if (!grid) return;
    const floor = groundAt(grid, camera.position.x, camera.position.y, camera.position.z);
    if (camera.position.y < floor + CLEARANCE_M) camera.position.y = floor + CLEARANCE_M;
  });

  return null;
}
