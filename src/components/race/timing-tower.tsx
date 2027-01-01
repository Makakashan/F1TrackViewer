"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Timer } from "lucide-react";
import { cn } from "@/lib/utils";
import { BrandMark } from "@/components/brand";
import { TeamMark } from "@/components/race/team-mark";
import { useAppPref } from "@/components/app-pref-provider";
import type { DriverWithTeam } from "@/lib/race/f1-drivers";
import type { RaceStanding } from "@/lib/race/race-sim";
import type { TyreCompound } from "@/lib/race/tyres";
import type { TowerPart } from "@/lib/race/hud-layout";
import { formatGap } from "@/lib/race/format-time";
import { towerFit } from "@/lib/race/tower-fit";

export interface TimingTowerProps {
  /** The grid, in starting order. Row content comes from here. */
  order: DriverWithTeam[];
  /** Live running order. Absent before the race starts. */
  standings?: RaceStanding[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  /** Which car holds the fastest lap: a violet tab hangs off its row. */
  fastestLapIndex?: number | null;
  /** Leader's lap and the distance, shown in the header band. */
  lap?: number;
  totalLaps?: number;
  /** False until the cars actually move, where a gap column would be lying. */
  started?: boolean;
  /** The HUD editor is open: a click on a part hides or shows it instead of doing its job. */
  editing?: boolean;
  hiddenParts?: Partial<Record<TowerPart, boolean>>;
  onTogglePart?: (part: TowerPart) => void;
  /** Multiplies the fit to the screen. */
  userScale?: number;
  /** The point the tower scales about, which is the one its placement holds still. */
  origin?: string;
  className?: string;
}

/** How long a row shows its arrow after its car changes position. */
const MOVE_FLASH_MS = 3000;
/** How long a row takes to slide to its new place, and on what curve. */
const SLIDE_MS = 800;
const SLIDE_EASING = "cubic-bezier(0.45, 0, 0.2, 1)";
/** How often the gaps are read again: thousandths that change five times a second cannot be read. */
const GAP_REFRESH_MS = 1000;

/**
 * The 2025 broadcast's own measures, in pixels of a 1080-line picture. The tower is drawn at them
 * and scaled as a whole, so its proportions are the same on a phone and on a television.
 * Measured off https://x.com/mattamys/status/1894680893505273927.
 */
const ROW_H = 44;
const TAB_W = 21;
const TAB_H = 28;

/** A hidden part while the editor is open: still there to be clicked back. */
const PART_GHOST = "opacity-25 outline-dashed outline-1 -outline-offset-1 outline-white/70";
const PART_HOVER = "cursor-pointer hover:outline hover:outline-1 hover:-outline-offset-1 hover:outline-white/60";

/** Compound letters in the colours the broadcast sets them in. */
export const TYRE_COLOUR: Record<TyreCompound, string> = {
  S: "#ff3b3b",
  M: "#f5d42a",
  H: "#f2f2f2",
};

/** Codes stand wider than the figures beside them. */
const WIDE = { fontStretch: "114%" };

/** The value as it was at the last whole refresh. */
function useEvery<T>(value: T, periodMs: number): T {
  const latest = useRef(value);
  const [shown, setShown] = useState(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);
  useEffect(() => {
    const timer = window.setInterval(() => setShown(latest.current), periodMs);
    return () => window.clearInterval(timer);
  }, [periodMs]);
  return shown;
}

/** The running order, as the 2025 television graphic draws it. */
export default function TimingTower({
  order,
  standings,
  selectedIndex,
  onSelect,
  fastestLapIndex,
  lap,
  totalLaps,
  started = false,
  editing = false,
  hiddenParts,
  onTogglePart,
  userScale = 1,
  origin = "left center",
  className,
}: TimingTowerProps) {
  const { t } = useAppPref();
  const shown = (part: TowerPart) => editing || !hiddenParts?.[part];
  const partClass = (part: TowerPart) =>
    editing ? (hiddenParts?.[part] ? cn(PART_GHOST, "cursor-pointer") : PART_HOVER) : undefined;
  const partClick = (part: TowerPart) =>
    editing
      ? (event: React.MouseEvent) => {
          event.stopPropagation();
          event.preventDefault();
          onTogglePart?.(part);
        }
      : undefined;
  // Which gap the column reports.
  const [gapMode, setGapMode] = useState<"leader" | "ahead">("ahead");
  const [moved, setMoved] = useState<Record<number, "up" | "down">>({});
  // Only read when the list actually scrolls, which it does on viewports too short for the field.
  const [scrollTop, setScrollTop] = useState(0);
  const lastPlaces = useRef<Map<number, number>>(new Map());
  const timers = useRef<Set<number>>(new Set());
  const list = useRef<HTMLOListElement>(null);
  const rowRefs = useRef<Map<string, HTMLLIElement>>(new Map());
  const rowTops = useRef<Map<string, number>>(new Map());
  const rowOrder = useRef("");
  const panel = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLDivElement>(null);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [space, setSpace] = useState({ width: 0, height: 0 });

  const read = useEvery(standings, GAP_REFRESH_MS);
  const rows = standings?.length
    ? standings.map((row) => ({ index: row.index, driver: order[row.index], finished: row.finished, isInPits: row.isInPits, tyre: row.stints[row.stints.length - 1] }))
    : order.map((driver, index) => ({ index, driver, finished: false, isInPits: false, tyre: undefined }));

  const fit = towerFit(space, headerHeight + rows.length * ROW_H, ROW_H);
  const scale = fit * userScale;
  // Only a screen too short even at the smallest scale sends the list back to scrolling.
  const listHeight = space.height
    ? Math.min(rows.length * ROW_H, Math.max(ROW_H * 3, (space.height - 16) / scale - headerHeight))
    : undefined;

  useEffect(() => {
    // The box the tower is scaled to fit, marked by whoever places it. Its own
    // wrapper hugs it, so measuring that would feed the answer back in.
    const box = panel.current?.closest<HTMLElement>("[data-tower-space]") ?? panel.current?.parentElement;
    if (!box) return;
    const measure = () => {
      const style = getComputedStyle(box);
      setSpace({
        width: box.clientWidth,
        height: box.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom),
      });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    measure();
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = header.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setHeaderHeight(element.offsetHeight));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // A position change is worth calling out; a silent reshuffle is easy to miss.
  useEffect(() => {
    if (!standings?.length) {
      lastPlaces.current.clear();
      return;
    }
    const changed: Array<[number, "up" | "down"]> = [];
    for (const row of standings) {
      const previous = lastPlaces.current.get(row.index);
      if (previous != null && previous !== row.place) {
        changed.push([row.index, row.place < previous ? "up" : "down"]);
      }
      lastPlaces.current.set(row.index, row.place);
    }
    if (!changed.length) return;

    window.requestAnimationFrame(() => {
      setMoved((current) => {
        const next = { ...current };
        for (const [index, direction] of changed) next[index] = direction;
        return next;
      });
    });
    // The expiry timer must outlive this effect run.
    const timer = window.setTimeout(() => {
      timers.current.delete(timer);
      setMoved((current) => {
        const next = { ...current };
        for (const [index] of changed) delete next[index];
        return next;
      });
    }, MOVE_FLASH_MS);
    timers.current.add(timer);
  }, [standings]);

  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const timer of pending) window.clearTimeout(timer);
      pending.clear();
    };
  }, []);

  // Rows slide to their new place instead of teleporting.
  useLayoutEffect(() => {
    // Reading a row's offset forces layout, and standings arrive five times a second.
    const key = rows.map((entry) => entry.driver?.code ?? "").join(",");
    if (key === rowOrder.current) return;
    rowOrder.current = key;

    const tops = new Map<string, number>();
    for (const [code, element] of rowRefs.current) {
      const top = element.offsetTop;
      tops.set(code, top);
      const previous = rowTops.current.get(code);
      if (previous == null || previous === top) continue;
      element.style.transition = "none";
      element.style.transform = `translateY(${previous - top}px)`;
      element.style.zIndex = "1";
      requestAnimationFrame(() => {
        element.style.transition = `transform ${SLIDE_MS}ms ${SLIDE_EASING}`;
        element.style.transform = "";
      });
    }
    rowTops.current = tops;
  });

  // When the list is shorter than the grid, the selected car has to be the row you can see.
  useEffect(() => {
    const row = list.current?.querySelector<HTMLElement>('[data-selected="true"]');
    row?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex]);

  const gapWord = gapMode === "leader" ? t.raceLeaderGap : t.raceInterval;
  const gapOf = (index: number, position: number) => {
    if (!started) return "";
    if (position === 0) return gapWord;
    const row = read?.find((entry) => entry.index === index);
    if (!row) return "";
    if (row.lapsDown > 0) return `+${row.lapsDown} ${t.raceLapsDown}`;
    return formatGap(gapMode === "leader" ? row.gapToLeader : row.gapToAhead);
  };

  // What hangs off a row's edge: the flag once its car is home, the watch while the fastest lap is its.
  const tabs = rows.flatMap((entry, position) => {
    const top = position * ROW_H + (ROW_H - TAB_H) / 2 - scrollTop;
    if (listHeight != null && (top < 0 || top + TAB_H > listHeight)) return [];
    const fastest = entry.index === fastestLapIndex;
    return entry.finished || fastest ? [{ ...entry, top, fastest }] : [];
  });

  return (
    <div
      ref={panel}
      data-hud-box
      style={{
        fontFamily: "var(--font-timing), system-ui, sans-serif",
        transform: `scale(${scale})`,
        transformOrigin: origin,
      }}
      // Broadcast graphics are dark in every theme, and square-cornered.
      className={cn("pointer-events-auto w-fit bg-[#181b25]/[0.97] text-white", className)}
    >
      <div ref={header} className="bg-[linear-gradient(118deg,#171a26_0_22%,#1f2231_38%,#171a26_54%_70%,#1d202e_86%,#171a26)]">
        {shown("brand") && (
          <div onClick={partClick("brand")} className={cn("flex h-[67px] items-center justify-center gap-2", partClass("brand"))}>
            <BrandMark tile={false} className="dark h-8 w-8" />
            <span className="text-[23px] font-black uppercase italic leading-none tracking-[-0.2px]" style={WIDE}>
              {t.appName}
            </span>
          </div>
        )}
        {shown("lap") && (
          <div
            onClick={partClick("lap")}
            className={cn(
              "flex h-[43px] items-baseline justify-center gap-[7px] border-t border-white/[0.13] leading-[43px] tabular-nums text-[#c9cad1]",
              partClass("lap"),
            )}
          >
            <span className="text-[22px] uppercase">{t.raceLap}</span>
            <span className="text-[27px] font-bold text-[#e4e5ea]" style={WIDE}>
              {lap ?? 1}
            </span>
            <span className="text-[21px] font-semibold">/ {totalLaps || "\u2014"}</span>
          </div>
        )}
      </div>

      {/* The list scrolls, so nothing inside it may stick out sideways: the tabs beside the rows
          live in a layer of their own next to it, placed off the row height. */}
      <div className="relative">
        <ol
          ref={list}
          onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
          className="overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={{ height: listHeight }}
        >
          {rows.map(({ index, driver, isInPits, tyre }, position) => {
            if (!driver) return null;
            const selected = index === selectedIndex;
            const direction = moved[index];
            const leader = position === 0;
            return (
              <li
                key={driver.code}
                ref={(element) => {
                  if (element) rowRefs.current.set(driver.code, element);
                  else rowRefs.current.delete(driver.code);
                }}
                className="relative"
              >
                <button
                  type="button"
                  onClick={editing ? undefined : () => onSelect(index)}
                  aria-current={selected}
                  data-selected={selected}
                  style={{ height: ROW_H }}
                  className={cn(
                    "flex w-full items-center text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white",
                    // The one thing the broadcast has no need of: which car the camera is on.
                    selected ? "bg-[#343a4d]" : "bg-[#181b25] hover:bg-[#232736]",
                  )}
                >
                  <span
                    className={cn(
                      "relative flex h-full w-[36px] shrink-0 items-center justify-center text-[21px] font-medium tabular-nums [font-family:var(--font-places)]",
                      leader ? "bg-[#ea1502]" : "bg-[#11121d] shadow-[inset_0_1px_0_rgb(255_255_255/0.05)]",
                    )}
                  >
                    {position + 1}
                    {direction && (
                      <svg
                        viewBox="0 0 18 8"
                        aria-hidden
                        className={cn(
                          "absolute left-1/2 w-[18px] -translate-x-1/2 animate-in fade-in duration-300",
                          direction === "up" ? "top-[2px] slide-in-from-bottom-1" : "bottom-[2px] rotate-180 slide-in-from-top-1",
                        )}
                      >
                        <path d="M0 5 9 0l9 5v3L9 3 0 8z" fill={direction === "up" ? "#3df25a" : leader ? "#fff" : "#ff2b2b"} />
                      </svg>
                    )}
                  </span>
                  {shown("team") && (
                    <span onClick={partClick("team")} className={cn("flex h-full w-[36px] shrink-0 items-center justify-center", partClass("team"))}>
                      <TeamMark teamId={driver.team.id} className="w-[32px]" />
                    </span>
                  )}
                  <span className="w-[63px] shrink-0 pl-[5px] text-[21px] font-bold" style={WIDE}>
                    {driver.code}
                  </span>
                  {shown("gap") && (
                    <span
                      // The leader's word is the switch: it says which gap the column shows, and a click turns it over.
                      onClick={
                        partClick("gap") ??
                        (leader && started
                          ? (event: React.MouseEvent) => {
                              event.stopPropagation();
                              setGapMode(gapMode === "leader" ? "ahead" : "leader");
                            }
                          : undefined)
                      }
                      title={leader && started ? `${t.raceLeaderGap} / ${t.raceInterval}` : undefined}
                      className={cn(
                        "flex h-full w-[81px] shrink-0 items-center justify-end whitespace-nowrap tabular-nums",
                        // The leader has a word where the others have figures: a caption, not a reading.
                        isInPits ? "text-[17px] font-bold uppercase text-[#c9cad1]" : leader ? "text-[16px] text-white/75" : "text-[20.5px]",
                        leader && started && !editing && "cursor-pointer hover:text-white",
                        partClass("gap"),
                      )}
                    >
                      {isInPits ? t.raceInPits : gapOf(index, position)}
                    </span>
                  )}
                  {shown("tyres") && (
                    <span
                      onClick={partClick("tyres")}
                      title={tyre}
                      className={cn("flex h-full w-[30px] shrink-0 items-center justify-center text-[16.5px] font-medium", partClass("tyres"))}
                      style={{ color: tyre && TYRE_COLOUR[tyre] }}
                    >
                      {tyre}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>

        {tabs.map(({ driver, finished, fastest, top }) => (
          // A window just past the tower's edge, so a tab slides out from behind it rather than over the row.
          <span
            key={driver.code}
            className="pointer-events-none absolute left-full flex overflow-hidden"
            style={{ top, height: TAB_H, transition: `top ${SLIDE_MS}ms ${SLIDE_EASING}` }}
          >
            {finished && (
              <motion.span
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className="bg-[repeating-conic-gradient(#fff_0_25%,#0c0c0f_0_50%)] bg-[length:14px_14px]"
                style={{ width: TAB_W }}
              />
            )}
            {fastest && (
              <motion.span
                title={t.raceFastestLap}
                initial={{ x: "-100%", backgroundColor: "#e0b3ff" }}
                animate={{ x: 0, backgroundColor: "#8f2bd6" }}
                transition={{
                  x: { type: "spring", stiffness: 420, damping: 28 },
                  backgroundColor: { duration: 0.9, delay: 0.2, ease: "easeOut" },
                }}
                className="flex items-center justify-center"
                style={{ width: TAB_W }}
              >
                <Timer className="size-4" strokeWidth={2.5} />
              </motion.span>
            )}
          </span>
        ))}
      </div>
    </div>
  );
}
