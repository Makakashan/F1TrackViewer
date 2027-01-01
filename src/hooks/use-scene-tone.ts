import { useLayoutEffect } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { DEFAULT_EXPOSURE } from "@/lib/scene-config";

/** How bright the scene is drawn. The film curve greys a pale wall, so a place with a light of its own goes without it. */
export function useSceneTone(exposure: number, isNeutral: boolean) {
  const get = useThree((state) => state.get);
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    const { gl } = get();
    gl.toneMappingExposure = exposure;
    if (isNeutral) gl.toneMapping = THREE.NeutralToneMapping;
    invalidate();
    return () => {
      gl.toneMappingExposure = DEFAULT_EXPOSURE;
      gl.toneMapping = THREE.ACESFilmicToneMapping;
    };
  }, [get, exposure, isNeutral, invalidate]);
}
