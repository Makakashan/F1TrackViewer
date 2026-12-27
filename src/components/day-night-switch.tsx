"use client";

import { Moon, Sun } from "lucide-react";
import { useAppPref } from "@/components/app-pref-provider";
import type { Night } from "@/hooks/use-night";
import { cn } from "@/lib/utils";

/** Day or night, both in sight; nothing where the race knows only the day. */
export default function DayNightSwitch({ night: { isNight, setNight }, className }: { night: Night; className?: string }) {
  const { t } = useAppPref();
  if (isNight === null) return null;

  return (
    <div className={cn("flex shrink-0 items-center gap-0.5 rounded-md border border-border bg-background/30 p-0.5", className)}>
      {[
        { label: t.day, Icon: Sun, night: false },
        { label: t.night, Icon: Moon, night: true },
      ].map(({ label, Icon, night }) => (
        <button
          key={label}
          type="button"
          aria-pressed={isNight === night}
          aria-label={label}
          onClick={() => setNight(night)}
          className={cn(
            "flex h-[26px] items-center gap-1.5 rounded px-2 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isNight === night ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Icon className="h-3.5 w-3.5" />
          <span className="hidden md:inline">{label}</span>
        </button>
      ))}
    </div>
  );
}
