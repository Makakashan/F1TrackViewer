import { expect, test } from "bun:test";

import { readCircuitGeoJson } from "../circuit-geojson";
import survey from "../ground-surveys/bh-2002.json";
import { drawnStreets, meanWidth } from "./ground-map";
import type { StreetWay } from "./overpass";
import { scenePlaneFor } from "./plane";

/** Whether a point is on the shape: a ring within a ring is a hole. */
const within = (rings: number[][][], [x, y]: [number, number]) =>
  rings.reduce((inside, ring) => {
    ring.forEach(([ax, ay], i) => {
      const [bx, by] = ring[(i + 1) % ring.length];
      if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) inside = !inside;
    });
    return inside;
  }, false);

test("the surveyed asphalt carries the whole lap, and lies between its barriers", async () => {
  const lap = (await readCircuitGeoJson("bh-2002"))!.features[0].geometry.coordinates;
  for (const point of lap) {
    expect(within(survey.asphalt, point)).toBe(true);
    expect(within(survey.concrete, point)).toBe(true);
  }
});

test("a short driveway that leads nowhere is not drawn, one that joins two streets is", () => {
  const M = 1 / 111_320;
  const street = (id: string, points: [number, number][]) =>
    ({ id, highway: "service", lanes: 4, points: points.map(([x, y]) => [x * M, y * M]) }) as StreetWay;
  const main = street("main", [[0, 0], [100, 0], [200, 0]]);
  const other = street("other", [[0, 40], [100, 40], [200, 40]]);
  const joining = street("joining", [[100, 0], [100, 40]]);
  const stub = street("stub", [[200, 0], [200, -30]]);
  const drawn = drawnStreets([main, other, joining, stub], [], scenePlaneFor(main.points));
  expect(drawn.map(({ id }) => id)).toEqual(["main", "other", "joining"]);
});

test("a bed's width is its own, whichever way it bends", () => {
  const bed = [[0, 0], [40, 0], [40, 30], [38.5, 30], [38.5, 1.5], [0, 1.5]].map(([x, z]) => ({ x, z }));
  expect(meanWidth(bed)).toBeCloseTo(1.5, 1);
});
