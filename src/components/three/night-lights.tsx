"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { useDisposed } from "@/hooks/use-disposed";
import { useSceneTone } from "@/hooks/use-scene-tone";
import { floodlight, lampGlow } from "@/lib/env/floodlight";
import { facadeLamps } from "@/lib/env/facade-paint";
import { computeBounds, lonLatToXZ, stripClosingDuplicate } from "@/lib/geo-utils";

/** By eye beside television pictures of Lusail and Sakhir: white lamps, a sky with some of the town in it. */
const LAMP = "#F3F7FF";
const LAMP_INTENSITY = 1.75;
const SKY_FILL = { sky: "#97A4BE", bounce: "#7A7468", intensity: 0.5 };
const EXPOSURE = 1.05;
/** Across the lap from each other, so a wall turned from one is lit by the other. */
const LIGHTS = [
  { bearingDeg: 35, elevationDeg: 52 },
  { bearingDeg: 215, elevationDeg: 52 },
];
/** A lamp head and the halo round it, in metres. */
const GLOW_M = 20;

interface NightLightsProps {
  coords: [number, number][];
  elevations: number[];
  /** Lamp heads, x y z each. */
  lamps: number[][];
}

/** A race after dark: the lap under its lamps, the lamps themselves and lights in the windows. */
export default function NightLights({ coords, elevations, lamps }: NightLightsProps) {
  const invalidate = useThree((state) => state.invalidate);
  useSceneTone(EXPOSURE, true);

  const lights = useMemo(() => {
    const { centerLon, centerLat } = computeBounds(coords);
    const lap = stripClosingDuplicate(coords).map(([lon, lat]) => lonLatToXZ(lon, lat, centerLon, centerLat));
    const masts = lamps.map(([x, , z]) => ({ x, z }));
    const groundY = elevations.reduce((sum, y) => sum + y, 0) / elevations.length;
    return LIGHTS.map(({ bearingDeg, elevationDeg }) => {
      const { position, target, angle, distance, pools } = floodlight(lap, masts, groundY, bearingDeg, elevationDeg);
      const light = new THREE.SpotLight(LAMP, LAMP_INTENSITY, distance, angle, 0.1, 0);
      light.position.copy(position);
      light.target.position.copy(target);
      light.map = pools;
      return light;
    });
  }, [coords, elevations, lamps]);

  useEffect(() => {
    invalidate();
    return () => {
      for (const light of lights) {
        light.map?.dispose();
        light.dispose();
      }
    };
  }, [lights, invalidate]);

  useEffect(() => {
    facadeLamps.value = 1;
    return () => {
      facadeLamps.value = 0;
    };
  }, []);

  const heads = useMemo(() => new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(lamps.flat(), 3)), [lamps]);
  const glow = useMemo(() => lampGlow(), []);
  useDisposed(heads);
  useDisposed(glow);

  return (
    <>
      <hemisphereLight args={[SKY_FILL.sky, SKY_FILL.bounce, SKY_FILL.intensity]} />
      {lights.map((light) => (
        <group key={light.uuid}>
          <primitive object={light} />
          <primitive object={light.target} />
        </group>
      ))}
      <points geometry={heads} renderOrder={1000}>
        <pointsMaterial map={glow} color={LAMP} size={GLOW_M} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
    </>
  );
}
