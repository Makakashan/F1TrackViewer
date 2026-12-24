"use client";

import dynamic from "next/dynamic";
import { RefreshCw } from "lucide-react";
import { useAppPref } from "@/components/app-pref-provider";

/** Stands where the 3D view will be while its code is on the way. */
function ViewerLoading() {
  const { t } = useAppPref();
  return (
    <div className="flex h-full w-full items-center justify-center bg-background text-muted-foreground">
      <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
      {t.loadingThree}
    </div>
  );
}

/** The 3D view, in the browser only: there is no WebGL to draw it with on a server. */
const LazyTrackViewer = dynamic(() => import("@/components/track/track-viewer"), {
  ssr: false,
  loading: () => <ViewerLoading />,
});

export default LazyTrackViewer;
