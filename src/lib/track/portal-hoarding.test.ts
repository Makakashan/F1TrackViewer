import { describe, expect, test } from "bun:test";
import * as THREE from "three";
import { buildPortalHoarding, PORTAL } from "@/lib/track/portal-hoarding";

describe("portal hoarding", () => {
  test("stands on two legs at its ends and leaves the road between them open", () => {
    const geometry = buildPortalHoarding(-14, 7, (across, over, along) => new THREE.Vector3(across, over, along));
    const points = geometry.getAttribute("position");
    const low = Array.from({ length: points.count }, (_, i) => [points.getX(i), points.getY(i)]).filter(([, over]) => over < PORTAL.bottomM);
    expect(Math.min(...low.map(([across]) => across))).toBe(-14);
    expect(Math.max(...low.map(([across]) => across))).toBe(7);
    const inwardM = PORTAL.legM + 1e-4;
    expect(low.every(([across]) => across <= -14 + inwardM || across >= 7 - inwardM)).toBe(true);
  });
});
