import { describe, expect, test } from "bun:test";
import * as THREE from "three";
import { buildSurveyedBarriers, type SurveyedBarrier } from "@/lib/track/surveyed-barriers";

const LINE: SurveyedBarrier["points"] = [
  [0, 5, 0],
  [10, 5, 0],
  [20, 6, 4],
];

describe("buildSurveyedBarriers", () => {
  const faces = (geometry: THREE.BufferGeometry) => {
    const [position, normal] = [geometry.getAttribute("position"), geometry.getAttribute("normal")];
    return Array.from({ length: position.count / 3 }, (_, i) => {
      const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(position, i * 3 + k));
      return {
        wound: b.sub(a).cross(c.sub(a)),
        normal: new THREE.Vector3().fromBufferAttribute(normal, i * 3),
      };
    });
  };

  test("every face is wound the way its normal points", () => {
    const { wall } = buildSurveyedBarriers([
      { kind: "concrete", points: LINE },
    ]);
    for (const { wound, normal } of faces(wall)) expect(wound.dot(normal)).toBeGreaterThan(0);
  });

  test("a run is closed at both ends", () => {
    const straight = LINE.slice(0, 2);
    const { wall } = buildSurveyedBarriers([{ kind: "concrete", points: straight }]);
    const ends = faces(wall).map(({ normal }) => Math.round(normal.x));
    expect(ends).toContain(1);
    expect(ends).toContain(-1);
  });
});
