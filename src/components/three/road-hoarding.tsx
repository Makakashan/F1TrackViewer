import { useEffect, useMemo } from "react";
import type * as THREE from "three";
import { disposeGeometry, TRACK_OVERLAY_RAISE, TRACK_PROP_RENDER_ORDER } from "@/lib/scene-config";
import { paintBanner } from "@/lib/track/gantry-parts";
import { bannerPlace, buildStartFinishGantryGeometry, type BuiltGantry } from "@/lib/track/start-finish";
import type { HalfWidth } from "@/lib/track/track-geometry";

/** One hoarding over the road: its frame and its cloth. */
export default function RoadHoarding({
  curve,
  halfWidth,
  hoarding,
}: {
  curve: THREE.CatmullRomCurve3;
  halfWidth: HalfWidth;
  hoarding: { atM: number } & BuiltGantry;
}) {
  const { posts, beam } = useMemo(
    () =>
      buildStartFinishGantryGeometry(
        curve, hoarding.atM / curve.getLength(), halfWidth, TRACK_OVERLAY_RAISE, "plain", hoarding,
      ),
    [curve, halfWidth, hoarding],
  );
  const cloth = useMemo(() => {
    const place = bannerPlace(hoarding);
    return place && hoarding.banner ? paintBanner(hoarding.banner, place) : null;
  }, [hoarding]);
  useEffect(
    () => () => {
      disposeGeometry(posts);
      disposeGeometry(beam);
    },
    [posts, beam],
  );
  useEffect(() => () => cloth?.dispose(), [cloth]);

  return (
    <>
      <mesh geometry={posts} renderOrder={TRACK_PROP_RENDER_ORDER} castShadow>
        <meshStandardMaterial color={hoarding.color} roughness={0.48} metalness={0.2} />
      </mesh>
      <mesh geometry={beam} renderOrder={TRACK_PROP_RENDER_ORDER} castShadow>
        <meshStandardMaterial map={cloth} roughness={0.42} metalness={0.12} />
      </mesh>
    </>
  );
}
