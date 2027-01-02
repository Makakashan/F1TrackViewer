"use client";

import { useState, type ReactNode } from "react";
import { Settings } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAppPref } from "@/components/app-pref-provider";
import GlobeLookField from "@/components/globe/globe-look-field";
import { PreferenceFields } from "@/components/panel-fields";
import { ReportRow } from "@/components/report-row";
import { cn } from "@/lib/utils";

/** Preferences where the globe is on the screen, and under them whatever the page adds. */
export default function SettingsMenu({ className, children }: { className?: string; children?: (close: () => void) => ReactNode }) {
  const { t } = useAppPref();
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={t.settings}
        className={cn(
          "flex size-9 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
      >
        <Settings className="size-[18px]" />
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} className="w-[min(22rem,calc(100vw-1.5rem))] divide-y divide-border rounded-[26px] px-5 py-2">
        <div>
          <PreferenceFields />
          <GlobeLookField />
        </div>
        <div className="py-1">
          {children?.(() => setOpen(false))}
          <ReportRow />
        </div>
      </PopoverContent>
    </Popover>
  );
}
