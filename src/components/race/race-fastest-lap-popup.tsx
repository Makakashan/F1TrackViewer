"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { AnimatePresence, MotionConfig, motion, type Variants } from "motion/react";
import { useAppPref } from "@/components/app-pref-provider";
import { TeamMark } from "@/components/race/team-mark";
import type { DriverWithTeam } from "@/lib/race/f1-drivers";
import { formatTime } from "@/lib/race/format-time";

export interface FastestLap {
  driver: DriverWithTeam;
  /** Seconds. */
  time: number;
}

export interface RaceFastestLapPopupProps {
  /** The current fastest lap. A new one is announced; null clears it. */
  fastestLap: FastestLap | null;
  /** Stays up instead of retiring, for the HUD editor to show where it will appear. */
  persistent?: boolean;
}

/** A time has to stand this long to be news: early on every car of the train beats the one before. */
const SETTLE_MS = 1500;
/** How long the strap stays up. */
const SHOW_MS = 6000;

const WIPE = [0.7, 0, 0.15, 1] as const;
/** The plate stamps in, the strap wipes out of it to the right, and the words come up line by line. Leaving is the same backwards, faster. */
const plate: Variants = {
  off: { scaleX: 0, transition: { duration: 0.22, delay: 0.3, ease: WIPE } },
  on: { scaleX: 1, transition: { duration: 0.3, ease: WIPE } },
};
const strap: Variants = {
  off: { clipPath: "inset(0 100% 0 0)", transition: { duration: 0.32, ease: WIPE } },
  on: { clipPath: "inset(0 0% 0 0)", transition: { duration: 0.55, delay: 0.2, ease: WIPE } },
};
const line = (order: number): Variants => ({
  off: { y: "110%", transition: { duration: 0.15 } },
  on: { y: 0, transition: { duration: 0.4, delay: 0.42 + order * 0.07, ease: [0.2, 0.9, 0.3, 1] } },
});

/** Pixels of a 1080-line picture, as the tower's are; `--u` is what one of them comes to on this screen. */
const u = (pixels: number) => `calc(var(--u) * ${pixels})`;
const type = (pixels: number, extra?: CSSProperties): CSSProperties => ({ fontSize: u(pixels), lineHeight: 1.12, ...extra });

/** Text that rises into its line. */
function Line({ order, style, children }: { order: number; style: CSSProperties; children: React.ReactNode }) {
  return (
    <span className="block overflow-hidden" style={style}>
      <motion.span variants={line(order)} className="flex items-center">
        {children}
      </motion.span>
    </span>
  );
}

/** A new fastest lap, announced in violet: the watch, whose it is, the time. The tab on the tower stays when this has gone. */
export default function RaceFastestLapPopup({ fastestLap, persistent = false }: RaceFastestLapPopupProps) {
  const { t } = useAppPref();
  const [announced, setAnnounced] = useState<FastestLap | null>(null);

  // Keyed on the values rather than the object: the simulation hands over a new one on every tick.
  const key = fastestLap ? `${fastestLap.driver.code}:${fastestLap.time}` : null;
  const [latest, setLatest] = useState({ key, fastestLap });
  if (latest.key !== key) setLatest({ key, fastestLap });
  useEffect(() => {
    const settled = window.setTimeout(() => setAnnounced(latest.fastestLap), SETTLE_MS);
    const over = window.setTimeout(() => setAnnounced(null), SETTLE_MS + SHOW_MS);
    return () => {
      window.clearTimeout(settled);
      window.clearTimeout(over);
    };
  }, [latest]);

  const shown = persistent ? fastestLap : fastestLap && announced;
  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait">
        {shown && (
          <motion.div
            key={`${shown.driver.code}:${shown.time}`}
            role="status"
            initial="off"
            animate="on"
            exit="off"
            className="pointer-events-none w-max text-white [--u:clamp(0.46px,min(0.07vw,0.1vh),1.15px)] [font-family:var(--font-timing),var(--font-inter),sans-serif]"
          >
            <span className="flex" style={{ height: u(74) }}>
              <motion.span variants={plate} className="flex origin-left items-center justify-center bg-[#a22bea]" style={{ width: u(70) }}>
                <svg viewBox="0 0 24 24" aria-hidden style={{ width: u(44) }} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
                  <circle cx="12" cy="13.5" r="8" />
                  <path d="M9.5 2h5M12 2v3M18.3 6.2l1.4-1.4" />
                  <motion.path
                    d="M12 13.5V8.5"
                    style={{ originX: "12px", originY: "13.5px", transformBox: "view-box" }}
                    variants={{ off: { rotate: 0 }, on: { rotate: 405, transition: { duration: 1.3, delay: 0.15, ease: "easeOut" } } }}
                  />
                </svg>
              </motion.span>
              <motion.span variants={strap} className="relative flex overflow-hidden">
                <span
                  className="flex flex-col justify-center whitespace-nowrap bg-[linear-gradient(90deg,#3a0f5c,#24103a)]"
                  style={{ paddingLeft: u(14), paddingRight: u(24) }}
                >
                  <Line order={0} style={type(18, { color: "#dcb0ff", fontWeight: 600, letterSpacing: "0.03em" })}>
                    <span className="uppercase">{t.raceFastestLap}</span>
                  </Line>
                  <Line order={1} style={type(29, { fontWeight: 800, fontStretch: "114%" })}>
                    <span className="uppercase">{shown.driver.lastName}</span>
                    <span style={{ width: u(36), marginLeft: u(9) }}>
                      <TeamMark teamId={shown.driver.team.id} className="block w-full" />
                    </span>
                  </Line>
                </span>
                <span className="flex items-center bg-[#8420c9] font-semibold tabular-nums" style={{ padding: `0 ${u(18)}` }}>
                  <Line order={2} style={type(38, { fontStretch: "106%" })}>
                    {formatTime(shown.time)}
                  </Line>
                </span>
                {/* One sweep of light across it once it is open. */}
                <motion.span
                  aria-hidden
                  variants={{ off: { x: "-120%" }, on: { x: "420%", transition: { duration: 1.1, delay: 0.75, ease: "easeInOut" } } }}
                  className="absolute inset-y-0 left-0 w-1/3 bg-[linear-gradient(100deg,transparent,#ffffff40,transparent)]"
                />
              </motion.span>
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
