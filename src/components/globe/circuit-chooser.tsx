"use client";

import { Search } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { useAppPref } from "@/components/app-pref-provider";
import { CircuitOutline } from "@/components/circuit-outline";
import { isRebuilt } from "@/lib/circuit-meta";
import { cn } from "@/lib/utils";
import type { GlobeCircuit } from "./globe-marker";
import { MarkerDot } from "./marker-dot";

/** Each comes up a little after the one before, as far as the eye follows. */
const rise = (order: number) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.35, delay: 0.08 + Math.min(order, 18) * 0.022, ease: [0.2, 0.9, 0.3, 1] as const },
});
const pressed = "bg-white text-black";
const focus = "outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/80";

/** Every circuit, for the capsule: the rebuilt ones as pictures, the rest as lines, each part headed by its marker on the globe. */
export function CircuitChooser({ circuits, selectedId, onSelect }: { circuits: GlobeCircuit[]; selectedId: string | null; onSelect: (circuit: GlobeCircuit) => void }) {
  const { t } = useAppPref();
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const found = circuits.filter(({ name, shortName, country, id }) => [name, shortName, country, id].some((value) => value.toLowerCase().includes(needle)));
  const [rebuilt, rest] = [true, false].map((wanted) => found.filter(({ id }) => isRebuilt(id) === wanted));

  const heading = (isRed: boolean, count: number) => (
    <h2 className="flex items-center gap-2.5 pb-3 pt-2 text-[15px] font-medium">
      <MarkerDot isRebuilt={isRed} /> {isRed ? t.rebuilt : t.notRebuilt}
      <span className="text-muted-foreground">{count}</span>
    </h2>
  );

  return (
    <>
      <label className="sticky -top-5 z-10 -mx-5 -mt-5 flex bg-[#111113] px-5 pb-3 pt-5">
        <span className="flex h-12 flex-1 items-center gap-3 rounded-full bg-white/10 px-5 focus-within:ring-2 focus-within:ring-white/80">
          <Search className="size-[18px] shrink-0 text-muted-foreground" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && found[0] && onSelect(found[0])}
            placeholder={t.searchPlaceholder}
            // Sixteen pixels, or an iPhone zooms the page into the field.
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
          />
        </span>
      </label>
      {rebuilt.length > 0 && (
        <section className="pb-4">
          {heading(true, rebuilt.length)}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {rebuilt.map((circuit, order) => {
              const active = circuit.id === selectedId;
              return (
                <motion.button
                  key={circuit.id}
                  {...rise(order)}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelect(circuit)}
                  className={cn("flex min-w-0 flex-col rounded-[20px] p-3.5 text-left", focus, active ? pressed : "bg-white/[0.06] hover:bg-white/[0.13]")}
                >
                  <span className="aspect-[5/3] w-full">
                    <CircuitOutline id={circuit.id} width={2.2} className={active ? "stroke-red-600" : "stroke-current"} />
                  </span>
                  <span className="mt-3 truncate text-[15px] font-semibold leading-tight">{circuit.shortName}</span>
                  <span className={cn("truncate text-[13px]", active ? "text-black/65" : "text-muted-foreground")}>{circuit.country}</span>
                </motion.button>
              );
            })}
          </div>
        </section>
      )}
      {rest.length > 0 && (
        <section className="pb-3">
          {heading(false, rest.length)}
          <div className="-mx-2 grid sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((circuit, order) => {
              const active = circuit.id === selectedId;
              return (
                <motion.button
                  key={circuit.id}
                  {...rise(rebuilt.length + order)}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelect(circuit)}
                  className={cn("flex h-12 min-w-0 items-center gap-3 rounded-full px-3 text-left", focus, active ? pressed : "hover:bg-white/10")}
                >
                  <span className={cn("h-7 w-11 shrink-0", !active && "text-muted-foreground")}>
                    <CircuitOutline id={circuit.id} className={active ? "stroke-red-600" : "stroke-current"} />
                  </span>
                  <span className="truncate text-[15px] font-medium">{circuit.shortName}</span>
                  <span className={cn("ml-auto min-w-0 truncate pl-2 text-[13px]", active ? "text-black/65" : "text-muted-foreground")}>{circuit.country}</span>
                </motion.button>
              );
            })}
          </div>
        </section>
      )}
      {found.length === 0 && <p className="py-12 text-center text-[15px] text-muted-foreground">{t.noResults}</p>}
    </>
  );
}
