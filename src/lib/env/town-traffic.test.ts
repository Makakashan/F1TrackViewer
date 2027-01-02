import { expect, test } from "bun:test";
import { isGreen, TownTraffic, type Place, type TrafficLane } from "./town-traffic";

const lane = (rest: Partial<TrafficLane> = {}): TrafficLane => ({ speedMs: 15, everyM: 40, at: [0, 20, 0, 4000, 20, 0, 8000, 20, 0], stops: [], ...rest });
const placesOf = (traffic: TownTraffic) => {
  const places: Place[] = [];
  traffic.each((car, place) => (places[car] = { ...place }));
  return places;
};

test("everybody moves on, and nobody through the one ahead", () => {
  const traffic = new TownTraffic([lane({ stops: [[400, 1, 0]] })]);
  expect(traffic.count).toBeGreaterThan(10);
  const before = placesOf(traffic);
  for (let i = 0; i < 600; i++) {
    traffic.step(0.2);
    const xs = placesOf(traffic).map(({ x }) => x).sort((a, b) => a - b);
    xs.slice(1).forEach((x, n) => expect(x - xs[n]).toBeGreaterThan(4.5));
  }
  expect(placesOf(traffic).some(({ x }, car) => Math.abs(x - before[car].x) > 50)).toBe(true);
});

test("at red they stand behind the line", () => {
  const traffic = new TownTraffic([lane({ stops: [[400, 1, 0]] })]);
  let wasRedS = 0;
  // The warm-up is fifty seconds of the same clock.
  for (let time = 50; time < 300; time += 0.5) {
    wasRedS = isGreen(1, 0, time) ? 0 : wasRedS + 0.5;
    if (wasRedS > 12) for (const { x } of placesOf(traffic)) expect(x > 398 && x < 410).toBe(false);
    traffic.step(0.5);
  }
});

test("a junction's two roads are never let through together", () => {
  for (let time = 0; time < 200; time += 0.5) expect(isGreen(3, 0, time) && isGreen(3, 1, time)).toBe(false);
});
