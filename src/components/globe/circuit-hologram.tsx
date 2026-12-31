"use client";

import { Line } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import type { Line2, LineMaterial } from "three-stdlib";
import { useCircuitFacts } from "@/components/circuit-outline";
import { worldPerPixel } from "./globe-marker";

const RED = "#ff2a17";
/** The lap's longer side on the screen. */
const SIZE_PX = { wide: 190, narrow: 132 };
/** How long the lap takes to draw itself, and the light to run round it after. */
const DRAW_S = 1.1;
const LAP_S = 5;
/** Steps of one length the lap is cut into: a surveyed straight is a single step a tenth of the lap long. */
const STEPS = 600;
/** It waits until the globe has turned its place to the viewer: the cosine from which that is so. */
const FACING = 0.93;

/** The lap itself, lying on the globe over the place it is raced at: it draws itself, then a light runs round it. */
export function CircuitHologram({ id, position }: { id: string; position: THREE.Vector3 }) {
  const facts = useCircuitFacts(id);
  const { size, invalidate } = useThree();
  const group = useRef<THREE.Group>(null);
  const glow = useRef<Line2>(null);
  const line = useRef<Line2>(null);
  const car = useRef<THREE.Mesh>(null);
  const born = useRef<{ id: string; at: number } | null>(null);
  const at = useRef(new THREE.Vector3());

  // North up on the ground where it stands, one unit along its longer side.
  const points = useMemo(() => {
    const numbers = facts?.path.match(/-?[\d.]+/g)?.map(Number) ?? [];
    const flat = Array.from({ length: numbers.length / 2 }, (_, i) => new THREE.Vector3(numbers[i * 2], -numbers[i * 2 + 1], 0));
    if (flat.length < 3) return null;
    const box = new THREE.Box3().setFromPoints(flat);
    const centre = box.getCenter(new THREE.Vector3());
    const span = box.getSize(new THREE.Vector3());
    flat.forEach((point) => point.sub(centre).divideScalar(Math.max(span.x, span.y)));
    const lap = new THREE.CurvePath<THREE.Vector3>();
    [...flat, flat[0]].reduce((from, to) => {
      if (from.distanceTo(to) > 1e-6) lap.add(new THREE.LineCurve3(from, to));
      return to;
    });
    return lap.getSpacedPoints(STEPS);
  }, [facts]);
  const turn = useMemo(() => {
    const up = position.clone().normalize();
    const east = new THREE.Vector3(0, 1, 0).cross(up).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(east, up.clone().cross(east), up));
  }, [position]);

  useFrame(({ camera, clock }) => {
    if (!group.current || !points) return;
    if (born.current?.id !== id) {
      const place = group.current.getWorldPosition(at.current).normalize();
      group.current.visible = place.dot(camera.position) > FACING * camera.position.length();
      invalidate();
      if (!group.current.visible) return;
      born.current = { id, at: clock.elapsedTime };
    }
    const age = clock.elapsedTime - born.current.at;
    const drawn = 1 - (1 - Math.min(age / DRAW_S, 1)) ** 3;
    const px = size.width < 768 ? SIZE_PX.narrow : SIZE_PX.wide;
    group.current.scale.setScalar(px * worldPerPixel(camera, group.current.getWorldPosition(at.current), size.height));
    for (const each of [glow.current, line.current]) {
      if (each) each.geometry.instanceCount = Math.ceil(drawn * (points.length - 1));
    }
    if (glow.current) (glow.current.material as LineMaterial).opacity = 0.28 + Math.sin(age * 2.6) * 0.08;
    if (car.current) {
      car.current.visible = drawn === 1;
      const along = ((((age - DRAW_S) / LAP_S) % 1) + 1) % 1 * (points.length - 1);
      const from = Math.floor(along);
      car.current.position.lerpVectors(points[from], points[from + 1], along - from);
      // Six pixels across, whatever the lap's size.
      car.current.scale.setScalar(4.5 / px);
    }
    invalidate();
  });

  if (!points) return null;
  return (
    <group ref={group} position={position} quaternion={turn}>
      <Line ref={glow} points={points} color={RED} lineWidth={11} transparent opacity={0.3} depthTest={false} depthWrite={false} toneMapped={false} renderOrder={3} />
      <Line ref={line} points={points} color="#ffffff" lineWidth={2.4} transparent depthTest={false} depthWrite={false} toneMapped={false} renderOrder={4} />
      <mesh ref={car} renderOrder={5}>
        <circleGeometry args={[1, 24]} />
        <meshBasicMaterial color={RED} transparent depthTest={false} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}
