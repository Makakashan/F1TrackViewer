"use client";

import { useEffect, useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { useDisposed } from "@/hooks/use-disposed";
import { useSceneTone } from "@/hooks/use-scene-tone";
import { floodlight, lampGlow, lampLight } from "@/lib/env/floodlight";
import { TOWN_AT_NIGHT, townLamps } from "@/lib/env/town-lamps";
import { computeBounds, lonLatToXZ, stripClosingDuplicate } from "@/lib/geo-utils";

/** By eye beside television pictures of Lusail and Sakhir: white lamps, a sky with some of the town in it. */
const LAMP = "#F3F7FF";
const LAMP_INTENSITY = 1.5;
const SKY_FILL = { sky: "#97A4BE", bounce: "#7A7468", intensity: 0.95 };
const EXPOSURE = 1.05;
/** Across the lap from each other, so a wall turned from one is lit by the other. */
const LIGHTS = [
  { bearingDeg: 35, elevationDeg: 52 },
  { bearingDeg: 215, elevationDeg: 52 },
];
/** Each of the two is a third of a phone's frame, so there one has the work of both and the sky makes up for the side it leaves dark. */
const LONE_LAMP = { intensity: 2.1, fill: 1.35 };
/** A lamp head and the halo round it, in metres. */
const GLOW_M = 20;

interface NightLightsProps {
  coords: [number, number][];
  elevations: number[];
  /** Lamp heads, x y z each. */
  lamps: number[][];
  /** One floodlight for two. */
  lowDetail: boolean;
}

/** A race after dark: the lap under its lamps, the lamps themselves and lights in the windows. */
export default function NightLights({ coords, elevations, lamps, lowDetail }: NightLightsProps) {
  const invalidate = useThree((state) => state.invalidate);
  useSceneTone(EXPOSURE, true);

  const lights = useMemo(() => {
    const { centerLon, centerLat } = computeBounds(coords);
    const lap = stripClosingDuplicate(coords).map(([lon, lat]) => lonLatToXZ(lon, lat, centerLon, centerLat));
    const lightAt = lampLight(lap, lamps.map(([x, , z]) => ({ x, z })));
    const groundY = elevations.reduce((sum, y) => sum + y, 0) / elevations.length;
    return LIGHTS.slice(0, lowDetail ? 1 : 2).map(({ bearingDeg, elevationDeg }) => {
      const { position, target, angle, distance, pools } = floodlight(lap, lightAt, groundY, bearingDeg, elevationDeg);
      const light = new THREE.SpotLight(LAMP, lowDetail ? LONE_LAMP.intensity : LAMP_INTENSITY, distance, angle, 0.1, 0);
      light.position.copy(position);
      light.target.position.copy(target);
      light.map = pools;
      return light;
    });
  }, [coords, elevations, lamps, lowDetail]);

  useEffect(() => {
    invalidate();
    return () => {
      for (const light of lights) {
        light.map?.dispose();
        light.dispose();
      }
    };
  }, [lights, invalidate]);

  // With the lights themselves, or a frame comes between of a night with no town.
  useLayoutEffect(() => {
    townLamps.value = TOWN_AT_NIGHT;
    return () => {
      townLamps.value = 0;
    };
  }, []);

  const heads = useMemo(() => new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(lamps.flat(), 3)), [lamps]);
  const glow = useMemo(() => lampGlow(), []);
  useDisposed(heads);
  useDisposed(glow);

  return (
    <>
      <hemisphereLight args={[SKY_FILL.sky, SKY_FILL.bounce, lowDetail ? LONE_LAMP.fill : SKY_FILL.intensity]} />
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
