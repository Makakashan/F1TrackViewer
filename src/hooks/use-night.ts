import { isNightRace } from "@/data/night-races";
import type { CityManifest } from "@/lib/env/city-loader";
import { useUrlState } from "@/lib/url-state";

export interface Night {
  /** Null where the race is run by day, or the scene has no lamps to light. */
  isNight: boolean | null;
  setNight: (isNight: boolean) => void;
}

/** Night where the race is a night one, until the link or the switch says day. */
export function useNight(circuitId: string | null, city: CityManifest | null | undefined): Night {
  const light = useUrlState((state) => state.light);
  const setLight = useUrlState((state) => state.setLight);
  return {
    isNight: isNightRace(circuitId) && city?.ground ? light !== "day" : null,
    setNight: (isNight) => setLight(isNight ? "night" : "day"),
  };
}
