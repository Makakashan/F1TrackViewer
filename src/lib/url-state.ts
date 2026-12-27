import { create } from "zustand";
import type { CameraPreset } from "@/components/track/track-viewer";
import type { TrackViewMode } from "@/lib/track/track-markers";
import { readPref, writePref } from "@/lib/local-pref";
import { DEFAULT_HALF_WIDTH_M } from "@/lib/track/track-geometry";

export type QualityMode = "auto" | "performance" | "quality";

/** The hour of a night race: as it is run, or by day. */
export type Light = "day" | "night";

const TRACK_PREFS_KEY = "f1tv:trackPrefs";

interface TrackPrefs {
  trackWidth: number;
  elevationEnabled: boolean;
  viewMode: TrackViewMode;
  environmentEnabled: boolean;
  environmentTerrain: boolean;
  realWidthEnabled: boolean;
  qualityMode: QualityMode;
}

function readTrackPrefs(): Partial<TrackPrefs> {
  const prefs = readPref<Partial<TrackPrefs>>(TRACK_PREFS_KEY, {});
  // "realistic" used to be a layer toggle.
  if (prefs.viewMode === "realistic") prefs.viewMode = "normal";
  return prefs;
}

function writeTrackPref<K extends keyof TrackPrefs>(key: K, value: TrackPrefs[K]) {
  const prefs = readTrackPrefs();
  writePref(TRACK_PREFS_KEY, { ...prefs, [key]: value });
}

function isCameraPreset(value: string | null): value is CameraPreset {
  return value === "top" || value === "iso" || value === "side";
}

function isQualityMode(value: string | null): value is QualityMode {
  return value === "auto" || value === "performance" || value === "quality";
}

function parseWidthParam(value: string | null): number | null {
  if (!value) return null;
  const width = Number(value);
  if (!Number.isFinite(width)) return null;
  return Math.max(3, Math.min(15, Math.round(width)));
}

function readUrlParams() {
  if (typeof window === "undefined") return null;
  const p = new URLSearchParams(window.location.search);
  return {
    track: p.get("track"),
    width: parseWidthParam(p.get("width")),
    elevation: p.get("elevation"),
    camera: p.get("camera"),
    sectors: p.get("sectors"),
    race: p.get("race"),
    environment: p.get("environment"),
    terrain: p.get("terrain"),
    realwidth: p.get("realwidth"),
    quality: p.get("quality"),
    light: p.get("light"),
    edit: p.get("edit"),
  };
}

interface UrlState {
  track: string | null;
  trackWidth: number;
  elevationEnabled: boolean;
  cameraPreset: CameraPreset | null;
  viewMode: TrackViewMode;
  /** Race mode replaces the viewer shell entirely; `?race=1` is its switch. */
  raceMode: boolean;
  environmentEnabled: boolean;
  environmentTerrain: boolean;
  realWidthEnabled: boolean;
  qualityMode: QualityMode;
  /** Null is as the race is run. */
  light: Light | null;
  /** The track editor, a local tool: `?edit=1`, honoured only under `next dev`. */
  editMode: boolean;
  hydrated: boolean;

  setTrack: (id: string) => void;
  setTrackWidth: (w: number) => void;
  setElevationEnabled: (v: boolean) => void;
  setCameraPreset: (p: CameraPreset | null) => void;
  setViewMode: (m: TrackViewMode) => void;
  setRaceMode: (v: boolean) => void;
  setEnvironmentEnabled: (v: boolean) => void;
  setEnvironmentTerrain: (v: boolean) => void;
  setRealWidthEnabled: (v: boolean) => void;
  setQualityMode: (m: QualityMode) => void;
  setLight: (light: Light) => void;
  hydrate: (circuits: { id: string }[]) => void;
  /** Write the current state to the URL (replaceState). */
  syncUrl: (opts: {
    environmentBundleAvailable: boolean;
    widthProfileAvailable: boolean;
  }) => void;
}

export const useUrlState = create<UrlState>((set, get) => ({
  track: null,
  trackWidth: DEFAULT_HALF_WIDTH_M,
  elevationEnabled: true,
  cameraPreset: null,
  viewMode: "sectors",
  raceMode: false,
  environmentEnabled: false,
  environmentTerrain: true,
  realWidthEnabled: false,
  qualityMode: "auto",
  light: null,
  editMode: false,
  hydrated: false,

  setTrack: (id) => set({ track: id }),
  setTrackWidth: (w) => {
    writeTrackPref("trackWidth", w);
    set({ trackWidth: w });
  },
  setElevationEnabled: (v) => {
    writeTrackPref("elevationEnabled", v);
    set({ elevationEnabled: v });
  },
  setCameraPreset: (p) => set({ cameraPreset: p }),
  setViewMode: (m) => {
    writeTrackPref("viewMode", m);
    set({ viewMode: m });
  },
  // Deliberately not persisted: race mode is a place you go, not a display preference.
  setRaceMode: (v) => set({ raceMode: v }),
  setEnvironmentEnabled: (v) => {
    writeTrackPref("environmentEnabled", v);
    set({ environmentEnabled: v });
  },
  setEnvironmentTerrain: (v) => {
    writeTrackPref("environmentTerrain", v);
    set({ environmentTerrain: v });
  },
  setRealWidthEnabled: (v) => {
    writeTrackPref("realWidthEnabled", v);
    set({ realWidthEnabled: v });
  },
  setQualityMode: (m) => {
    writeTrackPref("qualityMode", m);
    set({ qualityMode: m });
  },
  // Not persisted: one circuit seen by day is no wish to see them all so.
  setLight: (light) => set({ light }),

  hydrate: (circuits) => {
    const s = get();
    if (s.hydrated) return;

    // Stored preferences become the new baseline defaults.
    const patch: Partial<UrlState> = { hydrated: true, ...readTrackPrefs() };

    const url = readUrlParams();
    if (!url) {
      set(patch);
      return;
    }

    // Track
    if (url.track && circuits.some((c) => c.id === url.track)) {
      patch.track = url.track;
    }

    // Width
    if (url.width != null) {
      patch.trackWidth = url.width;
    }

    // Elevation
    if (url.elevation === "0" || url.elevation === "1") {
      patch.elevationEnabled = url.elevation === "1";
    }

    // Camera
    if (isCameraPreset(url.camera)) {
      patch.cameraPreset = url.camera;
    }

    if (url.race === "1") {
      patch.raceMode = true;
    }

    // View mode — sectors default unless realwidth=1 or sectors=0.
    if (url.realwidth === "1" || url.sectors === "0") {
      patch.viewMode = "normal";
    } else if (url.sectors === "1") {
      patch.viewMode = "sectors";
    }

    // Environment
    if (url.environment === "0" || url.environment === "1") {
      patch.environmentEnabled = url.environment === "1";
    }

    // Terrain — defaults to true unless explicitly "0"
    if (url.terrain === "0" || url.terrain === "1") {
      patch.environmentTerrain = url.terrain === "1";
    }

    // Real width
    if (url.realwidth === "0" || url.realwidth === "1") {
      patch.realWidthEnabled = url.realwidth === "1";
    }

    // Quality
    if (isQualityMode(url.quality)) {
      patch.qualityMode = url.quality;
    }

    if (url.light === "day" || url.light === "night") {
      patch.light = url.light;
    }

    if (url.edit === "1") {
      patch.editMode = true;
    }

    set(patch);
  },

  syncUrl: ({ environmentBundleAvailable, widthProfileAvailable }) => {
    const s = get();
    if (!s.hydrated || typeof window === "undefined") return;

    const params = new URLSearchParams(window.location.search);

    if (s.track) params.set("track", s.track);
    params.set("width", String(s.trackWidth));
    params.set("elevation", s.elevationEnabled ? "1" : "0");

    if (s.cameraPreset) {
      params.set("camera", s.cameraPreset);
    } else {
      params.delete("camera");
    }

    params.set("sectors", s.viewMode === "sectors" ? "1" : "0");
    if (s.raceMode) {
      params.set("race", "1");
    } else {
      params.delete("race");
    }

    if (environmentBundleAvailable) {
      params.set("environment", s.environmentEnabled ? "1" : "0");
      if (s.environmentEnabled) {
        params.set("terrain", s.environmentTerrain ? "1" : "0");
      } else {
        params.delete("terrain");
      }
    } else {
      params.delete("environment");
      params.delete("terrain");
    }

    if (widthProfileAvailable) {
      params.set("realwidth", s.realWidthEnabled ? "1" : "0");
    } else {
      params.delete("realwidth");
    }

    if (s.editMode) {
      params.set("edit", "1");
    } else {
      params.delete("edit");
    }

    if (s.qualityMode !== "auto") {
      params.set("quality", s.qualityMode);
    } else {
      params.delete("quality");
    }

    if (s.light) {
      params.set("light", s.light);
    } else {
      params.delete("light");
    }

    const nextSearch = `?${params.toString()}`;
    if (nextSearch === window.location.search) return;

    window.history.replaceState(null, "", nextSearch);
    window.dispatchEvent(new PopStateEvent("popstate"));
  },
}));
