"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";

import type { BoatKind, BoatRoute, HelicopterRoute, Traffic } from "@/data/traffic";
import {
  BOAT_LENGTH_M, ROTOR, boatGeometry, gullGeometry, gullMaterial, helicopterGeometry, rotorGeometry, trailGeometry, trailMaterial,
} from "@/lib/env/traffic-models";
import { passSeaTime, seaClock } from "@/lib/env/water";

/** Smooth enough for waves and boats, at half the work of a screen's own rate. */
const FRAME_MS = 1000 / 30;
const ROTOR_TURN = 38;

interface Afloat {
  kind: BoatKind;
  scale: number;
  /** Where it is on its way, or where it lies. */
  route?: { line: THREE.CatmullRomCurve3; lapM: number; startM: number; speedMs: number };
  at: THREE.Vector3;
  heading: number;
  /** Its own beat, so no two boats roll together. */
  beat: number;
}

const line = (points: THREE.Vector3[]) => {
  const curve = new THREE.CatmullRomCurve3(points, true, "centripetal");
  curve.arcLengthDivisions = 400;
  return curve;
};
const headingOf = (along: THREE.Vector3) => Math.atan2(along.x, along.z);

function fleetOf({ boats, anchored }: Traffic): Afloat[] {
  const underWay = boats.flatMap(({ kind, lengthM, speedMs, count, points }: BoatRoute, r) => {
    const way = line(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const lapM = way.getLength();
    return Array.from({ length: count }, (_, n): Afloat => ({
      kind, scale: lengthM / BOAT_LENGTH_M[kind], at: new THREE.Vector3(), heading: 0, beat: r * 1.7 + n * 2.3,
      route: { line: way, lapM, startM: (lapM * (n + (r * 0.37) % 1)) / count, speedMs },
    }));
  });
  const lying = anchored.map(([x, z, lengthM, degrees], n): Afloat => ({
    kind: "yacht", scale: lengthM / BOAT_LENGTH_M.yacht, at: new THREE.Vector3(x, 0, z), heading: Math.PI - (degrees * Math.PI) / 180, beat: n * 2.1,
  }));
  return [...underWay, ...lying];
}

const inColors = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide });

/** Every mesh of the traffic, and what puts them where they are at a time. */
function buildTraffic(traffic: Traffic) {
  const group = new THREE.Group();
  const place = new THREE.Object3D();
  place.rotation.order = "YXZ";
  const along = new THREE.Vector3();
  const instanced = (geometry: THREE.BufferGeometry, material: THREE.Material, count: number) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.name = "traffic";
    // They cross the whole bay, and a sphere worked out where they started would cull them.
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };

  const fleet = fleetOf(traffic);
  const boatPaint = inColors();
  const kinds = (["sail", "motor", "yacht"] as const)
    .map((kind) => ({ kind, boats: fleet.filter((boat) => boat.kind === kind) }))
    .filter(({ boats }) => boats.length)
    .map(({ kind, boats }) => ({ boats, mesh: instanced(boatGeometry(kind), boatPaint, boats.length) }));
  const moving = fleet.filter((boat) => boat.route);
  // One boat stands for all that follow it round.
  const leaders = moving.filter(({ route }, i) => moving.findIndex((other) => other.route!.line === route!.line) === i);
  const trails = new THREE.Mesh(
    trailGeometry(leaders.map(({ kind, scale, route }) => ({
      ...route!,
      lengthM: scale * BOAT_LENGTH_M[kind],
      apartM: route!.lapM / moving.filter((other) => other.route!.line === route!.line).length,
      stir: kind === "sail" ? 0.4 : 1,
    }))),
    trailMaterial(),
  );
  trails.name = "traffic";
  trails.frustumCulled = false;
  // After the sea and the country's edge, which are see-through too.
  trails.renderOrder = 2;
  group.add(trails);

  const moveBoats = (time: number) => {
    for (const { boats, mesh } of kinds) {
      boats.forEach((boat, i) => {
        const { route, at, beat, scale, kind } = boat;
        if (route) {
          const u = ((route.startM + time * route.speedMs) / route.lapM) % 1;
          route.line.getPointAt(u, at);
          boat.heading = headingOf(route.line.getTangentAt(u, along));
        }
        // The longer the boat, the slower and the less it moves.
        const slow = Math.sqrt(14 / (scale * BOAT_LENGTH_M[kind]));
        const heel = kind === "sail" ? 0.16 : 0;
        const planing = kind === "motor" && route ? Math.min(0.07, route.speedMs * 0.005) : 0;
        place.position.set(at.x, 0.14 * slow * Math.sin(time * 1.3 * slow + beat), at.z);
        place.rotation.set(-planing + 0.03 * slow * Math.sin(time * 1.1 * slow + beat * 2), boat.heading, -heel + 0.035 * slow * Math.sin(time * 0.9 * slow + beat));
        place.scale.setScalar(scale);
        place.updateMatrix();
        mesh.setMatrixAt(i, place.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  };

  const metal = inColors();
  const blur = new THREE.MeshBasicMaterial({ color: "#3a4048", transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
  const [blades, disc] = [rotorGeometry(), new THREE.CircleGeometry(ROTOR.radiusM, 28).rotateX(-Math.PI / 2)];
  const bodies = new Map<HelicopterRoute["livery"], THREE.BufferGeometry>();
  const helicopter = (livery: HelicopterRoute["livery"], isTurning: boolean) => {
    if (!bodies.has(livery)) bodies.set(livery, helicopterGeometry(livery));
    const craft = new THREE.Group();
    craft.rotation.order = "YXZ";
    const rotor = new THREE.Mesh(blades, metal);
    rotor.position.set(0, ROTOR.aboveM + 0.3, 0.2);
    craft.add(new THREE.Mesh(bodies.get(livery)!, metal), rotor);
    if (isTurning) craft.add(new THREE.Mesh(disc, blur).translateY(ROTOR.aboveM + 0.36).translateZ(0.2));
    group.add(craft);
    return { craft, rotor };
  };
  for (const [x, z, height, degrees] of traffic.parked) {
    const { craft } = helicopter("shuttle", false);
    craft.position.set(x, height, z);
    craft.rotation.y = Math.PI - (degrees * Math.PI) / 180;
  }
  const flights = traffic.helicopters.map(({ livery, points, speedMs, waitS = 0 }) => {
    const way = line(points.map(([x, z, y]) => new THREE.Vector3(x, y, z)));
    return { ...helicopter(livery, true), way, waitS, airS: way.getLength() / speedMs };
  });
  const ahead = new THREE.Vector3();
  const flyHelicopters = (time: number) => {
    for (const { craft, rotor, way, waitS, airS } of flights) {
      const past = Math.max(0, (time % (waitS + airS)) - waitS) / airS;
      // One that lands slows down to it; one that films never stops.
      const u = waitS ? past * past * (3 - 2 * past) : past;
      way.getPointAt(u, craft.position);
      way.getTangentAt(u, along);
      way.getTangentAt((u + 0.02) % 1, ahead);
      const speed = waitS ? 4 * past * (1 - past) : 1;
      const turn = along.x * ahead.z - along.z * ahead.x;
      craft.rotation.set(0.1 * speed, headingOf(along), THREE.MathUtils.clamp(turn * 1.6, -0.35, 0.35) * speed);
      rotor.rotation.y = time * ROTOR_TURN;
    }
  };

  const birds = traffic.gulls.flatMap(([x, z, height, acrossM, count], flock) =>
    Array.from({ length: count }, (_, n) => {
      const own = (n * 0.618 + flock * 0.31) % 1;
      return { x, z, height: height + 14 * own, radius: acrossM * (0.45 + 0.75 * ((n * 0.37) % 1)), start: own * 2 * Math.PI, turn: (n % 3 ? 1 : -1) * (7 + 3 * own), own };
    }));
  const gull = gullGeometry();
  gull.setAttribute("beat", new THREE.InstancedBufferAttribute(Float32Array.from(birds, ({ own }) => own), 1));
  const flocks = instanced(gull, gullMaterial(), birds.length);
  const flyGulls = (time: number) => {
    birds.forEach(({ x, z, height, radius, start, turn, own }, i) => {
      // Round in the air, but round no fixed point: the ring itself wanders.
      const angle = start + (time * turn) / radius;
      place.position.set(
        x + radius * Math.cos(angle) + 18 * Math.sin(time * 0.05 + own * 20),
        height + 4 * Math.sin(time * 0.23 + own * 30),
        z + radius * Math.sin(angle) + 18 * Math.cos(time * 0.043 + own * 11),
      );
      place.rotation.set(0, -angle + (turn < 0 ? Math.PI : 0), turn < 0 ? 0.4 : -0.4);
      place.scale.setScalar(1);
      place.updateMatrix();
      flocks.setMatrixAt(i, place.matrix);
    });
    flocks.instanceMatrix.needsUpdate = true;
  };

  const move = (time: number) => {
    moveBoats(time);
    flyHelicopters(time);
    flyGulls(time);
  };
  move(seaClock.value);
  return { group, move };
}

/** Everything under way round the circuit, and the clock its sea moves by. */
export default function SeaTraffic({ traffic, isStill }: { traffic: Traffic; isStill: boolean }) {
  const invalidate = useThree((state) => state.invalidate);
  const { group, move } = useMemo(() => buildTraffic(traffic), [traffic]);

  useEffect(() => () => {
    group.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      if (node instanceof THREE.InstancedMesh) node.dispose();
      node.geometry.dispose();
      (node.material as THREE.Material).dispose();
    });
  }, [group]);

  // The canvas draws on demand, so somebody has to ask. A hidden tab gets no animation frames.
  useEffect(() => {
    if (isStill || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let [frame, last] = [0, 0];
    const ask = (now: number) => {
      frame = requestAnimationFrame(ask);
      if (now - last < FRAME_MS - 2) return;
      last = now;
      invalidate();
    };
    frame = requestAnimationFrame(ask);
    return () => cancelAnimationFrame(frame);
  }, [isStill, invalidate]);

  useFrame((_, deltaS) => {
    passSeaTime(deltaS);
    move(seaClock.value);
  });

  return <primitive object={group} />;
}
