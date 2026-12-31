"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { Daylight } from "@/lib/env/city-loader";
import { useSceneTone } from "@/hooks/use-scene-tone";

/** Half the side of the shadow box: a helicopter frame at the least, the pit straight and its quarter at the most. */
const SHADOW_EXTENT_M = { least: 110, most: 900 };
/** The box over the camera's distance: about a texel of shadow to a pixel of screen, near and far. */
const EXTENT_PER_DISTANCE = 1.2;
/** It grows in steps this large, so a slow zoom does not crawl along every shadow's edge. */
const EXTENT_STEP = 1.25;
/** The sun stands this many extents off, clear of anything tall in the box. */
const SUN_EXTENTS = 3;
const SHADOW_MAP_SIZE = 2048;
/** Share of the box, from its middle, where shadows are whole; past it they fade instead of ending on a line. */
const WHOLE_SHARE = 0.75;

/** A shadow at its whole depth is black next to this much sun; the sky fills the rest. */
const SHADE = 0.75;

/** The last line for a sun's map; a lamp's ends the same, one tab nearer the margin, and has no box. */
const SHADOW_ANSWER = "\t\t\treturn mix( 1.0, shadow, shadowIntensity );";
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replaceAll(
  SHADOW_ANSWER,
  `\t\t\tvec2 fromMiddle = abs( shadowCoord.xy * 2.0 - 1.0 );
			float whole = 1.0 - smoothstep( ${WHOLE_SHARE}, 1.0, max( fromMiddle.x, fromMiddle.y ) );
			return mix( 1.0, shadow, shadowIntensity * whole );`,
);

/** Where the sun stands: the compass and the horizon. */
const AZIMUTH_RAD = THREE.MathUtils.degToRad(225);
const ELEVATION_RAD = THREE.MathUtils.degToRad(42);
const SUN_INTENSITY = 3.2;
const SKY_INTENSITY = 1.3;
const SHADOW_SOFTNESS = 2;
/** For the least box; a larger one has larger texels, and needs more. */
const SHADOW_NORMAL_BIAS = 0.1;

type Targeted = { target: THREE.Vector3 };

interface SunlightProps {
  /** The sun crosses the south of the sky north of the equator, and the north of it south of that. */
  latitude: number;
  /** The place's own light. */
  daylight?: Daylight;
  /** Shadows are drawn; the light settings go without. */
  casts: boolean;
}

/**
 * Daylight: sky fill and one sun whose shadow box rides along with what the camera
 * is looking at and grows as it backs off, so one map is as sharp as the frame needs.
 */
export default function Sunlight({ latitude, daylight, casts }: SunlightProps) {
  const light = useRef<THREE.DirectionalLight>(null);
  const controls = useThree((state) => state.controls) as Targeted | null;
  const invalidate = useThree((state) => state.invalidate);

  const direction = useMemo(
    () => new THREE.Vector3().setFromSphericalCoords(1, Math.PI / 2 - ELEVATION_RAD, Math.PI - AZIMUTH_RAD).multiply({ x: 1, y: 1, z: latitude < 0 ? -1 : 1 }),
    [latitude],
  );

  useSceneTone(daylight?.exposure ?? 1, !!daylight);

  useEffect(() => {
    invalidate();
  }, [direction, invalidate]);

  /** The shadow map's own axes on the ground: the target moves along them a whole texel at a time. */
  const axes = useMemo(() => {
    const basis = new THREE.Matrix4().lookAt(direction, new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
    const [right, up] = [new THREE.Vector3(), new THREE.Vector3()];
    basis.extractBasis(right, up, new THREE.Vector3());
    return [right, up];
  }, [direction]);

  useFrame(({ camera }) => {
    const sun = light.current;
    if (!sun || !controls) return;
    const wanted = camera.position.distanceTo(controls.target) * EXTENT_PER_DISTANCE;
    const steps = Math.ceil(Math.log(Math.max(1, wanted / SHADOW_EXTENT_M.least)) / Math.log(EXTENT_STEP));
    const extent = Math.min(SHADOW_EXTENT_M.most, SHADOW_EXTENT_M.least * EXTENT_STEP ** steps);
    const box = sun.shadow.camera;
    if (box.right !== extent) {
      [box.left, box.right, box.top, box.bottom] = [-extent, extent, extent, -extent];
      [box.near, box.far] = [1, extent * SUN_EXTENTS * 2];
      box.updateProjectionMatrix();
      sun.shadow.normalBias = (SHADOW_NORMAL_BIAS * extent) / SHADOW_EXTENT_M.least;
    }
    const texel = (extent * 2) / SHADOW_MAP_SIZE;
    sun.target.position.copy(controls.target);
    for (const axis of axes) {
      const along = controls.target.dot(axis);
      sun.target.position.addScaledVector(axis, Math.round(along / texel) * texel - along);
    }
    sun.target.updateMatrixWorld();
    sun.position.copy(sun.target.position).addScaledVector(direction, extent * SUN_EXTENTS);
  });

  return (
    <>
      <hemisphereLight args={[daylight?.sky ?? "#d6e6ff", daylight?.bounce ?? "#5d564c", SKY_INTENSITY * (daylight?.fill ?? 1)]} />
      <directionalLight
        ref={light}
        castShadow={casts}
        color={daylight?.sun ?? "#fff3e0"}
        intensity={SUN_INTENSITY}
        shadow-mapSize={[SHADOW_MAP_SIZE, SHADOW_MAP_SIZE]}
        shadow-radius={SHADOW_SOFTNESS}
        shadow-intensity={SHADE}
        shadow-bias={-0.0002}
        shadow-normalBias={SHADOW_NORMAL_BIAS}
      />
    </>
  );
}
