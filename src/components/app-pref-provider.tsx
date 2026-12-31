"use client";

import {
  createContext,
  startTransition,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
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

const AppPrefCtx = createContext<AppPrefs | null>(null);

const STORAGE_LANG = "f1tv:lang";
const STORAGE_THEME = "f1tv:theme";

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

export function AppPrefProvider({ children }: { children: ReactNode }) {
  // Lazy init — only runs on client.
  const [lang, setLangState] = useState<Lang>("en");
  const [theme, setThemeState] = useState<Theme>("system");
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">("dark");

  // Hydrate from localStorage / navigator on mount.
  useEffect(() => {
    const storedT = (localStorage.getItem(STORAGE_THEME) as Theme | null) ?? "system";
    const resolved = applyTheme(storedT);
    // In a transition, so that what is still hydrating finishes in the server's words first.
    startTransition(() => {
      setLangState(resolveInitialLang());
      setThemeState(storedT);
      setResolvedTheme(resolved);
    });
  }, []);

  // React to system theme changes when in "system" mode.
  useEffect(() => {
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => setResolvedTheme(applyTheme("system"));
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [theme]);

  const setLang = (l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(STORAGE_LANG, l);
    } catch {
      // ignore
    }
  };

  const setTheme = (t: Theme) => {
    setThemeState(t);
    setResolvedTheme(applyTheme(t));
    try {
      localStorage.setItem(STORAGE_THEME, t);
    } catch {
      // ignore
    }
  };

  const value = useMemo<AppPrefs>(
    () => ({
      lang,
      setLang,
      theme,
      setTheme,
      resolvedTheme,
      t: DICTS[lang],
    }),
    [lang, theme, resolvedTheme],
  );

  return <AppPrefCtx.Provider value={value}>{children}</AppPrefCtx.Provider>;
}

export function useAppPref() {
  const ctx = useContext(AppPrefCtx);
  if (!ctx)
    throw new Error("useAppPref must be used inside <AppPrefProvider>");
  return ctx;
}
