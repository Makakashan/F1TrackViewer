"use client";

import { ChevronDown, Flag, Globe2, SlidersHorizontal } from "lucide-react";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useAppPref } from "@/components/app-pref-provider";
import { BrandButton } from "@/components/brand";
import { BarButton, ControlBar } from "@/components/control-bar";
import { MarkerDot } from "@/components/globe/marker-dot";
import { isRebuilt } from "@/lib/circuit-meta";
import { cn } from "@/lib/utils";
import { raceLapCount } from "@/lib/race/race-session";
import { elevationStats } from "@/lib/track/elevation";
import type { TrackMarkers } from "@/lib/track/track-markers";

type SceneProps = {
  properties: { Name: string; Location: string; length: number; opened: number; firstgp: number; altitude: number; id: string } | null;
  elevations: number[] | null;
  markers: TrackMarkers | null | undefined;
  onRace: () => void;
  onEarth: () => void;
  /** Takes the place of the globe and the race: the admin view has neither. */
  actions?: ReactNode;
  /** A line under the numbers: where start/finish came from, while calibrating it. */
  status?: string;
  settings: ReactNode;
};

/** The lap's numbers and its climb, for the capsule. */
function Facts({ properties, elevations, markers, status }: Pick<SceneProps, "elevations" | "markers" | "status"> & { properties: NonNullable<SceneProps["properties"]> }) {
  const { t } = useAppPref();
  const stats = useMemo(() => (elevations?.length ? elevationStats(elevations) : null), [elevations]);
  const profile = useMemo(() => {
    if (!elevations || elevations.length < 2 || !stats) return null;
    const span = Math.max(stats.max - stats.min, 1);
    return elevations
      .map((e, i) => `${i ? "L" : "M"}${((i / (elevations.length - 1)) * 300).toFixed(1)} ${(62 - ((e - stats.min) / span) * 56).toFixed(1)}`)
      .join("");
  }, [elevations, stats]);

  return (
    <div className="pb-3">
      <h1 className="text-xl font-semibold leading-tight tracking-[-0.02em]">{properties.Name}</h1>
      <dl className="mt-4 grid grid-cols-3 gap-y-3">
        {[
          [t.length, `${(properties.length / 1000).toFixed(2)} ${t.unitKm}`],
          [t.raceLaps, raceLapCount(properties.id, properties.length)],
          [t.heightRange, stats ? `${(stats.max - stats.min).toFixed(0)} ${t.unitM}` : "\u2014"],
          [t.opened, properties.opened],
          [t.firstGp, properties.firstgp],
          [t.altitude, `${properties.altitude} ${t.unitM}`],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-[13px] text-muted-foreground">{label}</dt>
            <dd className="text-lg font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {profile && (
        <svg viewBox="0 0 300 64" preserveAspectRatio="none" role="img" aria-label={t.elevationProfile} className="mt-4 h-16 w-full">
          <path d={`${profile}L300 64L0 64Z`} className="fill-foreground/10" />
          <path d={profile} fill="none" className="stroke-foreground" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        </svg>
      )}
      {!!markers?.sectors?.length && (
        <div className="mt-1 flex gap-1">
          {markers.sectors.map((sector) => (
            <div key={sector.id} className="flex-1 text-[13px] text-muted-foreground">
              <div className="mb-1 h-1.5" style={{ background: sector.color }} />
              {t.sectorN(sector.id)}
            </div>
          ))}
        </div>
      )}
      {status && <div className="mt-2 text-[13px] text-muted-foreground">Start/finish: {status}</div>}
    </div>
  );
}

/** The scene edge to edge, our name in its corner, and one capsule for everything else. */
export function TrackScene({ properties, elevations, markers, onRace, onEarth, actions, status, settings }: SceneProps) {
  const { t } = useAppPref();
  const [open, setOpen] = useState<"facts" | "settings" | null>(null);
  const close = useCallback(() => setOpen(null), []);
  if (!properties) return null;

  const toggle = (panel: "facts" | "settings") => ({
    active: open === panel,
    "aria-expanded": open === panel,
    onClick: () => setOpen(open === panel ? null : panel),
  });

  return (
    <>
      <BrandButton onClick={onEarth} className="absolute left-[calc(1rem+env(safe-area-inset-left))] top-[calc(1rem+env(safe-area-inset-top))] z-20 md:left-7 md:top-6" />
      {!isRebuilt(properties.id) && !actions && (
        <p className="pointer-events-none absolute left-[calc(1rem+env(safe-area-inset-left))] top-[calc(4.25rem+env(safe-area-inset-top))] z-20 flex h-8 items-center gap-2 rounded-full bg-[#0c0c0f]/85 px-3 text-[13px] text-white md:left-7 md:top-20">
          <MarkerDot isRebuilt={false} /> {t.whiteModel}
        </p>
      )}

      <div className="absolute bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 z-20 -translate-x-1/2 md:bottom-7">
        <ControlBar
          view={`${open}-${properties.id}`}
          onClosePanel={close}
          panel={open === "facts" ? <Facts {...{ properties, elevations, markers, status }} /> : open === "settings" ? settings : undefined}
        >
          {!actions && <BarButton label={t.toGlobe} icon={<Globe2 />} onClick={onEarth} />}
          <BarButton
            {...toggle("facts")}
            label={t.info}
            className="min-w-0 flex-1 shrink justify-between"
            text={
              <>
                <span className="max-w-[34vw] truncate sm:max-w-[16rem]">{properties.Location}</span>
                <ChevronDown className={cn("shrink-0 opacity-70 transition-transform", open !== "facts" && "rotate-180")} />
              </>
            }
          />
          <BarButton {...toggle("settings")} label={t.settings} icon={<SlidersHorizontal />} />
          {actions ?? <BarButton primary label={t.raceEnter} icon={<Flag />} text={t.raceEnter} onClick={onRace} />}
        </ControlBar>
      </div>
    </>
  );
}
