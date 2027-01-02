/** Where to stand so that a whole lap fills the screen, and no more of the country than that takes. */

export interface Spot {
  x: number;
  y: number;
  z: number;
}

export interface Framing {
  position: Spot;
  target: Spot;
}

export interface Lens {
  fovDeg: number;
  /** Of the screen, in pixels. */
  width: number;
  height: number;
  /** What covers its top, in pixels. */
  topPx: number;
}

/** What of the screen the lap leaves free: pixels for the bar below, a share at either side. */
const CLEAR = { bottom: 135, side: 0.05 };
/** Bearings are tried this far apart. */
const TURN_DEG = 10;
/** Seen from behind the side asked for, a lap has to be this much larger to be worth it. */
const WRONG_SIDE = 0.45;

const rad = (degrees: number) => (degrees * Math.PI) / 180;
const dot = (a: Spot, b: Spot) => a.x * b.x + a.y * b.y + a.z * b.z;

/** The nearest the lens can stand on one bearing and see every point, and how large the lap is then, near end and far end alike. Bearings are degrees from north to where it stands. */
function stand(points: Spot[], lens: Lens, bearingDeg: number, elevationDeg: number, isEven: boolean): Framing & { size: number } {
  const [bearing, elevation] = [rad(bearingDeg), rad(elevationDeg)];
  const ahead = { x: -Math.sin(bearing) * Math.cos(elevation), y: -Math.sin(elevation), z: Math.cos(bearing) * Math.cos(elevation) };
  const right = { x: -Math.cos(bearing), y: 0, z: -Math.sin(bearing) };
  const up = { x: -Math.sin(bearing) * Math.sin(elevation), y: Math.cos(elevation), z: Math.cos(bearing) * Math.sin(elevation) };
  const half = Math.tan(rad(lens.fovDeg) / 2);
  const across = half * (lens.width / lens.height) * (1 - 2 * CLEAR.side);
  const [over, under] = [lens.topPx, CLEAR.bottom].map((pixels) => half * (1 - Math.min(0.7, (2 * pixels) / lens.height)));

  // Each side of the view is a plane through the lens; the lap's outermost point to each says how far back it has to be.
  const most = (of: (point: Spot) => number) => points.reduce((max, point) => Math.max(max, of(point)), -Infinity);
  const east = most((p) => dot(p, right) - across * dot(p, ahead));
  const west = most((p) => -dot(p, right) - across * dot(p, ahead));
  const top = most((p) => dot(p, up) - over * dot(p, ahead));
  const foot = most((p) => -dot(p, up) - under * dot(p, ahead));
  const depth = Math.min(-(east + west) / (2 * across), -(top + foot) / (over + under));
  /** Between the two ends of its slack, where what is left free on the screen is the same either side. */
  const middled = (axis: Spot, low: number, high: number, spare: number) => {
    for (let i = 0; i < 24; i++) {
      const at = (low + high) / 2;
      const edge = (way: number) => most((p) => (way * (dot(p, axis) - at)) / (dot(p, ahead) - depth));
      if (edge(1) - edge(-1) > spare) low = at;
      else high = at;
    }
    return (low + high) / 2;
  };
  const side = middled(right, east + across * depth, -west - across * depth, 0);
  const rise = middled(up, top + over * depth, -foot - under * depth, over - under);
  const at = (axis: keyof Spot) => right[axis] * side + up[axis] * rise + ahead[axis] * depth;
  const sizes = points.map((p) => 1 / (dot(p, ahead) - depth));
  const size = isEven ? Math.min(...sizes) ** 2 / Math.max(...sizes) : sizes.reduce((sum, each) => sum + each, 0) / sizes.length;
  const position = { x: at("x"), y: at("y"), z: at("z") };

  // What it turns about lies on the lap's own level, in the middle of the view.
  const level = points.reduce((sum, { y }) => sum + y, 0) / points.length;
  const awayM = (position.y - level) / -ahead.y;
  return { position, target: { x: position.x + ahead.x * awayM, y: level, z: position.z + ahead.z * awayM }, size };
}

/**
 * The lap as large as it goes: of all the bearings the one that shows it largest, rather from the side it is best seen from.
 * From low down the average is all near end, with the rest out of sight behind it: `isEven` goes by the far end, and by how near it comes to the other's size.
 */
export function frameLap(points: Spot[], lens: Lens, { fromDeg, elevationDeg, isEven = false }: { fromDeg: number; elevationDeg: number; isEven?: boolean }): Framing {
  const bearings = Array.from({ length: 360 / TURN_DEG }, (_, i) => fromDeg + i * TURN_DEG);
  const worth = (bearing: number, size: number) => size / (1 + (WRONG_SIDE * (1 - Math.cos(rad(bearing - fromDeg)))) / 2);
  const { position, target } = bearings
    .map((bearing) => ({ bearing, ...stand(points, lens, bearing, elevationDeg, isEven) }))
    .reduce((best, view) => (worth(view.bearing, view.size) > worth(best.bearing, best.size) ? view : best));
  return { position, target };
}
