"use client";

import { useEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useDisposed } from "@/hooks/use-disposed";
import { buildStartGridGeometry } from "@/lib/race/start-grid";
import { buildStartLightsGeometry, lightColumns } from "@/lib/race/start-lights";
import { paintBanner } from "@/lib/track/gantry-parts";
import type { PitLane } from "@/lib/track/pit-lane";
import {
  bannerPlace,
  buildStartFinishGantryGeometry,
  buildStartFinishGeometry,
  buildStartLineGeometry,
} from "@/lib/track/start-finish";
import type { CamberLay } from "@/lib/track/track-camber";
import type { HalfWidth } from "@/lib/track/track-geometry";
import {
  TRACK_OVERLAY_RAISE,
  TRACK_OVERLAY_RENDER_ORDER,
  TRACK_PAINT_RAISE,
  TRACK_PROP_RENDER_ORDER,
} from "@/lib/scene-config";

/** The map view's markings lie on the sector band, not under it, or they showed through it in shards. */
const MAP_PAINT_RAISE = TRACK_OVERLAY_RAISE + 0.02;
/** An unlit start lamp — a dark lens against the black panel, not a hole in it. */
const LAMP_OFF_COLOR = "#4a1c20";
/** Lit: brighter than any red in the scene, so it reads as a light source. */
const LAMP_ON_COLOR = "#ff2318";

/** The start line, the grid painted behind it, and the gantry with its lights. */
export default function StartLine({
  curve,
  atS,
  halfWidth,
  markerHalfWidth,
  directionSign,
  pitLane,
  isPaved,
  isRace,
  lit,
  lay,
  lanes,
}: {
  curve: THREE.CatmullRomCurve3;
  /** Where the line is, as a share of the lap. */
  atS: number;
  halfWidth: HalfWidth;
  markerHalfWidth: number;
  directionSign: 1 | -1;
  pitLane?: PitLane;
  /** The road is a road, and not the map's ribbon. */
  isPaved: boolean;
  isRace: boolean;
  /** Columns of the start lights that are on, 0 to 5. */
  lit: number;
  lay: CamberLay | null;
  lanes: number;
}) {
  // A paved road gets the line the way it exists on the circuit; the map gets a symbol.
  const startFinishGeometry = useMemo(
    () => {
      const geometry = isPaved
        ? buildStartLineGeometry(
            curve,
            atS,
            halfWidth,
            isRace ? TRACK_PAINT_RAISE : MAP_PAINT_RAISE,
            lanes,
          )
        : buildStartFinishGeometry(
            curve,
            atS,
            markerHalfWidth,
            MAP_PAINT_RAISE,
          );
      lay?.(geometry);
      return geometry;
    },
    [isPaved, isRace, curve, atS, halfWidth, markerHalfWidth, lay, lanes],
  );

  const startGridGeometry = useMemo(
    () => {
      const geometry = buildStartGridGeometry(
        curve,
        atS,
        halfWidth,
        isRace ? TRACK_PAINT_RAISE : MAP_PAINT_RAISE,
        directionSign,
        pitLane?.grid,
      );
      lay?.(geometry);
      return geometry;
    },
    [isRace, curve, atS, halfWidth, directionSign, pitLane, lay],
  );

  // Most circuits hang the lights over the line itself, as far as we know.
  const gantryS = pitLane ? pitLane.gantry.atM / curve.getLength() : atS;

  const startLights = useMemo(
    () =>
      // The map's flag is a symbol; a gantry that is really there has its lights on it.
      isRace || (isPaved && pitLane)
        ? buildStartLightsGeometry(
            curve,
            gantryS,
            halfWidth,
            TRACK_OVERLAY_RAISE,
            directionSign,
            pitLane?.gantry,
          )
        : null,
    [isRace, isPaved, curve, gantryS, halfWidth, directionSign, pitLane],
  );

  const gantryBanner = useMemo(() => {
    const place = pitLane && bannerPlace(pitLane.gantry);
    return place && pitLane.gantry.banner ? paintBanner(pitLane.gantry.banner, place) : null;
  }, [pitLane]);

  const startFinishGantryGeometry = useMemo(
    () =>
      buildStartFinishGantryGeometry(
        curve,
        gantryS,
        // The real structure takes the width the asphalt actually has under it.
        isPaved ? halfWidth : markerHalfWidth,
        TRACK_OVERLAY_RAISE,
        isPaved ? "plain" : "checkered",
        pitLane?.gantry,
      ),
    [curve, gantryS, halfWidth, markerHalfWidth, isPaved, pitLane],
  );

  useDisposed(startFinishGeometry);
  useDisposed(startGridGeometry);
  useDisposed(startLights?.panel);
  useDisposed(startLights?.lamps);
  useDisposed(startFinishGantryGeometry.posts);
  useDisposed(startFinishGantryGeometry.beam);
  useDisposed(gantryBanner);

  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    if (startLights) lightColumns(startLights, lit);
    invalidate();
  }, [startLights, lit, invalidate]);

  return (
    <>
      <mesh geometry={startFinishGeometry} renderOrder={TRACK_OVERLAY_RENDER_ORDER}>
        <meshBasicMaterial
          key={isPaved ? "start-line" : "start-finish-checkered"}
          vertexColors={!isPaved}
          color={isPaved ? "#f2f4f7" : "#ffffff"}
          side={THREE.DoubleSide}
          depthTest
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {startGridGeometry && (
        <mesh
          geometry={startGridGeometry}
          renderOrder={TRACK_OVERLAY_RENDER_ORDER}
        >
          <meshBasicMaterial
            vertexColors
            side={THREE.DoubleSide}
            depthTest
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      )}

      {startLights && (
        <>
          <mesh geometry={startLights.panel} renderOrder={TRACK_PROP_RENDER_ORDER}>
            <meshStandardMaterial
              color="#0a0a0c"
              roughness={0.55}
              metalness={0.15}
            />
          </mesh>
          <mesh geometry={startLights.lamps} renderOrder={TRACK_PROP_RENDER_ORDER}>
            {[LAMP_ON_COLOR, LAMP_OFF_COLOR].map((color, index) => (
              <meshBasicMaterial
                key={color}
                attach={`material-${index}`}
                color={color}
                side={THREE.DoubleSide}
                toneMapped={false}
              />
            ))}
          </mesh>
        </>
      )}

      <mesh
        geometry={startFinishGantryGeometry.posts}
        renderOrder={TRACK_PROP_RENDER_ORDER}
        castShadow
      >
        <meshStandardMaterial
          color={pitLane?.gantry.color ?? "#050507"}
          emissive="#000000"
          emissiveIntensity={0}
          roughness={0.48}
          metalness={0.2}
        />
      </mesh>
      <mesh
        geometry={startFinishGantryGeometry.beam}
        renderOrder={TRACK_PROP_RENDER_ORDER}
        castShadow
      >
        <meshStandardMaterial
          key={gantryBanner ? "banner" : "beam"}
          map={gantryBanner}
          vertexColors={!gantryBanner}
          roughness={0.42}
          metalness={0.12}
        />
      </mesh>
    </>
  );
}
