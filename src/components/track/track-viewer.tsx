"use client";

import { Suspense, useCallback, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { TrackWidthProfile } from "@/lib/track/track-width";
import type { StartFinishPlacement } from "@/lib/track/start-finish";
import type { CircuitGeoJSON } from "@/lib/f1-circuits";
import type { TrackMarkers, TrackViewMode } from "@/lib/track/track-markers";
import type { CityManifest } from "@/lib/env/city-loader";
import type { EnvironmentBundle } from "@/lib/env/environment-types";
import type { QualityMode } from "@/lib/url-state";
import type { GridEntry } from "@/lib/race/f1-teams";
import type { RaceController } from "@/hooks/use-race-simulation";
import type { TrackOverrides } from "@/lib/track/track-overrides";
import PointerCaptureBoundary from "@/components/pointer-capture-boundary";
import CameraNearPlane from "@/components/three/camera-near-plane";
import TrackMesh from "@/components/three/track-mesh";
import { useIsMobile } from "@/hooks/use-mobile";
import { useStartFinishCalibration } from "@/hooks/use-start-finish-calibration";
import {
  CAMERA_FOV_DEG,
  DEFAULT_EXPOSURE,
  canCreateWebGLContext,
  getSceneBackground,
} from "@/lib/scene-config";
import CalibrationPanel from "@/components/three/calibration-panel";
import CameraTargetReadout from "@/components/three/camera-target-readout";
import { useAppPref } from "@/components/app-pref-provider";
import SceneDebugHandle from "@/components/three/scene-debug-handle";
import LookSun from "@/components/three/look-sun";
import { useLookLab } from "@/lib/look-lab";

export type CameraPreset = "top" | "iso" | "side" | "reset";

export interface TrackViewerProps {
  geojson: CircuitGeoJSON;
  elevations?: number[] | null;
  trackWidth?: number;
  autoRotate?: boolean;
  resolvedTheme?: "light" | "dark";
  cameraPreset?: CameraPreset | null;
  startFinishCalibration?: boolean;
  /** Admin only: the baked ground with nothing standing on it. */
  terrainOnly?: boolean;
  onStartFinishPlacement?: (placement: StartFinishPlacement) => void;
  viewMode?: TrackViewMode;
  markers?: TrackMarkers | null;
  environmentBundle?: EnvironmentBundle | null;
  cityManifest?: CityManifest | null;
  environmentTerrain?: boolean;
  widthProfile?: TrackWidthProfile | null;
  realWidthEnabled?: boolean;
  qualityMode?: QualityMode;
  /** Race mode: which grid slot the camera follows. */
  focusIndex?: number;
  /** Race mode: lit start light columns, 0–5. */
  startLightsLit?: number;
  /** Race mode: livery per grid slot, in the order the timing tower shows. */
  gridEntries?: GridEntry[];
  /** Race view only: the running simulation. */
  raceSim?: RaceController | null;
  /** Race view only: seed shared with the grid order. */
  raceSeed?: string;
  raceLaps?: number;
  cameraFollow?: boolean;
  onCameraDetach?: () => void;
  overrides?: TrackOverrides | null;
  onTrackPick?: (s: number, lapLengthM: number) => void;
  editing?: boolean;
}

function SceneSpinner() {
  return (
    <mesh>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#e10600" />
    </mesh>
  );
}

/** Pale ground lights the walls that stand on it. Without that a wall turned from the sun is black. */
const PAINTED_BOUNCE = "#8f877b";

export default function TrackViewer({
  geojson,
  elevations,
  trackWidth = 7,
  autoRotate = true,
  resolvedTheme = "dark",
  cameraPreset = null,
  startFinishCalibration = false,
  terrainOnly = false,
  onStartFinishPlacement,
  viewMode = "normal",
  markers,
  environmentBundle,
  cityManifest,
  environmentTerrain = true,
  widthProfile,
  realWidthEnabled = true,
  qualityMode = "auto",
  focusIndex = 0,
  startLightsLit = 0,
  gridEntries,
  raceSim,
  raceSeed,
  raceLaps,
  cameraFollow,
  onCameraDetach,
  overrides,
  onTrackPick,
  editing,
}: TrackViewerProps) {
  const raceMode = viewMode === "realistic";
  const newLook = useLookLab((s) => s.enabled) && raceMode;
  const [canvasEventSource, setCanvasEventSource] =
    useState<HTMLDivElement | null>(null);
  const isMobile = useIsMobile();
  const lowDetail =
    qualityMode === "performance" ? true : qualityMode === "quality" ? false : isMobile;
  const [webglAvailable] = useState(() =>
    typeof document === "undefined" ? true : canCreateWebGLContext(),
  );
  const circuitId = geojson.features[0]?.properties.id;
  const painted = Boolean(cityManifest?.ground);
  const daylight = cityManifest?.ground?.daylight;
  const sceneTheme = daylight ? "light" : resolvedTheme;
  const calibrationEnabled = startFinishCalibration;
  const { t } = useAppPref();
  const targetLabel = useRef<HTMLSpanElement>(null);
  const writeTarget = useCallback(
    ({ x, y, z }: THREE.Vector3) => {
      if (targetLabel.current) {
        targetLabel.current.textContent = `${t.cameraTarget} x ${x.toFixed(0)} · y ${y.toFixed(0)} · z ${z.toFixed(0)}`;
      }
    },
    [t.cameraTarget],
  );

  const [resolvedStartFinishS, setResolvedStartFinishS] = useState<
    number | null
  >(null);

  const calibration = useStartFinishCalibration(circuitId, resolvedStartFinishS);

  // Race mode parks the camera a few meters from a car.
  const nearestM = raceMode ? 1 : isMobile ? 8 : 2;

  const { bgGradient, sceneBackgroundColor } = getSceneBackground(sceneTheme);

  return (
    <PointerCaptureBoundary>
      <div ref={setCanvasEventSource} className="relative h-full w-full">
        {terrainOnly && (
          <span
            ref={targetLabel}
            className="pointer-events-none absolute left-4 top-4 z-20 rounded-md border border-border/80 bg-background/90 px-2 py-1 font-mono text-[11px] text-muted-foreground"
          />
        )}
        {calibrationEnabled && circuitId && (
          <CalibrationPanel
            circuitId={circuitId}
            displayedS={calibration.displayedStartFinishS}
            currentMarkerExport={calibration.currentMarkerExport}
            allMarkerExport={calibration.allMarkerExport}
            onUpdate={calibration.updateCalibratedStartFinish}
            onReset={calibration.resetCalibratedStartFinish}
          />
        )}

        {webglAvailable === false ? (
          <div className="flex h-full w-full items-center justify-center bg-background px-6 text-center">
            <div className="max-w-sm rounded-md border border-border bg-card/60 p-4 shadow-sm">
              <div className="text-sm font-semibold text-foreground">
                WebGL is unavailable
              </div>
              <div className="mt-2 text-xs leading-relaxed text-muted-foreground">
                This browser could not create a WebGL context. Enable WebGL or
                hardware acceleration in browser settings, lower browser
                shields for this site, or open the viewer in another browser.
              </div>
            </div>
          </div>
        ) : canvasEventSource ? (
          <Canvas
            eventSource={canvasEventSource}
            // Only the look spike's sun casts; a shadow map with no caster is never drawn.
            shadows={raceMode ? "percentage" : false}
            // Nothing in this scene animates on its own — no useFrame outside the globe's own canvas.
            frameloop={autoRotate || raceSim?.racing ? "always" : "demand"}
            dpr={[1, 1.5]}
            camera={{
              fov: CAMERA_FOV_DEG,
              near: nearestM,
              far: 20000,
              position: [400, 300, 400],
            }}
            gl={{
              antialias: true,
              alpha: true,
              // Added to stop z-fighting flicker on phones, where the depth buffer is often 16-bit.
              logarithmicDepthBuffer: isMobile,
              powerPreference: "high-performance",
            }}
            onCreated={({ gl }) => {
              gl.toneMapping = THREE.ACESFilmicToneMapping;
              gl.toneMappingExposure = DEFAULT_EXPOSURE;
              gl.outputColorSpace = THREE.SRGBColorSpace;
              gl.setClearColor(sceneBackgroundColor, 0);
            }}
            style={{ background: bgGradient, touchAction: "none" }}
          >
            {newLook || daylight ? (
              <LookSun latitude={geojson.features[0]?.geometry.coordinates[0]?.[1] ?? 0} bounce={painted ? PAINTED_BOUNCE : "#5d564c"} daylight={daylight} />
            ) : (
              <>
                <ambientLight intensity={resolvedTheme === "dark" ? (painted ? 0.8 : 0.42) : 0.55} />
                <hemisphereLight
                  args={
                    resolvedTheme === "dark"
                      ? ["#AFC2FF", painted ? PAINTED_BOUNCE : "#07080C", painted ? 1 : 0.58]
                      : ["#AAB4D8", painted ? PAINTED_BOUNCE : "#16181D", 0.48]
                  }
                />
                <directionalLight
                  position={[500, 800, 400]}
                  intensity={resolvedTheme === "dark" ? (painted ? 2.6 : 1.45) : painted ? 1.9 : 1.05}
                />
                {painted ? (
                  // Painted ground has colours of its own, and blue and red rims turned sand and asphalt pink.
                  <directionalLight position={[-400, 300, -500]} intensity={0.75} color="#F4EFE6" />
                ) : (
                  <>
                    <directionalLight
                      position={[-400, 300, -500]}
                      intensity={0.5}
                      color="#7D9BFF"
                    />
                    <directionalLight
                      position={[0, 260, -900]}
                      intensity={0.55}
                      color="#E10600"
                    />
                  </>
                )}
              </>
            )}

            {process.env.NODE_ENV === "development" && <SceneDebugHandle />}

            <Suspense fallback={<SceneSpinner />}>
              <TrackMesh
                geojson={geojson}
                trackWidth={trackWidth}
                elevations={elevations}
                resolvedTheme={sceneTheme}
                cameraPreset={cameraPreset}
                // An old calibration kept in the browser would move the line for its owner alone.
                calibratedStartFinishS={calibrationEnabled ? calibration.calibratedStartFinishS : null}
                onStartFinishResolved={setResolvedStartFinishS}
                calibrationEnabled={calibrationEnabled}
                onCalibrateStartFinish={calibration.updateCalibratedStartFinish}
                onStartFinishPlacement={onStartFinishPlacement}
                viewMode={viewMode}
                markers={markers}
                environmentBundle={environmentBundle}
                cityManifest={cityManifest}
                environmentTerrain={environmentTerrain}
                widthProfile={widthProfile}
                realWidthEnabled={realWidthEnabled}
                lowDetail={lowDetail}
                focusIndex={focusIndex}
                startLightsLit={startLightsLit}
                gridEntries={gridEntries}
                raceSim={raceSim}
                raceSeed={raceSeed}
                raceLaps={raceLaps}
                cameraFollow={cameraFollow}
                onCameraDetach={onCameraDetach}
                overrides={overrides}
                onTrackPick={onTrackPick}
                editing={editing}
                terrainOnly={terrainOnly}
              />
            </Suspense>

            {/* Distance limits are off while the city rebuild is being looked
                at: inspecting the ground means getting under the eaves and down
                to street level, which every one of the old bounds forbade.

                The floor stays. Terrain is a surface, not a solid, and its back
                faces are culled, so from below the whole city is see-through —
                the road shows through the hillside and the water shows through
                the ground. Stopping just short of the horizon keeps the camera
                above the surface it is looking at, and `CameraGroundClamp`
                keeps it out of the surface itself. */}
            {terrainOnly && <CameraTargetReadout onChange={writeTarget} />}
            <CameraNearPlane nearestM={nearestM} />
            <OrbitControls
              makeDefault
              enableDamping
              dampingFactor={0.08}
              autoRotate={autoRotate}
              autoRotateSpeed={0.5}
              maxPolarAngle={Math.PI / 2 - 0.02}
              // The country round a painted circuit is mapped this far and no further.
              maxDistance={cityManifest?.ground?.beyond ? 5000 : Infinity}
            />
          </Canvas>
        ) : null}
      </div>
    </PointerCaptureBoundary>
  );
}
