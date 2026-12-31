"use client";

import { useEffect, useState } from "react";
import { BrandMark } from "@/components/brand";
import { useAppPref } from "@/components/app-pref-provider";
import { LightsPanel } from "@/components/race/start-lights";
import { START_LIGHT_COLUMNS } from "@/lib/race/start-lights";
import { useSplash } from "@/lib/splash";
import { cn } from "@/lib/utils";

/** All five are seen lit for this long before they go out, and the scene comes through over the rest. */
const HOLD_MS = 260;
const FADE_MS = 550;
/** Past this a visitor is let in to whatever there is. */
const PATIENCE_MS = 25_000;

/**
 * Five start lights over the page while it loads, one for each stage, out when the scene is there.
 * It is in the page's own HTML, so the first is on before any script has come.
 */
export default function Splash() {
  const { t } = useAppPref();
  const lit = useSplash((s) => s.lit);
  const isDone = useSplash((s) => s.isDone);
  const [phase, setPhase] = useState<"up" | "out" | "gone">("up");
  const [wasDone, setWasDone] = useState(false);
  if (wasDone !== isDone) {
    setWasDone(isDone);
    if (!isDone) setPhase("up");
  }

  useEffect(() => useSplash.getState().reach("app"), []);
  useEffect(() => {
    if (isDone) {
      const out = window.setTimeout(() => setPhase("out"), HOLD_MS);
      const gone = window.setTimeout(() => setPhase("gone"), HOLD_MS + FADE_MS);
      return () => {
        window.clearTimeout(out);
        window.clearTimeout(gone);
      };
    }
    const patience = window.setTimeout(() => useSplash.getState().finish(), PATIENCE_MS);
    return () => window.clearTimeout(patience);
  }, [isDone]);

  if (phase === "gone") return null;
  return (
    <div
      role="status"
      aria-label={t.loading}
      className={cn(
        "dark fixed inset-0 z-[60] flex flex-col items-center justify-center gap-9 bg-[#0a0a0a] text-white transition-opacity ease-out",
        phase === "out" && "pointer-events-none opacity-0",
      )}
      style={{ transitionDuration: `${FADE_MS}ms` }}
    >
      <LightsPanel lit={phase === "out" ? 0 : isDone ? START_LIGHT_COLUMNS : lit} isWaiting={!isDone} />
      <span className="flex items-center gap-2.5 text-xl font-semibold tracking-[-0.03em]">
        <BrandMark tile={false} className="size-8" /> Boxlane
      </span>
    </div>
  );
}
