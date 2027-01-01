import { describe, expect, test } from "bun:test";
import * as THREE from "three";
import { HeightGrid } from "@/lib/track/height-grid";
import { buildSurveyedBarriers, partBarriers, type SurveyedBarrier } from "@/lib/track/surveyed-barriers";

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
    const { wall, tyres } = buildSurveyedBarriers([
      { kind: "guardrail", points: LINE },
      { kind: "concrete", points: LINE },
      { kind: "tyres", rows: 3, points: LINE },
    ]);
    for (const { wound, normal } of [...faces(wall), ...faces(tyres!)]) expect(wound.dot(normal)).toBeGreaterThan(0);
  });

  test("a run is closed at both ends", () => {
    const straight = LINE.slice(0, 2);
    for (const kind of ["concrete", "tyres"] as const) {
      const { wall, tyres } = buildSurveyedBarriers([{ kind, points: straight }]);
      const ends = faces(kind === "tyres" ? tyres! : wall).map(({ normal }) => Math.round(normal.x));
      expect(ends).toContain(1);
      expect(ends).toContain(-1);
    }
  });

  test("paint goes on a rail's beams, and over the whole of a tyre wall", () => {
    const red = new THREE.Color("#d2452c");
    const painted = (geometry: THREE.BufferGeometry) => {
      const color = geometry.getAttribute("color");
      return Array.from({ length: color.count }, (_, i) => Math.abs(color.getX(i) - red.r) < 0.02 && Math.abs(color.getY(i) - red.g) < 0.02);
    };
    const rail = buildSurveyedBarriers([{ kind: "guardrail", color: "#d2452c", points: LINE }]);
    expect(painted(rail.wall)).toContain(true);
    expect(painted(rail.wall)).toContain(false);
    const tyres = buildSurveyedBarriers([{ kind: "tyres", rows: 3, color: "#d2452c", points: LINE }]);
    expect(painted(tyres.wall).every(Boolean)).toBe(true);
    expect(tyres.tyres!.getAttribute("position").count).toBe(0);
    const blocks = buildSurveyedBarriers([{ kind: "tyres", rows: 3, color: "#d2452c", second: "#ffffff", points: LINE }]);
    expect(painted(blocks.wall)).toContain(true);
    expect(painted(blocks.wall)).toContain(false);
  });

  test("a guardrail's beams stand out toward the road, its posts behind", () => {
    const { wall } = buildSurveyedBarriers([{ kind: "guardrail", points: LINE.slice(0, 2) }]);
    const { min, max } = new THREE.Box3().setFromBufferAttribute(wall.getAttribute("position") as THREE.BufferAttribute);
    // Along +x the road is on +z.
    expect(max.z).toBeCloseTo(0.08);
    expect(min.z).toBeCloseTo(-0.14);
    expect(max.y).toBeCloseTo(5 + 1.01);
  });

  test("wire goes only where there is a fence", () => {
    const wires = (barrier: Omit<SurveyedBarrier, "points">) =>
      buildSurveyedBarriers([{ ...barrier, points: LINE }]).wire.getAttribute("position").count;
    expect(wires({ kind: "guardrail" })).toBe(0);
    expect(wires({ kind: "concrete", fence: true })).toBeGreaterThan(0);
  });
});

test("a wall is cut where a pit lane crosses it, and left alone elsewhere", () => {
  const lane = new HeightGrid(1);
  for (let x = 8; x <= 12; x++) for (let z = -3; z <= 3; z++) lane.set(x, z, 0, Math.min);
  const wall: SurveyedBarrier = { kind: "concrete", points: [[0, 0, 0], [20, 0, 0]] };
  const clear: SurveyedBarrier = { kind: "fence", points: [[0, 0, 9], [20, 0, 9]] };
  const parted = partBarriers([wall, clear], lane);
  expect(parted).toHaveLength(3);
  expect(parted[0].points.at(-1)![0]).toBeLessThan(8);
  expect(parted[1].points[0][0]).toBeGreaterThan(12);
  expect(parted[2]).toBe(clear);
});
