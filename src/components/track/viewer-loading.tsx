"use client";

import { RefreshCw } from "lucide-react";
import { useAppPref } from "@/components/app-pref-provider";

/** Stands where the 3D view will be while its code is on the way. */
export default function ViewerLoading() {
  const { t } = useAppPref();
  return (
    <div className="flex h-full w-full items-center justify-center bg-background text-muted-foreground">
      <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
      {t.loadingThree}
    </div>
  );
}
