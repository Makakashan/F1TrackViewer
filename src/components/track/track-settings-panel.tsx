"use client";

import { useId } from "react";
import { useAppPref } from "@/components/app-pref-provider";
import { Choice, PreferenceFields, QualityChoice, Toggle } from "@/components/panel-fields";
import { ReportRow } from "@/components/report-row";
import type { CameraPreset } from "@/components/track/track-viewer";
import type { Night } from "@/hooks/use-night";
import type { TrackViewMode } from "@/lib/track/track-markers";
import type { QualityMode } from "@/lib/url-state";

export interface TrackSettingsPanelProps {
  autoRotate: boolean;
  setAutoRotate: (v: boolean) => void;
  elevationEnabled: boolean;
  setElevationEnabled: (v: boolean) => void;
  trackWidth: number;
  setTrackWidth: (v: number) => void;
  cameraPreset: CameraPreset | null;
  onCameraPreset: (preset: CameraPreset) => void;
  viewMode: TrackViewMode;
  setViewMode: (v: TrackViewMode) => void;
  sectorsAvailable: boolean;
  night: Night;
  environmentAvailable: boolean;
  /** The country and the city round the track, on their own heights. */
  isSceneShown: boolean;
  setSceneShown: (shown: boolean) => void;
  realWidthAvailable: boolean;
  realWidthEnabled: boolean;
  /** Painted ground shows the road at its real width, whatever the slider says. */
  isPaved: boolean;
  setRealWidthEnabled: (v: boolean) => void;
  minWidthMeters: number | null;
  maxWidthMeters: number | null;
  qualityMode: QualityMode;
  setQualityMode: (v: QualityMode) => void;
}

/** How the circuit is looked at, for the capsule. What cannot be changed here is left out rather than greyed. */
export default function TrackSettingsPanel({
  autoRotate,
  setAutoRotate,
  elevationEnabled,
  setElevationEnabled,
  trackWidth,
  setTrackWidth,
  cameraPreset,
  onCameraPreset,
  viewMode,
  setViewMode,
  sectorsAvailable,
  night,
  environmentAvailable,
  isSceneShown,
  setSceneShown,
  realWidthAvailable,
  realWidthEnabled,
  isPaved,
  setRealWidthEnabled,
  minWidthMeters,
  maxWidthMeters,
  qualityMode,
  setQualityMode,
}: TrackSettingsPanelProps) {
  const { t } = useAppPref();
  const slider = useId();
  const isRealWidthShown = realWidthAvailable && (realWidthEnabled || isPaved);
  const range = `${minWidthMeters?.toFixed(1)}–${maxWidthMeters?.toFixed(1)} ${t.unitM}`;

  return (
    <div className="divide-y divide-border">
      <div className="pb-2">
        <Choice
          label={t.camera}
          value={cameraPreset}
          onChange={onCameraPreset}
          options={[
            ["iso", t.cameraIso],
            ["top", t.cameraTop],
            ["side", t.cameraSide],
          ]}
        />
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
        <Toggle label={t.autoRotate} checked={autoRotate} onChange={setAutoRotate} />
      </div>
      <div className="py-2">
        {sectorsAvailable && (
          <Toggle label={t.viewModeSectors} checked={viewMode === "sectors"} onChange={(on) => setViewMode(on ? "sectors" : "normal")} />
        )}
        {environmentAvailable && <Toggle label={t.surroundings} checked={isSceneShown} onChange={setSceneShown} />}
        {/* The ground brings its own heights. */}
        {!isSceneShown && !isPaved && <Toggle label={t.elevations} checked={elevationEnabled} onChange={setElevationEnabled} />}
        {realWidthAvailable && (
          <Toggle
            label={t.realWidth}
            hint={realWidthEnabled ? `${t.realWidthHint}: ${range}` : undefined}
            checked={realWidthEnabled}
            onChange={setRealWidthEnabled}
          />
        )}
        {!isRealWidthShown && (
          <div className="py-2 text-[15px]">
            <label htmlFor={slider} className="flex justify-between text-muted-foreground">
              {t.trackWidth}
              <span className="tabular-nums text-foreground">
                {trackWidth} {t.unitM}
              </span>
            </label>
            <input
              id={slider}
              type="range"
              min={3}
              max={15}
              step={1}
              value={trackWidth}
              onChange={(event) => setTrackWidth(Number(event.target.value))}
              className="mt-3 h-1 w-full cursor-pointer accent-foreground"
            />
          </div>
        )}
      </div>
      <div className="py-2">
        <QualityChoice value={qualityMode} onChange={setQualityMode} />
        <PreferenceFields />
        <ReportRow />
      </div>
    </div>
  );
}
