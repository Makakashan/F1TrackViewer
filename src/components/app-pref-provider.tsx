"use client";

import { useEffect, type ReactNode } from "react";
import { create } from "zustand";
import {
  DICTS,
  resolveInitialLang,
  type Dict,
  type Lang,
  type Theme,
} from "@/lib/i18n";

interface AppPrefs {
  lang: Lang;
  setLang: (l: Lang) => void;
  theme: Theme;
  setTheme: (t: Theme) => void;
  /** Resolved theme — what's actually applied (system → light/dark). */
  resolvedTheme: "light" | "dark";
  /** Convenience access to the active dictionary. */
  t: Dict;
}

const STORAGE_LANG = "f1tv:lang";
const STORAGE_THEME = "f1tv:theme";

function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore
  }
}

function applyTheme(theme: Theme): "light" | "dark" {
  const root = document.documentElement;
  let resolved: "light" | "dark";
  if (theme === "system") {
    resolved = window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  } else {
    resolved = theme;
  }
  root.classList.toggle("dark", resolved === "dark");
  root.classList.toggle("light", resolved === "light");
  root.style.colorScheme = resolved;
  return resolved;
}

/**
 * A store and not a context: whatever part of the page is still hydrating reads these first values,
 * the server's own, however early the visitor's are known. A context hands it the new ones, and the
 * page no longer matches its HTML.
 */
const usePrefs = create<Pick<AppPrefs, "lang" | "theme" | "resolvedTheme">>(() => ({
  lang: "en",
  theme: "system",
  resolvedTheme: "dark",
}));

const setLang = (lang: Lang) => {
  usePrefs.setState({ lang });
  store(STORAGE_LANG, lang);
};

const setTheme = (theme: Theme) => {
  usePrefs.setState({ theme, resolvedTheme: applyTheme(theme) });
  store(STORAGE_THEME, theme);
};

/** Reads what the visitor chose, or their system, and follows the system while it is left to it. */
export function AppPrefProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    const theme = (localStorage.getItem(STORAGE_THEME) as Theme | null) ?? "system";
    usePrefs.setState({ lang: resolveInitialLang(), theme, resolvedTheme: applyTheme(theme) });

    const system = window.matchMedia("(prefers-color-scheme: dark)");
    const follow = () => {
      if (usePrefs.getState().theme === "system") usePrefs.setState({ resolvedTheme: applyTheme("system") });
    };
    system.addEventListener("change", follow);
    return () => system.removeEventListener("change", follow);
  }, []);

  return children;
}

export function useAppPref(): AppPrefs {
  const prefs = usePrefs();
  return { ...prefs, setLang, setTheme, t: DICTS[prefs.lang] };
}
