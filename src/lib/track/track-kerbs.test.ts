import { describe, expect, test } from "bun:test";
import * as THREE from "three";
import { buildKerbGeometry } from "@/lib/track/track-kerbs";
import { kerbOverrides, type TrackOverrides } from "@/lib/track/track-overrides";

function ring(radius: number): THREE.CatmullRomCurve3 {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  return new THREE.CatmullRomCurve3(points, true);
}

function edits(points: TrackOverrides["points"]): TrackOverrides {
  return { version: 1, circuitId: "xx-0000", points };
}

describe("buildKerbGeometry with editor widths", () => {
  test("a bend too wide to be a corner gets no kerb, until the editor puts one there", () => {
    const curve = ring(400);
    const lap = curve.getLength();
    expect(buildKerbGeometry(curve, 5, 0, 800)).toBeNull();
    const override = kerbOverrides(edits([{ id: "p1", s: 0.5, lengthM: 40, kerbPlusM: 1.5 }]), lap);
    expect(buildKerbGeometry(curve, 5, 0, 800, { override })).not.toBeNull();
  });

  test("a width of 0 takes a corner's kerb away", () => {
    const curve = ring(60);
    const lap = curve.getLength();
    expect(buildKerbGeometry(curve, 5, 0, 400)).not.toBeNull();
    const override = kerbOverrides(
      edits([{ id: "p1", s: 0, lengthM: lap * 2, kerbPlusM: 0, kerbMinusM: 0 }]),
      lap,
    );
    expect(buildKerbGeometry(curve, 5, 0, 400, { override })).toBeNull();
  });

  test("with the kerbs surveyed, a corner has only what the points name", () => {
    const curve = ring(60);
    const lap = curve.getLength();
    expect(buildKerbGeometry(curve, 5, 0, 400, { automatic: false })).toBeNull();
    const override = kerbOverrides(edits([{ id: "p1", s: 0.5, lengthM: 40, kerbMinusM: 1.5 }]), lap);
    expect(buildKerbGeometry(curve, 5, 0, 400, { automatic: false, override })).not.toBeNull();
  });

  test("a kerb in its own paint starts and ends on a wedge of its first colour, red only where it is named", () => {
    const curve = ring(400);
    const lap = curve.getLength();
    const paint = { blocks: ["#ffffff", "#000000"] as [string, string], wedgeM: 9, red: { plus: [[lap / 2 - 6, lap / 2 + 6]] as [number, number][], minus: [] } };
    const override = kerbOverrides({ ...edits([{ id: "p1", s: 0.5, lengthM: 60, kerbPlusM: 1.5 }]), kerbs: "surveyed", kerbPaint: paint }, lap);
    const geometry = buildKerbGeometry(curve, 5, 0, 2000, { override, paint })!;
    const color = geometry.getAttribute("color");
    const seen = new Set(Array.from({ length: color.count }, (_, i) => [color.getX(i), color.getY(i), color.getZ(i)].map((v) => Math.round(v * 9)).join()));
    expect(seen.size).toBe(3);
    expect([0, 1, 2].map((k) => color.getComponent(0, k))).toEqual([1, 1, 1]);
  });
  test("a band is one colour from end to end, however many blocks long", () => {
    const curve = ring(400);
    const lap = curve.getLength();
    const paint = { blocks: ["#ffffff", "#000000"] as [string, string], wedgeM: 5, bands: { plus: [[lap / 2 - 40, lap / 2 + 40, "#ff0000"]] as [number, number, string][], minus: [] } };
    const override = kerbOverrides({ ...edits([{ id: "p1", s: 0.5, lengthM: 60, kerbPlusM: 1.5 }]), kerbs: "surveyed", kerbPaint: paint }, lap);
    const color = buildKerbGeometry(curve, 5, 0, 2000, { automatic: false, override, paint })!.getAttribute("color");
    expect(Array.from({ length: color.count }, (_, i) => color.getY(i)).every((green) => green === 0)).toBe(true);
  });

  test("behind a sill the blocks take what is left of the kerb's width", () => {
    const curve = ring(400);
    const lap = curve.getLength();
    const paint = (width: number) => ({
      blocks: ["#ff0000", "#ff0000"] as [string, string], wedgeM: 5,
      sill: { stripes: [{ widthM: width, color: "#0000ff" }], plus: [[0, lap]] as [number, number][], minus: [] },
    });
    const areas = (width: number) => {
      const override = kerbOverrides({ ...edits([{ id: "p1", s: 0.5, lengthM: 60, kerbPlusM: 1.5 }]), kerbs: "surveyed", kerbPaint: paint(width) }, lap);
      const geometry = buildKerbGeometry(curve, 5, 0, 2000, { automatic: false, override, paint: paint(width) })!;
      const [position, color] = [geometry.getAttribute("position"), geometry.getAttribute("color")];
      const sum = { red: 0, blue: 0 };
      for (let i = 0; i < position.count; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(position, i + k));
        sum[color.getX(i) ? "red" : "blue"] += b.sub(a).cross(c.sub(a)).length() / 2;
      }
      return sum;
    };
    const { red, blue } = areas(0.5);
    expect(red / blue).toBeGreaterThan(1.7);
    expect(red / blue).toBeLessThan(2.1);
    expect(areas(5).red).toBe(0);
  });
});
