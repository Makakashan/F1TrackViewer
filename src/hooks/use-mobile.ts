import { useCallback, useSyncExternalStore } from "react";

function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}

/** A screen as narrow as a phone held upright: what the layout goes by. */
export const useIsMobile = () => useMediaQuery("(max-width: 767px)");

/** A phone or a tablet whichever way it is held: what the scene's weight goes by. */
export const useIsTouch = () => useMediaQuery("(pointer: coarse)");

/** A phone held sideways: too little height for anything to stand over the controls. */
export const useIsShort = () => useMediaQuery("(max-height: 519px)");
