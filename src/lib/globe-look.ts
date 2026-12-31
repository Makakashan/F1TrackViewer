import { create } from "zustand";
import { readPref, writePref } from "@/lib/local-pref";

/** How the Earth is lit and coloured. */
export type GlobeLook = "night" | "day" | "graphite";
/** What was picked: a look, or the one that goes with the page's theme. */
export type GlobeLookChoice = GlobeLook | "theme";

export const GLOBE_LOOK_CHOICES: readonly GlobeLookChoice[] = ["theme", "night", "day", "graphite"];

const KEY = "f1tv:globe";

export function globeLookFor(choice: GlobeLookChoice, theme: "light" | "dark"): GlobeLook {
  if (choice !== "theme") return choice;
  return theme === "dark" ? "night" : "day";
}

interface GlobeLookState {
  choice: GlobeLookChoice;
  load: () => void;
  choose: (choice: GlobeLookChoice) => void;
}

export const useGlobeLook = create<GlobeLookState>((set) => ({
  choice: "theme",
  load: () => {
    const stored = readPref<GlobeLookChoice>(KEY, "theme");
    set({ choice: GLOBE_LOOK_CHOICES.includes(stored) ? stored : "theme" });
  },
  choose: (choice) => {
    writePref(KEY, choice);
    set({ choice });
  },
}));
