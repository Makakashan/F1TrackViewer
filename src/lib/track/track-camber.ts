/** The road's height across itself: how a banked corner, a crown or a ditch lies against the centreline. */

import * as THREE from "three";

export interface TrackCamber {
  /** Offset of the first column, and between two: metres to the right of travel. */
  fromM: number;
  stepM: number;
  /** Height over the centreline's own, one row a station, evenly round the lap from the line's first point. */
  rises: number[][];
}

/** At a place `s` of the lap and `offsetM` to its right. Past the last column its height carries on. */
export function riseAt({ fromM, stepM, rises }: TrackCamber, s: number, offsetM: number): number {
  const row = (((s % 1) + 1) % 1) * rises.length;
  const [r, along] = [Math.floor(row) % rises.length, row - Math.floor(row)];
  const last = rises[0].length - 1;
  const column = Math.min(last, Math.max(0, (offsetM - fromM) / stepM));
  const c = Math.min(last - 1, Math.floor(column));
  const share = column - c;
  const at = (station: number[]) => station[c] + (station[c + 1] - station[c]) * share;
  return at(rises[r]) * (1 - along) + at(rises[(r + 1) % rises.length]) * along;
}

export interface LapPlace {
  /** Share of the lap. */
  s: number;
  /** Metres to the right of travel. */
  offsetM: number;
  /** The way right, as x and z. */
  right: [number, number];
}

/** How far off the line a point still belongs to the lap. */
const REACH_M = 40;
const CELL_M = 10;
/** Short enough that a chord of the tightest hairpin is a centimetre off its bend. */
const SEGMENT_M = 1;

/**
 * Finds where on the lap a point of the scene lies: null past `REACH_M`. `line` is closed, its first point
 * not repeated, and its points stand closer than a cell. */
export function buildLapIndex(line: [number, number][]): (x: number, z: number) => LapPlace | null {
  const alongM = [0];
  for (let i = 1; i <= line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i - 1], line[i % line.length]];
    alongM.push(alongM[i - 1] + Math.hypot(bx - ax, bz - az));
  }
  const lapM = alongM[line.length];
  const cells = new Map<string, number[]>();
  const cellOf = (x: number, z: number) => [Math.floor(x / CELL_M), Math.floor(z / CELL_M)];
  line.forEach(([x, z], i) => {
    const [cx, cz] = cellOf(x, z);
    const key = `${cx},${cz}`;
    const held = cells.get(key);
    if (held) held.push(i);
    else cells.set(key, [i]);
  });
  return (x, z) => {
    const [cx, cz] = cellOf(x, z);
    let [nearest, best] = [-1, REACH_M ** 2];
    // Ring by ring outwards, until no cell further out can hold a nearer one.
    for (let ring = 0; ring <= REACH_M / CELL_M && best > ((ring - 1) * CELL_M) ** 2; ring++) {
      for (let dx = -ring; dx <= ring; dx++) {
        const isEnd = Math.abs(dx) === ring;
        for (let dz = -ring; dz <= ring; dz += isEnd ? 1 : 2 * ring) {
          for (const i of cells.get(`${cx + dx},${cz + dz}`) ?? []) {
            const d = (line[i][0] - x) ** 2 + (line[i][1] - z) ** 2;
            if (d < best) [nearest, best] = [i, d];
          }
        }
      }
    }
    if (nearest < 0) return null;
    // The nearest point is an end of the nearest segment, or as good as.
    const on = (i: number) => {
      const from = (i + line.length) % line.length;
      const [[ax, az], [bx, bz]] = [line[from], line[(from + 1) % line.length]];
      const [ux, uz] = [bx - ax, bz - az];
      const lengthM = Math.hypot(ux, uz) || 1;
      const t = Math.min(1, Math.max(0, ((x - ax) * ux + (z - az) * uz) / lengthM ** 2));
      const right: [number, number] = [-uz / lengthM, ux / lengthM];
      const [ox, oz] = [x - ax - ux * t, z - az - uz * t];
      const side = ox * right[0] + oz * right[1];
      const away = Math.hypot(ox, oz);
      return { away, place: { s: (alongM[from] + t * lengthM) / lapM, offsetM: side < 0 ? -away : away, right } };
    };
    const [before, after] = [on(nearest - 1), on(nearest)];
    return before.away < after.away ? before.place : after.place;
  };
}

/** The line as points close enough for `buildLapIndex` to follow its bends. */
export function lineOf(curve: THREE.Curve<THREE.Vector3>): [number, number][] {
  const count = Math.round(curve.getLength() / SEGMENT_M);
  return Array.from({ length: count }, (_, i) => {
    const { x, z } = curve.getPointAt(i / count);
    return [x, z];
  });
}

/** Lays what was built level across the road onto its camber, and turns its light with it. */
export type CamberLay = (geometry: THREE.BufferGeometry | null) => void;

/** Over this the slope across is read for the light. */
const SLOPE_SPAN_M = 1;

export function buildCamberLay(curve: THREE.Curve<THREE.Vector3>, camber: TrackCamber): CamberLay {
  const placeOf = buildLapIndex(lineOf(curve));
  return (geometry) => {
    if (!geometry) return;
    const position = geometry.getAttribute("position");
    const normal = geometry.getAttribute("normal");
    for (let i = 0; i < position.count; i++) {
      const place = placeOf(position.getX(i), position.getZ(i));
      if (!place) continue;
      const { s, offsetM, right } = place;
      position.setY(i, position.getY(i) + riseAt(camber, s, offsetM));
      if (!normal) continue;
      const slope = (riseAt(camber, s, offsetM + SLOPE_SPAN_M / 2) - riseAt(camber, s, offsetM - SLOPE_SPAN_M / 2)) / SLOPE_SPAN_M;
      const [nx, ny, nz] = [normal.getX(i) - right[0] * slope * normal.getY(i), normal.getY(i), normal.getZ(i) - right[1] * slope * normal.getY(i)];
      const length = Math.hypot(nx, ny, nz) || 1;
      normal.setXYZ(i, nx / length, ny / length, nz / length);
    }
    position.needsUpdate = true;
    if (normal) normal.needsUpdate = true;
  };
}
