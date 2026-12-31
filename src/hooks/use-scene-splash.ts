import { useEffect } from "react";
import type { CityManifest } from "@/lib/env/city-loader";
import { useSplash } from "@/lib/splash";

/** Keeps the start lights in step with a circuit's scene; a baked city puts them out itself, once it is drawn. */
export function useSceneSplash({
  circuitId,
  hasTrack,
  cityManifest,
  error,
}: {
  circuitId: string | null;
  hasTrack: boolean;
  /** Undefined until it is known whether there is one. */
  cityManifest: CityManifest | null | undefined;
  error: string | null;
}) {
  const { begin, reach, finish } = useSplash.getState();
  useEffect(() => begin(), [begin, circuitId]);
  useEffect(() => {
    if (hasTrack) reach("data");
    if (hasTrack && cityManifest) reach("view");
    if (error || (hasTrack && cityManifest === null)) finish();
  }, [reach, finish, hasTrack, cityManifest, error]);
}
