"use client";

import { useState } from "react";
import { Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useAppPref } from "@/components/app-pref-provider";
import GlobeLookField from "@/components/globe/globe-look-field";
import { PreferenceFields } from "@/components/panel-fields";

export default function SettingsMenu() {
  const { t } = useAppPref();
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground hover:text-foreground"
          aria-label={t.settings}
        >
          <Settings className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-[min(22rem,calc(100vw-1.5rem))] rounded-2xl px-4 py-2"
      >
        <PreferenceFields />
        <GlobeLookField />
      </PopoverContent>
    </Popover>
  );
}
