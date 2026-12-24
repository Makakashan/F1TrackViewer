import { useEffect, useState } from "react";
import type { TrackMarkers } from "@/lib/track/track-markers";
import { fetchTrackMarkers } from "@/lib/track/track-markers";
import type { EnvironmentBundle } from "@/lib/env/environment-types";
import { fetchEnvironmentBundle, hasEnvironment } from "@/lib/env/environment-loader";
import type { CityManifest } from "@/lib/env/city-loader";
import { fetchCityManifest } from "@/lib/env/city-loader";
import type { TrackWidthProfile } from "@/lib/track/track-width";
import { fetchTrackWidthProfile } from "@/lib/track/track-width";

/** Everything a rendered circuit needs beyond its centerline. */
export interface CircuitScene {
  markers: TrackMarkers | null;
  widthProfile: TrackWidthProfile | null | undefined;
  environmentBundle: EnvironmentBundle | null | undefined;
  environmentAvailable: boolean | undefined;
  /** Present when the circuit has a baked city; it replaces the diorama. */
  cityManifest: CityManifest | null | undefined;
}

/**
 * What `load` brings for a circuit, undefined until it lands. It is kept with the circuit it came
 * for, so nothing has to be cleared, and an answer cannot be cleared by accident.
 */
function useLoaded<T>(circuitId: string | null, load: (circuitId: string) => Promise<T>): T | undefined {
  const [loaded, setLoaded] = useState<{ circuitId: string; value: T } | null>(null);
  useEffect(() => {
    if (!circuitId) return;
    let cancelled = false;
    load(circuitId).then((value) => {
      if (!cancelled) setLoaded({ circuitId, value });
    });
    return () => {
      cancelled = true;
    };
  }, [circuitId, load]);
  return loaded && loaded.circuitId === circuitId ? loaded.value : undefined;
}

export function useCircuitScene(
  circuitId: string | null,
  environmentEnabled: boolean,
): CircuitScene {
  const cityManifest = useLoaded(circuitId, fetchCityManifest);
  // A baked city makes the diorama's 2 MB of JSON dead weight, so nothing of it is asked for before
  // it is known that there is none.
  const dioramaId = cityManifest === null ? circuitId : null;
  const hasDiorama = useLoaded(dioramaId, hasEnvironment);
  return {
    markers: useLoaded(circuitId, fetchTrackMarkers) ?? null,
    widthProfile: useLoaded(circuitId, fetchTrackWidthProfile),
    environmentBundle: useLoaded(environmentEnabled ? dioramaId : null, fetchEnvironmentBundle),
    environmentAvailable: cityManifest ? false : hasDiorama,
    cityManifest,
  };
}
