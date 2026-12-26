import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { Hoarding } from "@/data/hoardings";
import { disposeGeometry, TRACK_OVERLAY_RAISE, TRACK_PROP_RENDER_ORDER } from "@/lib/scene-config";
import { paintBanner } from "@/lib/track/gantry-parts";
import { bannerPlace, buildStartFinishGantryGeometry } from "@/lib/track/start-finish";
import type { HalfWidth } from "@/lib/track/track-geometry";

const UP = new THREE.Vector3(0, 1, 0);

/** Straight through two points given along and across the lap. */
function roadAside(curve: THREE.CatmullRomCurve3, ends: [number, number][]) {
  const lapM = curve.getLength();
  return new THREE.CatmullRomCurve3(
    ends.map(([atM, acrossM]) => {
      const s = THREE.MathUtils.euclideanModulo(atM / lapM, 1);
      const side = curve.getTangentAt(s).setY(0).normalize().cross(UP);
      return curve.getPointAt(s).addScaledVector(side, acrossM);
    }),
  );
}

/** One hoarding over the road: its frame and its cloth. */
export default function RoadHoarding({
  curve,
  halfWidth,
  hoarding,
}: {
  curve: THREE.CatmullRomCurve3;
  halfWidth: HalfWidth;
  hoarding: Hoarding;
}) {
  const { posts, beam } = useMemo(
    () =>
      buildStartFinishGantryGeometry(
        hoarding.road ? roadAside(curve, hoarding.road) : curve,
        hoarding.road ? 0.5 : hoarding.atM / curve.getLength(),
        halfWidth, TRACK_OVERLAY_RAISE, "plain", hoarding,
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
