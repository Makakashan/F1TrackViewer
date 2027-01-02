import { expect, test } from "bun:test";
import * as THREE from "three";
import { frameLap, type Lens, type Spot } from "./lap-framing";

const desktop: Lens = { fovDeg: 50, width: 1400, height: 800, topPx: 70 };
const phone: Lens = { fovDeg: 50, width: 390, height: 844, topPx: 70 };
/** Three kilometres by half of one, on a slope. */
const lap: Spot[] = Array.from({ length: 80 }, (_, i) => {
  const angle = (i / 80) * 2 * Math.PI;
  return { x: 200 + 1500 * Math.cos(angle), y: 40 + 20 * Math.sin(angle), z: 250 * Math.sin(angle) };
});

/** Where each point lands on the screen, -1 to 1 each way. */
function seen(lens: Lens, view = frameLap(lap, lens, { fromDeg: 180, elevationDeg: 45 })) {
  const camera = new THREE.PerspectiveCamera(lens.fovDeg, lens.width / lens.height, 1, 1e5);
  camera.position.set(view.position.x, view.position.y, view.position.z);
  camera.lookAt(view.target.x, view.target.y, view.target.z);
  camera.updateMatrixWorld();
  return lap.map(({ x, y, z }) => new THREE.Vector3(x, y, z).project(camera));
}

for (const [name, lens] of [["a desktop", desktop], ["a phone", phone]] as const) {
  test(`on ${name} the whole lap is in the picture, clear of the bars, and fills it one way`, () => {
    const points = seen(lens);
    for (const { x, y } of points) {
      expect(Math.abs(x)).toBeLessThan(0.91);
      expect(y).toBeLessThan(1 - (2 * 69) / lens.height);
      expect(y).toBeGreaterThan(-1 + (2 * 134) / lens.height);
    }
    const wide = Math.max(...points.map(({ x }) => x)) - Math.min(...points.map(({ x }) => x));
    const tall = Math.max(...points.map(({ y }) => y)) - Math.min(...points.map(({ y }) => y));
    expect(wide > 1.75 || tall > 2 - (2 * 210) / lens.height).toBe(true);
  });
}

test("a long lap lies across a desktop and runs up a phone", () => {
  const way = (lens: Lens) => {
    const { position, target } = frameLap(lap, lens, { fromDeg: 180, elevationDeg: 45 });
    return [Math.abs(position.x - target.x), Math.abs(position.z - target.z)];
  };
  const [[deskX, deskZ], [phoneX, phoneZ]] = [way(desktop), way(phone)];
  expect(deskZ).toBeGreaterThan(deskX);
  expect(phoneX).toBeGreaterThan(phoneZ);
});

test("of two sides as good it stands on the one asked for", () => {
  for (const fromDeg of [0, 180]) {
    const { position, target } = frameLap(lap, desktop, { fromDeg, elevationDeg: 45 });
    expect(Math.sign(position.z - target.z)).toBe(fromDeg === 180 ? 1 : -1);
  }
});

test("from low down no end of the lap is in the lens with the rest lost behind it", () => {
  const apart = (isEven: boolean) => {
    const { position } = frameLap(lap, desktop, { fromDeg: 90, elevationDeg: 14, isEven });
    const away = lap.map(({ x, y, z }) => Math.hypot(x - position.x, y - position.y, z - position.z));
    return Math.max(...away) / Math.min(...away);
  };
  expect(apart(false)).toBeGreaterThan(6);
  expect(apart(true)).toBeLessThan(4);
});
