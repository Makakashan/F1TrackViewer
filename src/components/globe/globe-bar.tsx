"use client";

import { ChevronLeft, ChevronRight, Flag, LayoutGrid } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAppPref } from "@/components/app-pref-provider";
import { CircuitOutline, useCircuitFacts } from "@/components/circuit-outline";
import { BarButton, ControlBar } from "@/components/control-bar";
import { useIsShort } from "@/hooks/use-mobile";
import { isCurrentCalendar, isRebuilt } from "@/lib/circuit-meta";
import { raceLapCount } from "@/lib/race/race-session";
import { CircuitChooser } from "./circuit-chooser";
import type { GlobeCircuit } from "./globe-marker";
import { MarkerDot } from "./marker-dot";

interface GlobeBarProps {
  circuits: GlobeCircuit[];
  selected: GlobeCircuit | null;
  onSelect: (circuit: GlobeCircuit | null) => void;
  onOpen: (circuit: GlobeCircuit, isRace: boolean) => void;
  /** Where the capsule's top edge is, whenever that moves. */
  onTop: (topPx: number) => void;
}

/** The globe's capsule: what the markers mean, then the circuit picked, and the whole list grown out of it. */
export default function GlobeBar({ circuits, selected, onSelect, onOpen, onTop }: GlobeBarProps) {
  const { t } = useAppPref();
  const isShort = useIsShort();
  const [isChoosing, setChoosing] = useState(false);
  const close = useCallback(() => setChoosing(false), []);
  const facts = useCircuitFacts(selected?.id ?? null);
  const root = useRef<HTMLDivElement>(null);
  const ordered = useMemo(
    () => [...circuits].sort((a, b) => Number(isRebuilt(b.id)) - Number(isRebuilt(a.id)) || a.shortName.localeCompare(b.shortName)),
    [circuits],
  );
  const step = useCallback(
    (by: number) => selected && onSelect(ordered[(ordered.indexOf(selected) + by + ordered.length) % ordered.length]),
    [selected, ordered, onSelect],
  );

  // The list is over the globe, not beside it: what is behind it need not make room.
  useEffect(() => {
    const node = root.current;
    if (!node || isChoosing) return;
    const update = () => onTop(node.getBoundingClientRect().top);
    const observer = new ResizeObserver(update);
    observer.observe(node);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [isChoosing, onTop]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isChoosing || !selected || document.querySelector("[role=dialog]")) return;
      if (event.key === "ArrowRight") step(1);
      else if (event.key === "ArrowLeft") step(-1);
      else if (event.key === "Escape") onSelect(null);
      else if (event.key === "Enter" && !(event.target instanceof HTMLButtonElement)) onOpen(selected, false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isChoosing, selected, step, onSelect, onOpen]);

  const raceSomewhere = () => {
    const season = circuits.filter(({ id }) => isCurrentCalendar(id));
    if (season.length) onOpen(season[Math.floor(Math.random() * season.length)], true);
  };

  const numbers = selected && facts && [`${(facts.length / 1000).toFixed(2)} ${t.unitKm}`, t.lapsN(raceLapCount(selected.id, facts.length))];
  const name = selected && (
    <span className="min-w-0 flex-1">
      <span className="flex items-center gap-2 text-[13px] text-muted-foreground">
        <MarkerDot isRebuilt={isRebuilt(selected.id)} /> <span className="truncate">{selected.country}</span>
      </span>
      <span className="block truncate text-2xl font-semibold leading-tight tracking-[-0.03em]">{selected.shortName}</span>
      {!isShort && <span className="block truncate text-[13px] tabular-nums text-muted-foreground">{numbers?.join(" · ") || "\u00a0"}</span>}
    </span>
  );
  const steps = (
    <span className="flex shrink-0">
      <BarButton label={t.previousCircuit} icon={<ChevronLeft />} className="h-11 min-w-10" onClick={() => step(-1)} />
      <BarButton label={t.nextCircuit} icon={<ChevronRight />} className="h-11 min-w-10" onClick={() => step(1)} />
    </span>
  );

  return (
    <>
      <AnimatePresence>
        {isChoosing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="absolute inset-0 z-20 bg-black/45"
          />
        )}
      </AnimatePresence>
      <div ref={root} className="pointer-events-none absolute bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 z-20 -translate-x-1/2 md:bottom-7">
        <ControlBar
          view={isChoosing ? "list" : (selected?.id ?? "none")}
          isWide={isChoosing}
          onClosePanel={isChoosing ? close : undefined}
          panel={
            isChoosing ? (
              <CircuitChooser
                circuits={ordered}
                selectedId={selected?.id ?? null}
                onSelect={(circuit) => {
                  close();
                  onSelect(circuit);
                }}
              />
            ) : isShort ? undefined : selected ? (
              <motion.div key={selected.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }} className="flex items-center gap-4 pb-3">
                <span className="h-[54px] w-[84px] shrink-0">
                  <CircuitOutline id={selected.id} width={2} />
                </span>
                {name}
                {steps}
              </motion.div>
            ) : (
              <div className="flex justify-center gap-6 pb-3 text-[15px]">
                {[true, false].map((isRed) => (
                  <span key={String(isRed)} className="flex items-center gap-2 whitespace-nowrap">
                    <MarkerDot isRebuilt={isRed} /> {isRed ? t.rebuilt : t.notRebuilt}
                  </span>
                ))}
              </div>
            )
          }
        >
          {selected ? (
            <>
              {isShort && !isChoosing && <span className="flex w-64 items-center pl-4">{name}</span>}
              {isShort && !isChoosing && steps}
              <BarButton primary label={t.openCircuit} text={t.openCircuit} className="max-w-xs flex-1" onClick={() => onOpen(selected, false)} />
              <BarButton label={t.raceEnter} icon={<Flag />} text={t.raceEnter} className="bg-white/12 px-5" onClick={() => onOpen(selected, true)} />
              <BarButton
                label={t.circuits}
                icon={<LayoutGrid />}
                active={isChoosing}
                aria-expanded={isChoosing}
                className="bg-white/12"
                onClick={() => setChoosing(!isChoosing)}
              />
            </>
          ) : (
            <>
              <BarButton
                primary
                label={isChoosing ? t.close : t.chooseCircuit}
                icon={isChoosing ? undefined : <LayoutGrid />}
                text={isChoosing ? t.close : t.chooseCircuit}
                aria-expanded={isChoosing}
                className="max-w-xs flex-1"
                onClick={() => setChoosing(!isChoosing)}
              />
              <BarButton label={t.raceBannerCta} icon={<Flag />} text={t.raceEnter} className="bg-white/12 px-5" onClick={raceSomewhere} />
            </>
          )}
        </ControlBar>
      </div>
    </>
  );
}
