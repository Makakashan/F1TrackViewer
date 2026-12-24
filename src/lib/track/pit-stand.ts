import * as THREE from "three";

/**
 * A team's pit wall stand: a desk with two monitors and an intercom panel to a place, and the
 * crew on stools at it. What a place has: mclaren.com, "Who sits on McLaren's pit wall?".
 */
export const STAND = { lengthM: 6.6, depthM: 2.2, floorM: 0.35, deskM: 1.25 };
const PLACES = 6;
const DESK_DEPTH_M = 0.7;
/** Monitors stand on necks over the desk; the crew look over them. */
const MONITOR = { widthM: 0.41, gapM: 0.03, fromM: 0.08, toM: 0.35, setM: 0.3, thickM: 0.05, bezelM: 0.02 };
/** Lines of timing on a screen: how far across each runs, and its colour. */
const LINES: [number, string][] = [[0.9, "#f2f4f7"], [0.55, "#ffd23c"], [0.75, "#4be07a"], [0.4, "#d05cff"], [0.65, "#f2f4f7"]];
/** Brighter than white paint: a screen gives its own light, and the room over the garages has little. */
const GLOW = 2.2;

const DARK = new THREE.Color("#17181b");
const CASE = new THREE.Color("#6a7077");
const VENT = new THREE.Color("#33373c");
const DISPLAY = new THREE.Color("#123a63").multiplyScalar(GLOW);
const LINE_COLORS = LINES.map(([, hex]) => new THREE.Color(hex).multiplyScalar(GLOW));
const SKIN = [new THREE.Color("#c99a7c"), new THREE.Color("#8a5a3f"), new THREE.Color("#e0b596")];
const TROUSERS = new THREE.Color("#23262c");

export interface StandTools {
  at(atM: number, offset: number, lift: number): THREE.Vector3;
  /** Across the lap, away from the road. */
  out(atM: number): THREE.Vector3;
  quad(corners: THREE.Vector3[], color: THREE.Color, facing: THREE.Vector3): void;
  box(atM: number, lengthM: number, one: number, other: number, bottom: number, top: number, color: THREE.Color): void;
}

export function buildStand(
  { at, out, quad, box }: StandTools,
  place: {
    /** Its middle along the lap, and the desk's front off the centreline. */
    midM: number;
    frontM: number;
    /** From the desk's front to the crew, across the lap: 1 or -1. */
    inward: number;
    /** The floor under it. */
    floorM: number;
  },
  body: THREE.Color,
  accent: THREE.Color,
) {
  const { midM, frontM, inward, floorM } = place;
  const desk = floorM + STAND.deskM - STAND.floorM;
  const facing = out(midM).multiplyScalar(inward);
  /** A box by how far behind the desk's front it starts and ends. */
  const part = (m: number, lengthM: number, one: number, other: number, bottom: number, top: number, color: THREE.Color) =>
    box(m, lengthM, frontM + inward * one, frontM + inward * other, bottom, top, color);

  part(midM, STAND.lengthM, 0, 0.08, floorM, desk - 0.06, body);
  part(midM, STAND.lengthM, -0.02, 0.1, desk - 0.24, desk - 0.18, accent);
  part(midM, STAND.lengthM, -0.02, DESK_DEPTH_M, desk - 0.06, desk, DARK);

  const pitch = (STAND.lengthM - 0.6) / PLACES;
  for (let i = 0; i < PLACES; i++) {
    const m = midM + (i + 0.5 - PLACES / 2) * pitch;

    for (const way of [-1, 1]) {
      const centre = m + way * (MONITOR.widthM + MONITOR.gapM) * 0.5;
      const [bottom, top] = [desk + MONITOR.fromM, desk + MONITOR.toM];
      const back = MONITOR.setM + MONITOR.thickM;
      part(centre, 0.05, MONITOR.setM - 0.04, MONITOR.setM, desk, top - 0.08, DARK);
      part(centre, 0.2, MONITOR.setM - 0.1, MONITOR.setM + 0.08, desk, desk + 0.015, DARK);
      part(centre, MONITOR.widthM, MONITOR.setM, back, bottom, top, CASE);
      // The bulge its works sit in, on the side the lane sees.
      part(centre, MONITOR.widthM * 0.5, MONITOR.setM - 0.03, MONITOR.setM, bottom + 0.07, top - 0.07, VENT);

      const half = MONITOR.widthM / 2 - MONITOR.bezelM;
      const lit = (m0: number, m1: number, y0: number, y1: number, proudM: number, color: THREE.Color) => {
        const o = frontM + inward * (back + proudM);
        quad([at(m0, o, y0), at(m1, o, y0), at(m1, o, y1), at(m0, o, y1)], color, facing);
      };
      const [low, high] = [bottom + MONITOR.bezelM, top - MONITOR.bezelM];
      lit(centre - half, centre + half, low, high, 0.004, DISPLAY);
      const row = (high - low) / (LINES.length + 0.5);
      for (let k = 0; k < LINES.length; k++) {
        const line = (k + i) % LINES.length;
        const y = high - (k + 0.9) * row;
        const from = centre - half * 0.92;
        lit(from, from + half * 1.84 * LINES[line][0], y, y + row * 0.45, 0.01, LINE_COLORS[line]);
      }
    }
    part(m, 0.26, 0.46, 0.6, desk, desk + 0.05, CASE);

    // The stool, and whoever is on it: leaning on the desk, headset on.
    const seat = floorM + 0.62;
    part(m, 0.07, 1.06, 1.13, floorM, seat, DARK);
    part(m, 0.36, 0.92, 1.28, seat, seat + 0.07, accent);
    const hips = seat + 0.07;
    const shoulders = hips + 0.52;
    part(m, 0.34, 0.72, 1.2, hips, hips + 0.14, TROUSERS);
    part(m, 0.32, 0.72, 0.86, floorM + 0.12, hips, TROUSERS);
    part(m, 0.42, 0.96, 1.18, hips + 0.1, shoulders, body);
    for (const way of [-1, 1]) part(m + way * 0.24, 0.1, 0.62, 1.12, shoulders - 0.2, shoulders - 0.08, body);
    const chin = shoulders + 0.05;
    const skin = SKIN[(i * 2 + Math.round(Math.abs(midM))) % SKIN.length];
    part(m, 0.1, 1.02, 1.12, shoulders, chin, skin);
    part(m, 0.17, 0.97, 1.17, chin, chin + 0.2, skin);
    part(m, 0.185, 0.96, 1.18, chin + 0.16, chin + 0.25, DARK);
    part(m, 0.26, 1.03, 1.12, chin + 0.05, chin + 0.15, DARK);
  }
}
