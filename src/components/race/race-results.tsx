"use client";

import { Timer, X } from "lucide-react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import type { CSSProperties } from "react";
import { useAppPref } from "@/components/app-pref-provider";
import { BrandMark } from "@/components/brand";
import { TeamMark } from "@/components/race/team-mark";
import { TYRE_COLOUR } from "@/components/race/timing-tower";
import type { DriverWithTeam } from "@/lib/race/f1-drivers";
import { formatGap, formatTime } from "@/lib/race/format-time";
import type { RaceStanding } from "@/lib/race/race-sim";
import type { TyreCompound } from "@/lib/race/tyres";
import { cn } from "@/lib/utils";

export interface RaceResultsProps {
  isShown: boolean;
  circuitName: string;
  laps: number;
  /** The grid, in starting order. */
  order: DriverWithTeam[];
  standings: RaceStanding[];
  fastestLap: { index: number; time: number } | null;
  onClose: () => void;
}

const WIPE = [0.7, 0, 0.15, 1] as const;
/** Wipes open from the left, this long after the board. */
const wipe = (delay: number) => ({
  initial: { clipPath: "inset(0 100% 0 0)" },
  animate: { clipPath: "inset(0 0% 0 0)" },
  transition: { duration: 0.5, delay, ease: WIPE },
});
const drop = (order: number) => ({
  initial: { opacity: 0, y: -8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.25, delay: 0.55 + order * 0.035 },
});

/** The board is drawn in the tower's pixels; `--u` is what one of them comes to on this screen. */
const u = (pixels: number) => `calc(var(--u) * ${pixels})`;
const type = (pixels: number, extra?: CSSProperties): CSSProperties => ({ fontSize: u(pixels), lineHeight: 1.1, ...extra });

/** Places won or lost against the grid. */
function Gained({ places }: { places: number }) {
  const { t } = useAppPref();
  return (
    <span aria-label={t.racePlaces(places)} title={t.racePlaces(places)} className="flex items-center justify-end tabular-nums" style={{ gap: u(5), width: u(44), ...type(17) }}>
      {places === 0 ? (
        <span className="block bg-white/35" style={{ width: u(12), height: u(2) }} />
      ) : (
        <>
          <svg viewBox="0 0 10 7" aria-hidden style={{ width: u(11) }} className={places > 0 ? undefined : "rotate-180"}>
            <path d="M5 0l5 7H0z" fill={places > 0 ? "#3df25a" : "#ff3b30"} />
          </svg>
          {Math.abs(places)}
        </>
      )}
    </span>
  );
}

/** What it ran on, stint by stint. */
function Stints({ stints }: { stints: TyreCompound[] }) {
  const { t } = useAppPref();
  return (
    <span title={t.raceStops(stints.length - 1)} className="flex items-center justify-center font-medium" style={{ gap: u(5), ...type(16) }}>
      {stints.map((tyre, i) => (
        <span key={i} style={{ color: TYRE_COLOUR[tyre] }}>
          {tyre}
        </span>
      ))}
    </span>
  );
}

/** The classification once the flag has fallen: three on the podium, the rest under them, in the tower's own graphics. */
export default function RaceResults({ isShown, circuitName, laps, order, standings, fastestLap, onClose }: RaceResultsProps) {
  const { t } = useAppPref();
  const rows = standings.flatMap((row) => {
    const driver = order[row.index];
    if (!driver) return [];
    const gap = row.place === 1 ? formatTime(row.finishTime ?? 0) : row.lapsDown > 0 ? `+${row.lapsDown} ${t.raceLapsDown}` : formatGap(row.gapToLeader);
    // The order is the grid, so where a car stands in it is where it started.
    return [{ ...row, driver, gap, gained: row.index + 1 - row.place }];
  });
  const fastest = fastestLap && order[fastestLap.index];

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {isShown && rows.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            onClick={onClose}
            className="pointer-events-auto absolute inset-0 z-10 flex items-center justify-center bg-black/50 px-2 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-[calc(0.75rem+env(safe-area-inset-top))]"
          >
            <motion.section
              role="dialog"
              aria-label={t.raceResults}
              onClick={(event) => event.stopPropagation()}
              {...wipe(0)}
              className={cn(
                "max-h-full overflow-y-auto overscroll-contain bg-[#181b25] text-white [font-family:var(--font-timing),var(--font-inter),sans-serif] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
                "w-[min(calc(100vw-1rem),calc(var(--u)*480))] [--u:min(1.2px,calc((100vw-1rem)/400),max(0.76px,calc((100dvh-7.5rem)/935)))]",
                "sm:w-[calc(var(--u)*1000)] sm:[--u:min(1.5px,calc((100vw-1.5rem)/1000),max(0.72px,calc((100dvh-7.5rem)/590)))]",
              )}
            >
              <header
                className="sticky top-0 z-10 flex items-center border-b border-white/[0.13] bg-[linear-gradient(118deg,#171a26_0_22%,#1f2231_38%,#171a26_54%_70%,#1d202e_86%,#171a26)]"
                style={{ height: u(64), paddingLeft: u(16), gap: u(12) }}
              >
                <span className="dark contents">
                  <BrandMark tile={false} className="size-[calc(var(--u)*36)] shrink-0" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate uppercase" style={type(23, { fontWeight: 800, fontStretch: "114%" })}>
                    {t.raceResults}
                  </span>
                  <span className="block truncate text-[#c9cad1]" style={type(16)}>
                    {t.lapsN(laps)} · {circuitName}
                  </span>
                </span>
                <button type="button" onClick={onClose} aria-label={t.raceClose} className="flex size-12 shrink-0 items-center justify-center outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white">
                  <X className="size-5" />
                </button>
              </header>

              <ol className="grid grid-cols-2 sm:grid-cols-[1.3fr_1fr_1fr]" style={{ gap: u(4), padding: `${u(4)} 0` }}>
                {rows.slice(0, 3).map(({ place, driver, gap, gained, stints }, i) => (
                  <motion.li
                    key={driver.code}
                    {...wipe(0.25 + i * 0.14)}
                    className={cn("relative flex overflow-hidden", place === 1 && "max-sm:col-span-2")}
                    style={{ height: u(104), background: `linear-gradient(100deg, color-mix(in oklab, ${driver.team.timingColour} 46%, #14161f), #14161f 88%)` }}
                  >
                    <span
                      className={cn("flex shrink-0 items-center justify-center font-medium [font-family:var(--font-places)]", place === 1 ? "bg-[#ea1502]" : "bg-[#11121d]")}
                      style={{ width: u(place === 1 ? 64 : 44), ...type(place === 1 ? 50 : 32) }}
                    >
                      {place}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col justify-center" style={{ padding: `0 ${u(13)}` }}>
                      <span className="block truncate" style={type(17)}>
                        {driver.firstName}
                      </span>
                      <span
                        className="block truncate text-[length:calc(var(--u)*23)] font-extrabold uppercase leading-[1.1] data-winner:text-[length:calc(var(--u)*32)] data-winner:[font-stretch:114%] max-sm:not-data-winner:text-[length:calc(var(--u)*var(--fit))]"
                        data-winner={place === 1 || undefined}
                        // Two to a phone's width: a long name gives way in size, not in letters.
                        style={{ "--fit": Math.min(23, 200 / driver.lastName.length) } as CSSProperties}
                      >
                        {driver.lastName}
                      </span>
                      <span className="flex items-center tabular-nums" style={{ marginTop: u(5), gap: u(10), ...type(place === 1 ? 21 : 18) }}>
                        <TeamMark teamId={driver.team.id} className="w-[calc(var(--u)*32)] shrink-0" />
                        {gap}
                        <span className={cn(place > 1 && "max-sm:hidden")}>
                          <Stints stints={stints} />
                        </span>
                        <span className={cn("ml-auto", place > 1 && "max-sm:hidden")}>
                          <Gained places={gained} />
                        </span>
                      </span>
                    </span>
                  </motion.li>
                ))}
              </ol>

              <ol className="sm:grid sm:grid-flow-col sm:grid-cols-2 sm:grid-rows-9" style={{ columnGap: u(4) }}>
                {rows.slice(3).map(({ place, driver, gap, gained, stints }, i) => (
                  <motion.li key={driver.code} {...drop(i)} className="flex items-center border-t border-white/[0.06] tabular-nums" style={{ height: u(35), paddingRight: u(14) }}>
                    <span className="flex h-full shrink-0 items-center justify-center bg-[#11121d] font-medium [font-family:var(--font-places)]" style={{ width: u(44), ...type(19) }}>
                      {place}
                    </span>
                    <span className="flex shrink-0 justify-center" style={{ width: u(46) }}>
                      <TeamMark teamId={driver.team.id} className="w-[calc(var(--u)*30)]" />
                    </span>
                    <span className="min-w-0 flex-1 truncate uppercase" style={type(19, { fontWeight: 700, fontStretch: "108%" })}>
                      {driver.lastName}
                    </span>
                    <Gained places={gained} />
                    <span className="max-sm:hidden" style={{ width: u(68) }}>
                      <Stints stints={stints} />
                    </span>
                    <span className="text-right" style={{ width: u(92), ...type(18.5) }}>
                      {gap}
                    </span>
                  </motion.li>
                ))}
              </ol>

              {fastest && (
                <motion.p {...wipe(0.8)} className="flex items-center bg-[linear-gradient(90deg,#3a0f5c,#24103a)]" style={{ height: u(46), marginTop: u(4) }}>
                  <span className="flex h-full shrink-0 items-center justify-center bg-[#a22bea]" style={{ width: u(44) }}>
                    <Timer className="size-[calc(var(--u)*24)]" strokeWidth={2.4} />
                  </span>
                  <span className="min-w-0 flex-1 truncate" style={{ padding: `0 ${u(14)}`, ...type(18) }}>
                    <span className="uppercase text-[#dcb0ff] max-sm:hidden">{t.raceFastestLap} </span>
                    <span className="uppercase sm:ml-2" style={{ fontWeight: 700 }}>
                      {fastest.lastName}
                    </span>
                  </span>
                  <span className="flex h-full items-center bg-[#8420c9] font-semibold tabular-nums" style={{ padding: `0 ${u(14)}`, ...type(23) }}>
                    {formatTime(fastestLap.time)}
                  </span>
                </motion.p>
              )}
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
