import { expect, test } from "bun:test";
import { laneMarks, throughRoads, trafficLanes, type DrivenStreet } from "./traffic-lanes";

const street = (points: [number, number][], rest: Partial<DrivenStreet> = {}): DrivenStreet =>
  ({ points: points.map(([x, z]) => ({ x, z })), highway: "primary", widthM: 6.4, isOneWay: false, ...rest });
const lanesOf = (streets: DrivenStreet[]) => trafficLanes(throughRoads(streets), () => 2, () => 500);

test("a two-way road is driven on the right, a one-way road one way", () => {
  const both = lanesOf([street([[0, 0], [600, 0]])]);
  expect(both).toHaveLength(2);
  // Eastward, with z toward the viewer, the right is the larger z.
  for (const { at } of both) expect(Math.sign(at[2])).toBe(Math.sign(at[at.length - 3] - at[0]));
  const one = lanesOf([street([[0, 0], [600, 0]], { isOneWay: true })]);
  expect(one.map(({ at }) => at[2] / 10)).toEqual([-1.6, 1.6]);
  for (const { at } of one) expect(at[at.length - 3]).toBeGreaterThan(at[0]);
});

test("ways that meet end to end are one road, and a road too short to go anywhere is none", () => {
  const lanes = lanesOf([street([[0, 0], [200, 0]]), street([[200, 0], [500, 10]])]);
  expect(lanes).toHaveLength(2);
  expect(Math.max(...lanes[0].at.filter((_, i) => i % 3 === 0))).toBeGreaterThan(4990);
  expect(lanesOf([street([[0, 0], [200, 0]])])).toHaveLength(0);
});

test("where two roads cross each waits before the other, in turns; where nothing crosses nobody does", () => {
  const lanes = lanesOf([street([[0, 0], [300, 0], [600, 0]]), street([[300, -300], [300, 0], [300, 300]])]);
  expect(lanes).toHaveLength(4);
  for (const { stops } of lanes) {
    expect(stops).toHaveLength(1);
    expect(stops[0][0]).toBeGreaterThan(280);
    expect(stops[0][0]).toBeLessThan(292);
  }
  expect(new Set(lanes.map(({ stops }) => stops[0][2])).size).toBe(2);
  // A bridge: they cross, but share no node.
  expect(lanesOf([street([[0, 0], [600, 0]]), street([[300, -300], [300, 300]])]).every(({ stops }) => !stops.length)).toBe(true);
});

test("dashes lie between lanes: one line down a street of two, two on a one-way road of three", () => {
  const marksOf = (rest: Partial<DrivenStreet>) => laneMarks(throughRoads([street([[0, 0], [600, 0]], rest)]), () => 500).map(([from]) => from.z);
  expect(marksOf({})).toEqual([0]);
  expect(marksOf({ widthM: 9.6, isOneWay: true }).map((z) => Math.abs(z).toFixed(1))).toEqual(["1.6", "1.6"]);
});
