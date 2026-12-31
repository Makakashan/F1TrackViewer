import { expect, test } from "bun:test";
import { useSplash } from "./splash";

const splash = () => useSplash.getState();

test("the lights only ever come on, whatever order things load in", () => {
  splash().reach("view");
  splash().reach("data");
  expect(splash().lit).toBe(4);
});

test("a scene that starts while the first is still loading does not set the lights back", () => {
  splash().begin();
  expect(splash()).toMatchObject({ lit: 4, isDone: false });
});

test("the next scene after one that was shown brings them back", () => {
  splash().finish();
  splash().begin();
  expect(splash()).toMatchObject({ lit: 2, isDone: false });
});
