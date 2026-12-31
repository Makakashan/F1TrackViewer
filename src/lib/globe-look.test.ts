import { expect, test } from "bun:test";
import { globeLookFor } from "./globe-look";

test("left alone, the globe goes with the page's theme", () => {
  expect(globeLookFor("theme", "dark")).toBe("night");
  expect(globeLookFor("theme", "light")).toBe("day");
});

test("a look that was picked holds in both themes", () => {
  for (const look of ["night", "day", "graphite"] as const) {
    expect(globeLookFor(look, "dark")).toBe(look);
    expect(globeLookFor(look, "light")).toBe(look);
  }
});
