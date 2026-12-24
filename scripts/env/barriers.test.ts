import { describe, expect, test } from "bun:test";
import { surveyBarriers } from "./barriers";
import type { BarrierWay } from "./overpass";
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
});
