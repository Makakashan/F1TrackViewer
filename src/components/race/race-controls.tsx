"use client";

import { useCallback, useState, type ReactNode } from "react";
import { Flag, ListOrdered, MoreHorizontal, Move3d, Pause, Play, RotateCcw, Shuffle, Trophy, Video } from "lucide-react";
import { useAppPref } from "@/components/app-pref-provider";
import { BarButton, ControlBar } from "@/components/control-bar";
import { RACE_SPEED_OPTIONS, type RaceSpeed } from "@/hooks/use-race-simulation";

export interface RaceControlsProps {
  /** True from the moment the lights sequence begins until the flag. */
  started: boolean;
  /** Every car is home. */
  finished: boolean;
  paused: boolean;
  speed: RaceSpeed;
  onStart: () => void;
  onTogglePause: () => void;
  onReset: () => void;
  /** A new starting order, offered until the race has started. */
  onShuffle: () => void;
  onSpeed: (speed: RaceSpeed) => void;
  /** Race running and skippable: shows the to-the-flag button. */
  canFinish: boolean;
  onFinish: () => void;
  cameraFollow: boolean;
  onToggleCamera: () => void;
  isTowerShown: boolean;
  onToggleTower: () => void;
  isResultShown: boolean;
  onToggleResult: () => void;
  /** Everything rarer, behind the last button. */
  menu: (close: () => void) => ReactNode;
}

/** The race's capsule: start, pause, how fast time runs, the camera, the tower, and the menu. */
export default function RaceControls({
  started,
  finished,
  paused,
  speed,
  onStart,
  onTogglePause,
  onReset,
  onShuffle,
  onSpeed,
  canFinish,
  onFinish,
  cameraFollow,
  onToggleCamera,
  isTowerShown,
  onToggleTower,
  isResultShown,
  onToggleResult,
  menu,
}: RaceControlsProps) {
  const { t } = useAppPref();
  const [open, setOpen] = useState<"menu" | "speed" | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const main = !started
    ? { label: t.raceStart, icon: <Play />, text: t.raceStart, onClick: onStart }
    : finished
      ? { label: t.raceAgain, icon: <RotateCcw />, text: t.raceAgain, onClick: onReset }
      : paused
        ? { label: t.raceResume, icon: <Play />, onClick: onTogglePause }
        : { label: t.racePause, icon: <Pause />, onClick: onTogglePause };

  return (
    <ControlBar
      panel={open === "menu" ? menu(close) : undefined}
      onClosePanel={close}
      view={`${open}-${started}-${finished}-${canFinish}`}
    >
      <BarButton primary {...main} />
      {open === "speed" ? (
        RACE_SPEED_OPTIONS.map((option) => (
          <BarButton
            key={option}
            label={`${t.raceSpeed} ${option}×`}
            text={`${option}×`}
            active={option === speed}
            aria-pressed={option === speed}
            className="px-0 tabular-nums"
            onClick={() => {
              onSpeed(option);
              close();
            }}
          />
        ))
      ) : (
        <>
          {started ? (
            !finished && (
              <BarButton label={t.raceSpeed} text={`${speed}×`} className="w-14 px-0 tabular-nums" onClick={() => setOpen("speed")} />
            )
          ) : (
            <BarButton label={t.raceShuffle} icon={<Shuffle />} onClick={onShuffle} />
          )}
          <BarButton
            label={cameraFollow ? t.raceCamFollow : t.raceCamFree}
            icon={cameraFollow ? <Video /> : <Move3d />}
            onClick={onToggleCamera}
          />
          <BarButton label={t.hudTowerStyle} icon={<ListOrdered />} active={isTowerShown} aria-pressed={isTowerShown} onClick={onToggleTower} />
          {finished && <BarButton label={t.raceResults} icon={<Trophy />} active={isResultShown} aria-pressed={isResultShown} onClick={onToggleResult} />}
          {canFinish && <BarButton label={t.raceFinishNow} icon={<Flag />} onClick={onFinish} />}
          <BarButton
            label={t.raceMore}
            icon={<MoreHorizontal />}
            active={open === "menu"}
            aria-expanded={open === "menu"}
            onClick={() => setOpen(open === "menu" ? null : "menu")}
          />
        </>
      )}
    </ControlBar>
  );
}
