"use client";

import { useGLTF } from "@react-three/drei";
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GRID_SPACING } from "@/lib/cars/car-config";
import { buildCarMesh, disposeCarMesh } from "@/lib/cars/car-mesh";
import { buildGrid, GRID_SIZE, type GridEntry } from "@/lib/race/f1-teams";

/** Instances are placed, never resized; one shared vector avoids the churn. */
const UNIT_SCALE = new THREE.Vector3(1, 1, 1);
/** The dark under a floor that nearly touches the road: the sun's map is too coarse for it, and night has none. It lies over paint. */
const UNDERBODY = { darkness: 0.8, margin: 0.3, fade: 0.55, lift: 0.035, texelsPerMetre: 12 };

function buildUnderbody(car: THREE.Vector3) {
  const { darkness, margin, fade, lift, texelsPerMetre } = UNDERBODY;
  const [width, length] = [car.x + 2 * margin, car.z + 2 * margin];
  const [across, along] = [width, length].map((metres) => Math.round(metres * texelsPerMetre));
  const shade = new Uint8Array(across * along * 4);
  const inward = (at: number, size: number) => THREE.MathUtils.smoothstep(Math.min(at + 0.5, size - at - 0.5) / texelsPerMetre, 0, fade);
  for (let i = 0; i < across * along; i++) shade[i * 4 + 1] = 255 * inward(i % across, across) * inward(Math.floor(i / across), along);
  const alphaMap = new THREE.DataTexture(shade, across, along);
  alphaMap.magFilter = alphaMap.minFilter = THREE.LinearFilter;
  alphaMap.needsUpdate = true;
  return {
    geometry: new THREE.PlaneGeometry(width, length).rotateX(-Math.PI / 2).translate(0, lift, 0),
    material: new THREE.MeshBasicMaterial({
      color: 0x000000,
      alphaMap,
      opacity: darkness,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    }),
  };
}

/** A car with its shadow: one further than this out of the picture has nothing to draw in it. */
const CAR_REACH_M = 12;

export interface CarFleetStats {
  cars: number;
  /** One per material — the whole fleet costs this many, not this many each. */
  drawCalls: number;
  /** Triangles for a single car. */
  trianglesPerCar: number;
  /** Half-extent of the default formation, so a caller can frame it. */
  formationRadius: number;
  parts: { name: string; triangles: number; slot: string | null }[];
}

export interface CarFleetHandle {
  count: number;
  /** Place one car; the next frame draws it there. */
  setCar(
    index: number,
    position: THREE.Vector3,
    quaternion: THREE.Quaternion,
  ): void;
}

export interface CarFleetProps {
  url: string;
  /** How many cars to render. Defaults to a full twenty-car grid. */
  count?: number;
  /** Livery assignment per slot; defaults to the 2025 grid. */
  grid?: GridEntry[];
  /** Draw order for every part — renderOrder is per object in three.js. */
  renderOrder?: number;
  onStats?: (stats: CarFleetStats) => void;
}

/** A whole grid of cars, drawn as one InstancedMesh per material and only where the camera sees them. */
const CarFleet = forwardRef<CarFleetHandle, CarFleetProps>(function CarFleet(
  { url, count = GRID_SIZE, grid, renderOrder = 0, onStats },
  ref,
) {
  const { scene } = useGLTF(url);

  const car = useMemo(() => buildCarMesh(scene), [scene]);
  useEffect(() => () => disposeCarMesh(car), [car]);

  const entries = useMemo(() => grid ?? buildGrid(count), [grid, count]);

  const materials = useMemo(
    () =>
      car.parts.map(
        (part) =>
          new THREE.MeshStandardMaterial({
            // White, because instanceColor multiplies into it.
            color: 0xffffff,
            metalness: part.metalness,
            roughness: part.roughness,
          }),
      ),
    [car],
  );
  useEffect(
    () => () => {
      for (const material of materials) material.dispose();
    },
    [materials],
  );

  const underbody = useMemo(() => buildUnderbody(car.size), [car]);
  useEffect(
    () => () => {
      underbody.geometry.dispose();
      underbody.material.alphaMap?.dispose();
      underbody.material.dispose();
    },
    [underbody],
  );

  const group = useRef<THREE.Group>(null);
  const scene3d = useThree((state) => state.scene);

  /** A staggered grid, so the fleet is visible before anything drives it. */
  const matrices = useMemo(() => {
    const list = Array.from({ length: count }, () => new THREE.Matrix4());
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const rows = Math.ceil(count / 2);
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / 2);
      const side = i % 2 === 0 ? -1 : 1;
      position.set((row - (rows - 1) / 2) * GRID_SPACING, 0, side * 4);
      list[i].compose(position, quaternion, UNIT_SCALE);
    }
    return list;
  }, [count]);

  /** Half-extent of the default formation, for framing. */
  const formationRadius = useMemo(
    () => (Math.ceil(count / 2) * GRID_SPACING) / 2 + 6,
    [count],
  );

  /** One buffer of placements for every part. */
  const placements = useMemo(
    () => new THREE.InstancedBufferAttribute(new Float32Array(count * 16), 16).setUsage(THREE.DynamicDrawUsage),
    [count],
  );

  /** Each part's colours, car by car. */
  const colours = useMemo(
    () =>
      car.parts.map((part) =>
        Array.from({ length: count }, (_, i) =>
          part.slot ? new THREE.Color(entries[i % entries.length].team.livery[part.slot]) : part.color,
        ),
      ),
    [car, count, entries],
  );

  const attachPart = useCallback(
    (mesh: THREE.InstancedMesh | null) => {
      if (mesh) mesh.instanceMatrix = placements;
    },
    [placements],
  );

  // The scene's hook and not a frame's: by then the camera stands where the picture is taken from.
  useEffect(() => {
    const parts = group.current;
    if (!parts) return;
    const frustum = new THREE.Frustum();
    const view = new THREE.Matrix4();
    const reach = new THREE.Sphere(undefined, CAR_REACH_M);
    const drawn: number[] = [];

    scene3d.onBeforeRender = (_renderer, _scene, camera) => {
      frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      let seen = 0;
      let recolour = false;
      for (let i = 0; i < count; i++) {
        reach.center.setFromMatrixPosition(matrices[i]).applyMatrix4(parts.matrixWorld);
        if (!frustum.intersectsSphere(reach)) continue;
        matrices[i].toArray(placements.array, seen * 16);
        recolour ||= drawn[seen] !== i;
        drawn[seen++] = i;
      }
      placements.needsUpdate = true;
      parts.children.forEach((child, partIndex) => {
        const mesh = child as THREE.InstancedMesh;
        mesh.count = seen;
        // The underbody comes after the parts, and has no livery.
        if (!recolour || !colours[partIndex]) return;
        for (let i = 0; i < seen; i++) mesh.setColorAt(i, colours[partIndex][drawn[i]]);
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      });
    };
    return () => {
      scene3d.onBeforeRender = () => {};
    };
  }, [colours, count, matrices, placements, scene3d]);

  useEffect(() => {
    onStats?.({
      cars: count,
      drawCalls: car.parts.length + 1,
      trianglesPerCar: car.triangles,
      formationRadius,
      parts: car.parts.map((part) => ({
        name: part.name,
        triangles: part.triangles,
        slot: part.slot,
      })),
    });
  }, [car, count, formationRadius, onStats]);

  useImperativeHandle(
    ref,
    () => ({
      count,
      setCar(index, position, quaternion) {
        if (index < 0 || index >= count) return;
        matrices[index].compose(position, quaternion, UNIT_SCALE);
      },
    }),
    [count, matrices],
  );

  return (
    <group ref={group}>
      {car.parts.map((part, index) => (
        <instancedMesh
          key={part.name}
          ref={attachPart}
          args={[part.geometry, materials[index], count]}
          renderOrder={renderOrder}
          frustumCulled={false}
          castShadow
        />
      ))}
      <instancedMesh
        ref={attachPart}
        args={[underbody.geometry, underbody.material, count]}
        renderOrder={renderOrder}
        frustumCulled={false}
      />
    </group>
  );
});

export default CarFleet;
