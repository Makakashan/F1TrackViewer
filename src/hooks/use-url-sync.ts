import { useEffect } from "react";
import { useUrlState } from "@/lib/url-state";

/** Keeps the address bar and the app telling the same story, in the viewer and in race mode alike. */
export function useUrlSync({
  selectedId,
  environmentAvailable,
  widthProfileAvailable,
}: {
  selectedId: string | null;
  environmentAvailable: boolean;
  widthProfileAvailable: boolean;
}) {
  // All of it: any part of the state may be one the link carries, and writing an unchanged link is free.
  const state = useUrlState();
  const { hydrate, hydrated, setTrack, syncUrl } = state;

  useEffect(() => hydrate(), [hydrate]);

  // Wherever it was chosen, the circuit on screen is the one the link opens.
  useEffect(() => {
    if (selectedId) setTrack(selectedId);
  }, [selectedId, setTrack]);

  useEffect(() => {
    if (!hydrated || !selectedId) return;
    syncUrl({ environmentBundleAvailable: environmentAvailable, widthProfileAvailable });
  }, [state, hydrated, selectedId, syncUrl, environmentAvailable, widthProfileAvailable]);
}
