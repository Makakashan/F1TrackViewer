"use client";

import { useAppPref } from "@/components/app-pref-provider";
import { GLOBE_LOOK_CHOICES, useGlobeLook, type GlobeLook, type GlobeLookChoice } from "@/lib/globe-look";
import { cn } from "@/lib/utils";

/** The order the little Earths stand in on their picture, which scripts/generate-globe.ts draws. */
const PICTURED: readonly GlobeLook[] = ["night", "day", "graphite"];

function Planet({ look, className }: { look: GlobeLook; className?: string }) {
  return (
    <span
      className={cn("absolute inset-0 bg-[url(/textures/earth/globe-looks.webp)] bg-[length:300%_100%]", className)}
      style={{ backgroundPositionX: `${PICTURED.indexOf(look) * 50}%` }}
    />
  );
}

/** The globe's look, picked by its picture: four little Earths, the first half day and half night. */
export default function GlobeLookField() {
  const { t } = useAppPref();
  const choice = useGlobeLook((s) => s.choice);
  const choose = useGlobeLook((s) => s.choose);
  const names: Record<GlobeLookChoice, string> = { theme: t.globeByTheme, night: t.night, day: t.day, graphite: t.globeGraphite };

  return (
    <div role="group" aria-label={t.globe} className="py-3">
      <span className="text-[15px] text-muted-foreground">{t.globe}</span>
      <div className="mt-3 grid grid-cols-4 gap-1">
        {GLOBE_LOOK_CHOICES.map((each) => (
          <button
            key={each}
            type="button"
            aria-pressed={each === choice}
            onClick={() => choose(each)}
            className="group flex flex-col items-center gap-2 rounded-xl pb-1 pt-1.5 text-[13px] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-pressed:font-medium aria-pressed:text-foreground"
          >
            <span className="rounded-full p-[3px] ring-2 ring-transparent transition-shadow group-hover:ring-border group-aria-pressed:ring-foreground">
              <span className="relative block size-14">
                {each === "theme" ? (
                  <>
                    <Planet look="day" className="[clip-path:polygon(0_0,100%_0,0_100%)]" />
                    <Planet look="night" className="[clip-path:polygon(100%_0,100%_100%,0_100%)]" />
                  </>
                ) : (
                  <Planet look={each} />
                )}
              </span>
            </span>
            {names[each]}
          </button>
        ))}
      </div>
    </div>
  );
}
