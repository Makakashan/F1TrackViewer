import { describe, expect, test } from "bun:test";
import type { PitLane } from "../../src/lib/track/pit-lane";
import { surveyBarriers } from "./barriers";
import type { BarrierWay } from "./overpass";
import type { CityOverrides } from "./overrides";
import { scenePlaneFor } from "./plane";

const M = 1 / 111_320;
/** A ring on the equator, where a degree is as long either way. */
const ring = (radiusM: number, from = 0, to = 1): [number, number][] =>
  Array.from({ length: 121 }, (_, i) => {
    const a = (from + ((to - from) * i) / 120) * Math.PI * 2;
    return [Math.cos(a) * radiusM * M, Math.sin(a) * radiusM * M];
  });
const LAP = ring(300);
const way = (kind: BarrierWay["kind"], points: [number, number][]): BarrierWay => ({ id: kind, kind, points });
const survey = (ways: BarrierWay[]) =>
  surveyBarriers(ways, null, LAP, scenePlaneFor(LAP), { buried: () => false }, () => 0);

describe("surveyBarriers", () => {
  test("a line on both sides is a survey", () => {
    expect(survey([way("guardrail", ring(280)), way("concrete", ring(320))])).toHaveLength(2);
  });

  test("a fence behind the barrier is not the circuit's", () => {
    const kinds = survey([way("guardrail", ring(280)), way("concrete", ring(320)), way("fence", ring(340))]);
    expect(kinds?.map((line) => line.kind).sort()).toEqual(["concrete", "guardrail"]);
  });

  test("a painted line stands in place of the bare one under it, and takes its fence", () => {
    const color = "#d2452c";
    const lines = surveyBarriers(
      [way("concrete", ring(320)), way("fence", ring(280))],
      { schemaVersion: 1, circuitId: "x", barriers: { add: [{ kind: "guardrail", color, points: ring(319.5, 0.1, 0.3) }, { kind: "tyres", color, points: ring(280.4, 0.5, 0.6) }] } },
      LAP, scenePlaneFor(LAP), { buried: () => false }, () => 0,
    )!;
    const lengthM = (kind: string) =>
      lines.filter((line) => line.kind === kind).flatMap(({ points }) => points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[2] - points[i][2]))).reduce((a, b) => a + b, 0);
    expect(lengthM("concrete") / (320 * 2 * Math.PI)).toBeCloseTo(0.8, 1);
    expect(lengthM("fence") / (280 * 2 * Math.PI)).toBeCloseTo(0.9, 1);
    expect(lines.find((line) => line.kind === "tyres")?.fence).toBe(true);
  });

  test("a line that steps aside is two walls with a way out between them", () => {
    const steps = [...ring(320, 0, 0.5), ...ring(326, 0.5, 1)];
    expect(survey([way("guardrail", ring(280)), way("concrete", steps)])).toHaveLength(3);
  });

  test.each([[undefined, 3, 3.5], [5, 4.75, 5.25]])("a tyre wall of two colours is cut into even blocks, however often its line turns: %p m", (blockM, from, to) => {
    const add = [{ kind: "tyres", rows: 4, color: "#6e2230", second: "#eceeef", blockM, points: ring(320) }];
    const [wall] = surveyBarriers([way("guardrail", ring(280))], { barriers: { add } } as unknown as CityOverrides, LAP, scenePlaneFor(LAP), { buried: () => false }, () => 0)!;
    const blocks = wall.points.slice(1).map(([x, , z], i) => Math.hypot(x - wall.points[i][0], z - wall.points[i][2]));
    expect(Math.min(...blocks)).toBeGreaterThan(from);
    expect(Math.max(...blocks)).toBeLessThan(to);
  });

  test("a patchy map is no survey", () => {
    expect(survey([way("guardrail", ring(280, 0, 0.3))])).toBeUndefined();
    expect(survey([])).toBeUndefined();
  });

  test("the road is on the right of every line, whichever way it was mapped", () => {
    const lines = survey([way("guardrail", ring(280)), way("concrete", ring(320).reverse())])!;
    for (const { points } of lines) {
      const [[ax, , az], [bx, , bz]] = points;
      const towardRoad = Math.sign(300 - Math.hypot(ax, az));
      expect(Math.sign((-(bz - az) * ax + (bx - ax) * az) * towardRoad)).toBe(1);
    }
  });

  test("a wall past open grass stands on the bank of the pit lane there, not on the ground under it", () => {
    const pit = { grassIsland: true, lane: [{ atM: -200, inner: 20, outer: 25 }, { atM: 200, inner: 20, outer: 25 }] } as unknown as PitLane;
    const lines = surveyBarriers([way("guardrail", ring(280)), way("concrete", ring(320))], null, LAP, scenePlaneFor(LAP), { buried: () => false }, () => 0, pit)!;
    const heights = lines.flatMap(({ points }) => points.map(([x, y, z]) => ({ atM: Math.abs(Math.atan2(z, x)) * 300, y, off: Math.hypot(x, z) - 300 })));
    const beside = heights.filter(({ atM, off, y }) => atM < 190 && y > 1 && Math.abs(off) > 19);
    expect(beside.length).toBeGreaterThan(50);
    expect(new Set(beside.map(({ off }) => Math.sign(off))).size).toBe(1);
    expect(heights.filter(({ atM }) => atM > 210).every(({ y }) => y === 0)).toBe(true);
  });
});
