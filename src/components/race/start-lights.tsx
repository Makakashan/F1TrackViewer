"use client";

import { AnimatePresence, motion } from "motion/react";
import { START_LIGHT_COLUMNS, START_LIGHT_ROWS } from "@/lib/race/start-lights";

/** The gantry's lights over the scene, there for the start and gone with it. `lit` is how many columns are on. */
export default function StartLights({ lit, isShown }: { lit: number; isShown: boolean }) {
  return (
    <AnimatePresence>
      {isShown && (
        <motion.div
          role="img"
          aria-label={`${lit} / ${START_LIGHT_COLUMNS}`}
          initial={{ opacity: 0, y: -24 }}
          animate={{ opacity: 1, y: 0 }}
          // All five go out at once and take the panel with them.
          exit={{ opacity: 0, scale: 1.12, transition: { duration: 0.35, ease: "easeOut" } }}
          className="flex gap-1.5 sm:gap-2.5"
        >
          {Array.from({ length: START_LIGHT_COLUMNS }, (_, column) => (
            <span key={column} className="flex flex-col gap-1.5 bg-[#0c0c10] p-1.5 sm:gap-2 sm:p-2.5">
              {Array.from({ length: START_LIGHT_ROWS }, (_, row) => (
                <span
                  key={row}
                  className={`size-6 rounded-full sm:size-9 ${column < lit ? "bg-[#ff1e12] shadow-[0_0_26px_4px_rgb(255_30_18/0.65)]" : "bg-[#24191c]"}`}
                />
              ))}
            </span>
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
