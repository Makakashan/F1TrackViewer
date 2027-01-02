"use client";

import { useEffect, useState } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";

import { useSteadyFrames } from "@/hooks/use-steady-frames";
import { standPastRim, type GroundAt } from "@/lib/env/past-rim";
import { buildTownCars } from "@/lib/env/town-cars";
import type { TrafficLane } from "@/lib/env/town-traffic";

/** After a hidden tab or a long load the traffic goes on from where it was. */
const LONGEST_S = 0.25;
/** Where detail is low the cars are so many times further apart, and move only while something else has the scene drawn. */
const LIGHT_SPREAD = 2.5;

/** The cars on the streets round a circuit, from a file of lanes. */
export default function TownTraffic({ url, groundAt, isLight }: { url: string; groundAt: GroundAt; isLight: boolean }) {
  const invalidate = useThree((state) => state.invalidate);
  const [cars, setCars] = useState<ReturnType<typeof buildTownCars> | null>(null);

  useEffect(() => {
    let built: ReturnType<typeof buildTownCars> | null = null;
    let cancelled = false;
    fetch(url)
      .then((response) => (response.ok ? (response.json() as Promise<TrafficLane[]>) : Promise.reject(new Error(String(response.status)))))
      .then((lanes) => {
        if (cancelled) return;
        built = buildTownCars(lanes.map((lane) => ({ ...lane, everyM: lane.everyM * (isLight ? LIGHT_SPREAD : 1), at: standPastRim(lane.at, 3, groundAt) })));
        setCars(built);
        invalidate();
      })
      .catch((error) => console.warn(`town traffic: ${String(error)}`));
    return () => {
      cancelled = true;
      setCars(null);
      built?.group.traverse((node) => {
        if (!(node instanceof THREE.Mesh || node instanceof THREE.Points)) return;
        if (node instanceof THREE.InstancedMesh) node.dispose();
        if (node instanceof THREE.Points) (node.material as THREE.PointsMaterial).map?.dispose();
        node.geometry.dispose();
        (node.material as THREE.Material).dispose();
      });
    };
  }, [url, groundAt, isLight, invalidate]);

  useSteadyFrames(isLight || !cars);
  useFrame((_, deltaS) => cars?.drive(Math.min(deltaS, LONGEST_S)));

  return cars && <primitive object={cars.group} />;
}
