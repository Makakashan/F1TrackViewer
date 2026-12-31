import { create } from "zustand";

/** How far loading has got, as start lights: each stage lights one, and they go out when there is something to see. */
export const SPLASH_STAGES = { page: 1, app: 2, data: 3, view: 4 } as const;

interface SplashState {
  lit: number;
  isDone: boolean;
  /** Another scene is on its way: the lights come back for it. */
  begin: () => void;
  reach: (stage: keyof typeof SPLASH_STAGES) => void;
  finish: () => void;
}

export const useSplash = create<SplashState>((set) => ({
  lit: SPLASH_STAGES.page,
  isDone: false,
  begin: () => set((state) => (state.isDone ? { isDone: false, lit: SPLASH_STAGES.app } : state)),
  reach: (stage) => set((state) => ({ lit: Math.max(state.lit, SPLASH_STAGES[stage]) })),
  finish: () => set({ isDone: true }),
}));
