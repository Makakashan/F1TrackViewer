"use client";

import { useState } from "react";
import { ArrowLeft, Globe2, LayoutDashboard, Mountain, Route, RotateCcw } from "lucide-react";
import { useAppPref } from "@/components/app-pref-provider";
import { Choice, MenuRow, PreferenceFields, QualityChoice, Toggle } from "@/components/panel-fields";
import { ReportRow } from "@/components/report-row";
import CircuitList from "@/components/track/circuit-list";
import type { Night } from "@/hooks/use-night";
import type { CircuitLocation } from "@/lib/f1-circuits";
import type { QualityMode } from "@/lib/url-state";

export interface RaceMenuProps {
  circuits: CircuitLocation[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  started: boolean;
  onReset: () => void;
  onEditHud: () => void;
  onExit: () => void;
  onBackToGlobe: () => void;
  night: Night;
  environmentAvailable: boolean;
  /** The country and the city round the track. */
  isSceneShown: boolean;
  setSceneShown: (shown: boolean) => void;
  realWidthAvailable: boolean;
  realWidthEnabled: boolean;
  setRealWidthEnabled: (enabled: boolean) => void;
  qualityMode: QualityMode;
  setQualityMode: (mode: QualityMode) => void;
  onClose: () => void;
}

/** What the race's last button opens: another circuit, how the scene looks, and the ways out. */
export default function RaceMenu({
  circuits,
  selectedId,
  onSelect,
  started,
  onReset,
  onEditHud,
  onExit,
  onBackToGlobe,
  night,
  environmentAvailable,
  isSceneShown,
  setSceneShown,
  realWidthAvailable,
  realWidthEnabled,
  setRealWidthEnabled,
  qualityMode,
  setQualityMode,
  onClose,
}: RaceMenuProps) {
  const { t } = useAppPref();
  const [isPicking, setPicking] = useState(false);
  const then = (action: () => void) => () => {
    onClose();
    action();
  };

  if (isPicking) {
    return (
      <>
        <MenuRow icon={<ArrowLeft />} label={t.circuits} onClick={() => setPicking(false)} />
        <div className="-mx-3 h-[min(24rem,calc(100dvh-13rem))]">
          <CircuitList circuits={circuits} selectedId={selectedId} onSelect={(id) => then(() => onSelect(id))()} />
        </div>
      </>
    );
  }

  return (
    <div className="divide-y divide-border">
      <div className="pb-2">
        <MenuRow
          icon={<Route />}
          label={circuits.find((circuit) => circuit.id === selectedId)?.name ?? t.circuits}
          leads
          onClick={() => setPicking(true)}
        />
        {started && <MenuRow icon={<RotateCcw />} label={t.raceReset} onClick={then(onReset)} />}
        <MenuRow icon={<LayoutDashboard />} label={t.hudEdit} onClick={then(onEditHud)} />
      </div>
      <div className="py-2">
        {night.isNight !== null && (
          <Choice
            label={t.light}
            value={night.isNight ? "night" : "day"}
            onChange={(value) => night.setNight(value === "night")}
            options={[
              ["day", t.day],
              ["night", t.night],
            ]}
          />
        )}
        {environmentAvailable && <Toggle label={t.surroundings} checked={isSceneShown} onChange={setSceneShown} />}
        {realWidthAvailable && <Toggle label={t.realWidth} checked={realWidthEnabled} onChange={setRealWidthEnabled} />}
        <QualityChoice value={qualityMode} onChange={setQualityMode} />
        <PreferenceFields />
      </div>
      <div className="py-2">
        <MenuRow icon={<Mountain />} label={t.raceExit} onClick={then(onExit)} />
        <MenuRow icon={<Globe2 />} label={t.toGlobe} onClick={then(onBackToGlobe)} />
        <ReportRow />
        {/* Keys on a touch screen are noise about keys that do not exist. */}
        <p className="hidden pb-1 pt-2 text-[13px] text-muted-foreground [@media(pointer:fine)]:block">{t.raceCamHint}</p>
      </div>
    </div>
  );
}
