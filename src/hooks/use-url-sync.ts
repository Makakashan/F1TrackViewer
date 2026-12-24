import { useEffect, useRef } from "react";
import type { CircuitLocation } from "@/lib/f1-circuits";
import { useUrlState } from "@/lib/url-state";

/** Keeps the address bar and the app telling the same story, in the viewer and in race mode alike. */
export function useUrlSync({
  circuits,
  selectedId,
  onSelect,
  environmentAvailable,
  widthProfileAvailable,
}: {
  circuits: CircuitLocation[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  environmentAvailable: boolean;
  widthProfileAvailable: boolean;
}) {
  // All of it: any part of the state may be one the link carries, and writing an unchanged link is free.
  const state = useUrlState();
  const { hydrate, hydrated, syncUrl, track } = state;

  const didHydrate = useRef(false);
  useEffect(() => {
    if (didHydrate.current) return;
    didHydrate.current = true;
    hydrate(circuits);
  }, [circuits, hydrate]);

  useEffect(() => {
    if (!hydrated || !selectedId) return;
    syncUrl({ environmentBundleAvailable: environmentAvailable, widthProfileAvailable });
  }, [state, hydrated, selectedId, syncUrl, environmentAvailable, widthProfileAvailable]);

  const didApplyTrack = useRef(false);
  useEffect(() => {
    if (didApplyTrack.current || !circuits.length || !hydrated) return;
    didApplyTrack.current = true;
    if (track && track !== selectedId && circuits.some((circuit) => circuit.id === track)) onSelect(track);
  }, [circuits, hydrated, onSelect, selectedId, track]);
}
