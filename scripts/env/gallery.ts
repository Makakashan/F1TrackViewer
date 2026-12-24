/** The tunnel the lap drives through: a flat-roofed gallery, and the room the hill and the town leave it. */

import { Color } from "three";
import type { HeightField } from "./heightfield";
import { addFlatQuad, createMesh, type Mesh } from "./mesh";
import type { ScenePlane } from "./plane";
import type { TunnelMask } from "./tunnels";

/** What somebody read off a map or a photograph. Left and right are the centreline's own. */
export interface GallerySurvey {
  /** Where the road goes in and where it comes out, in the centreline's order. */
  mouths: [[number, number], [number, number]];
  /** Centreline to either wall. */
  leftM: number;
  rightM: number;
  /** The side that is a row of columns with daylight between them, and a footway along it. */
  open?: "left" | "right";
  note?: string;
}

/** Where nobody measured: wider than any road, closed on both sides. */
const DEFAULT_HALF_M = 7;

const CEILING_M = 4.6;
/** The roof's own thickness, where nothing stands on it. */
const ROOF_M = 0.7;
/** The hill is taken away wherever it is not at least this far over the ceiling. */
const COVER_M = 0.8;
/** Least cover for a mouth nobody placed, and how far one is moved into the hill to find more. */
const LEAST_COVER_M = 3.7;
const SEEK_M = 30;
/** How far in the hill may take to close over the roof. */
const CUT_MAX_M = 45;
/** Half a cell of the finest ground, and a little: a cell is dropped by its centre. */
const CELL_MARGIN_M = 2.5;
/** The road's own ribbon lies over the floor. */
const FLOOR_DROP_M = 0.08;
/** Nothing in here is longer than this, so that it follows a bend. */
const STEP_M = 6;

/** The town's edge over a mouth may stand this far out of it. */
export const MOUTH_FRONT_M = 3;
const WALL_M = 1;
/** Bands up the closed wall, and the seams between its tiled panels. */
const TILE = { bottomM: 0.9, middleM: 2.2, topM: 3.5, panelM: 3, seamM: 0.1 };
const LAMP = { everyM: 6, lengthM: 1.3, bottomM: 3.6, heightM: 0.16, depthM: 0.35 };
const COLUMN = { everyM: 6, sizeM: 0.7, parapetM: 1, beamM: 3.8 };
const FOOTWAY = { widthM: 2.9, raiseM: 0.16 };
const CEILING_BAY_M = 8;
/** The slab's edge over each mouth. */
const LINTEL = { frontM: MOUTH_FRONT_M + 0.2, depthM: 3, heightM: 1.9 };
/** Beyond the walls, over the ground a dropped cell leaves open: solid beside the closed one, a floor by the columns. */
const PIER_M = 4;

const linear = (hex: string) => new Color(hex).toArray() as [number, number, number];
const ASPHALT = linear("#4c4b49");
const CONCRETE = linear("#4d4943");
const DARK_CONCRETE = linear("#35322e");
const PALE_CONCRETE = linear("#8d877d");
const TILES = linear("#847a67");
const SEAM = linear("#34322f");

export interface VaultedRuns {
  /** Profile-index runs under a roof, mouth to mouth. */
  runs: number[][];
  /** True at a centreline sample under the roof: the burn-in's hold-back. */
  covers(lon: number, lat: number): boolean;
  /** True anywhere round a covered sample. The tag runs on past the mouths, where the road is in the open. */
  under(lon: number, lat: number): boolean;
  stats: { taggedSamples: number; vaultedSamples: number; cutM: number };
}

/**
 * Which part of the tagged tunnel is under a roof: between the surveyed mouths, or else
 * wherever the hill is high enough over the road.
 */
export function vaultedRuns(
  field: HeightField,
  plane: ScenePlane,
  tunnels: TunnelMask,
  survey?: GallerySurvey,
): VaultedRuns {
  const { coords, elevations } = field.trackProfile;
  const at = coords.map(([lon, lat]) => ({ x: plane.x(lon), z: plane.z(lat) }));
  let cutM = 0;
  const runs: number[][] = [];

  if (survey) {
    const [from, to] = survey.mouths.map(([lon, lat]) => {
      const away = at.map(({ x, z }) => Math.hypot(x - plane.x(lon), z - plane.z(lat)));
      return away.indexOf(Math.min(...away));
    });
    runs.push(Array.from({ length: to - from + 1 }, (_, i) => from + i));
  } else {
    const coverAt = (i: number) => field.heightAt(coords[i][0], coords[i][1]) - elevations[i];
    let run: number[] = [];
    const close = () => {
      const seek = (step: 1 | -1) => {
        let sought = 0;
        while (run.length > 2 && sought < SEEK_M && !(coverAt(run.at(step > 0 ? 0 : -1)!) >= CEILING_M + COVER_M)) {
          const [a, b] = step > 0 ? [run[0], run[1]] : [run[run.length - 1], run[run.length - 2]];
          sought += Math.hypot(at[a].x - at[b].x, at[a].z - at[b].z);
          if (step > 0) run.shift();
          else run.pop();
        }
        cutM += sought;
      };
      seek(1);
      seek(-1);
      if (run.length > 2) runs.push(run);
      run = [];
    };
    for (let i = 0; i < coords.length; i++) {
      if (tunnels.buried(coords[i][0], coords[i][1]) && coverAt(i) >= LEAST_COVER_M) run.push(i);
      else close();
    }
    close();
  }

  // Keyed on the sample itself. Both passes densify the same centreline with
  // the same step, so the profile is the same array of points either time.
  const covered = new Set<string>();
  for (const run of runs) for (const i of run) covered.add(`${coords[i][0]},${coords[i][1]}`);
  const tagged = coords
    .filter(([lon, lat]) => tunnels.buried(lon, lat))
    .map(([lon, lat]) => ({ x: plane.x(lon), z: plane.z(lat), isCovered: covered.has(`${lon},${lat}`) }));
  return {
    runs,
    covers: (lon, lat) => covered.has(`${lon},${lat}`),
    under: (lon, lat) => {
      if (!covered.size || !tunnels.buried(lon, lat)) return false;
      const [x, z] = [plane.x(lon), plane.z(lat)];
      let [nearest, isCovered] = [Infinity, false];
      for (const sample of tagged) {
        const away = Math.hypot(sample.x - x, sample.z - z);
        if (away < nearest) [nearest, isCovered] = [away, sample.isCovered];
      }
      return isCovered;
    },
    stats: { taggedSamples: tagged.length, vaultedSamples: covered.size, cutM: Math.round(cutM) },
  };
}

/** One roofed run, as metres along it and across it. */
interface Line {
  lengthM: number;
  leftM: number;
  rightM: number;
  open: -1 | 0 | 1;
  /** Metres from each mouth to where the hill is over the roof for good. */
  cutsM: [number, number];
  /** Level of the road `alongM` in, and the scene point `across` of it to the right and `over` above. */
  point(alongM: number, across: number, over: number): [number, number, number];
  /** Where a scene point is, or null past either end. */
  locate(x: number, z: number): { along: number; across: number; roadY: number } | null;
}

function linesOf(vaults: VaultedRuns, hill: HeightField, plane: ScenePlane, survey?: GallerySurvey): Line[] {
  const { coords, elevations } = hill.trackProfile;
  return vaults.runs.map((run) => {
    const nodes = run.map((i) => ({ x: plane.x(coords[i][0]), y: elevations[i], z: plane.z(coords[i][1]), along: 0, nx: 0, nz: 0 }));
    for (let i = 1; i < nodes.length; i++) {
      nodes[i].along = nodes[i - 1].along + Math.hypot(nodes[i].x - nodes[i - 1].x, nodes[i].z - nodes[i - 1].z);
    }
    for (const [i, node] of nodes.entries()) {
      // Over a few samples either way, or the wall steps where the survey does.
      const a = nodes[Math.max(0, i - 2)];
      const b = nodes[Math.min(nodes.length - 1, i + 2)];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      [node.nx, node.nz] = [-(b.z - a.z) / length, (b.x - a.x) / length];
    }
    const lengthM = nodes[nodes.length - 1].along;
    const frame = (alongM: number) => {
      const ahead = nodes.findIndex((node) => node.along >= alongM);
      const next = ahead < 0 ? nodes.length - 1 : Math.max(1, ahead);
      const [a, b] = [nodes[next - 1], nodes[next]];
      const t = (alongM - a.along) / (b.along - a.along);
      // Past a mouth it runs on straight, square to where it left off.
      const mix = (key: "x" | "y" | "z" | "nx" | "nz", at = t) => a[key] + (b[key] - a[key]) * at;
      const inside = Math.min(1, Math.max(0, t));
      return { x: mix("x"), y: mix("y"), z: mix("z"), nx: mix("nx", inside), nz: mix("nz", inside) };
    };
    const leftM = survey?.leftM ?? DEFAULT_HALF_M;
    const rightM = survey?.rightM ?? DEFAULT_HALF_M;
    const point: Line["point"] = (alongM, across, over) => {
      const at = frame(alongM);
      return [at.x + at.nx * across, at.y + over, at.z + at.nz * across];
    };
    const coverAt = (alongM: number) =>
      Math.min(...[-leftM * 0.6, 0, rightM].map((across) => {
        const [x, y, z] = point(alongM, across, 0);
        const ground = hill.heightAt(plane.lon(x), plane.lat(z));
        return Number.isNaN(ground) ? -Infinity : ground - y;
      }));
    const cutFrom = (mouth: number, into: 1 | -1) => {
      let cut = 0;
      for (let m = 0; m <= Math.min(CUT_MAX_M, lengthM / 2); m += 2) {
        if (coverAt(mouth + into * m) < CEILING_M + COVER_M + 1) cut = m + 2;
      }
      return cut + CELL_MARGIN_M;
    };
    return {
      lengthM,
      leftM,
      rightM,
      open: survey?.open === "left" ? -1 : survey?.open === "right" ? 1 : 0,
      cutsM: [cutFrom(0, 1), cutFrom(lengthM, -1)],
      point,
      locate: (x, z) => {
        let best: { along: number; across: number; roadY: number } | null = null;
        let bestAway = Infinity;
        for (let i = 1; i < nodes.length; i++) {
          const [a, b] = [nodes[i - 1], nodes[i]];
          const [dx, dz] = [b.x - a.x, b.z - a.z];
          const lengthSq = dx * dx + dz * dz;
          const t = ((x - a.x) * dx + (z - a.z) * dz) / lengthSq;
          if ((t < 0 && i === 1) || (t > 1 && i === nodes.length - 1)) continue;
          const c = Math.min(1, Math.max(0, t));
          const away = Math.hypot(x - a.x - dx * c, z - a.z - dz * c);
          if (away >= bestAway) continue;
          bestAway = away;
          best = {
            along: a.along + (b.along - a.along) * c,
            across: Math.sign((x - a.x) * -dz + (z - a.z) * dx) * away,
            roadY: a.y + (b.y - a.y) * c,
          };
        }
        return best;
      },
    };
  });
}

/** The box at a mouth that belongs to the gallery: a building goes round it, and over it from `floorY` up. */
export interface GalleryCut {
  x: number;
  z: number;
  ux: number;
  uz: number;
  leftM: number;
  rightM: number;
  backM: number;
  floorY: number;
}

export interface GalleryHollow {
  /** Whether ground as low as `groundY` would come through the roof there, and is left out. */
  at(x: number, z: number, groundY: number): boolean;
  /** Whether a point of the centreline is under the roof. */
  over(x: number, z: number): boolean;
  /** Level a wall may come down to there: the roof's over the road, nothing (NaN) anywhere else. */
  roofAt(x: number, z: number): number;
  cuts: GalleryCut[];
}

export function galleryHollow(
  vaults: VaultedRuns,
  hill: HeightField,
  plane: ScenePlane,
  survey?: GallerySurvey,
): GalleryHollow {
  const lines = linesOf(vaults, hill, plane, survey);
  const boxes = lines.map((line) => {
    const reach = Math.max(line.leftM, line.rightM) + CELL_MARGIN_M;
    const marks = Array.from({ length: 20 }, (_, i) => line.point((line.lengthM * i) / 19, 0, 0));
    const [xs, zs] = [marks.map(([x]) => x), marks.map(([, , z]) => z)];
    const pad = reach + line.lengthM / 19;
    return { minX: Math.min(...xs) - pad, maxX: Math.max(...xs) + pad, minZ: Math.min(...zs) - pad, maxZ: Math.max(...zs) + pad };
  });
  return {
    at: (x, z, groundY) =>
      lines.some((line, i) => {
        const box = boxes[i];
        if (x < box.minX || x > box.maxX || z < box.minZ || z > box.maxZ) return false;
        const found = line.locate(x, z);
        if (!found || found.across < -line.leftM - CELL_MARGIN_M || found.across > line.rightM + CELL_MARGIN_M) return false;
        return !(groundY >= found.roadY + CEILING_M + ROOF_M);
      }),
    roofAt: (x, z) => {
      for (const [i, line] of lines.entries()) {
        const box = boxes[i];
        if (x < box.minX || x > box.maxX || z < box.minZ || z > box.maxZ) continue;
        const found = line.locate(x, z);
        if (found && found.across >= -line.leftM - WALL_M && found.across <= line.rightM + WALL_M) return found.roadY + CEILING_M + 0.1;
      }
      return Number.NaN;
    },
    over: (x, z) => vaults.under(plane.lon(x), plane.lat(z)),
    cuts: lines.flatMap((line) =>
      ([[0, 1], [line.lengthM, -1]] as const).map(([mouth, into], end) => {
        const [x, y, z] = line.point(mouth, 0, 0);
        const [bx, , bz] = line.point(mouth + into * line.cutsM[end], 0, 0);
        const length = Math.hypot(bx - x, bz - z);
        const [left, right] = into > 0 ? [line.leftM, line.rightM] : [line.rightM, line.leftM];
        return {
          x,
          z,
          ux: (bx - x) / length,
          uz: (bz - z) / length,
          leftM: left + WALL_M,
          rightM: right + WALL_M,
          backM: length,
          floorY: y + CEILING_M + 0.1,
        };
      }),
    ),
  };
}

export function bakeGallery(
  vaults: VaultedRuns,
  hill: HeightField,
  plane: ScenePlane,
  survey?: GallerySurvey,
): { shell: Mesh; lamps: Mesh } {
  const shell = createMesh();
  const lamps = createMesh();
  shell.tone = 1;

  for (const line of linesOf(vaults, hill, plane, survey)) {
    const { lengthM, point } = line;

    /** A face running along the line, between two points of its section. Up a wall it looks right, across a ceiling down. */
    const face = (mesh: Mesh, m0: number, m1: number, a: [number, number], b: [number, number]) => {
      const steps = Math.max(1, Math.ceil((m1 - m0) / STEP_M));
      for (let i = 0; i < steps; i++) {
        const [f, g] = [m0 + ((m1 - m0) * i) / steps, m0 + ((m1 - m0) * (i + 1)) / steps];
        addFlatQuad(mesh, ...point(f, ...a), ...point(g, ...a), ...point(g, ...b), ...point(f, ...b));
      }
    };
    /** The same wall up either side, looking in at the road from `sign`'s side. */
    const inward = (mesh: Mesh, sign: number, m0: number, m1: number, across: number, y0: number, y1: number) =>
      face(mesh, m0, m1, [sign * across, sign > 0 ? y1 : y0], [sign * across, sign > 0 ? y0 : y1]);
    const box = (mesh: Mesh, m0: number, m1: number, o0: number, o1: number, y0: number, y1: number) => {
      const [left, right] = [Math.min(o0, o1), Math.max(o0, o1)];
      face(mesh, m0, m1, [left, y0], [right, y0]);
      face(mesh, m0, m1, [right, y1], [left, y1]);
      face(mesh, m0, m1, [right, y0], [right, y1]);
      face(mesh, m0, m1, [left, y1], [left, y0]);
      addFlatQuad(mesh, ...point(m0, left, y0), ...point(m0, right, y0), ...point(m0, right, y1), ...point(m0, left, y1));
      addFlatQuad(mesh, ...point(m1, right, y0), ...point(m1, left, y0), ...point(m1, left, y1), ...point(m1, right, y1));
    };
    /** A paint over each stretch of `everyM`, and a seam at the end of it. */
    const bays = (everyM: number, draw: (m0: number, m1: number, seam: boolean) => void) => {
      const count = Math.round(lengthM / everyM);
      for (let i = 0; i < count; i++) {
        const [m0, m1] = [(lengthM * i) / count, (lengthM * (i + 1)) / count];
        draw(m0, m1 - TILE.seamM, false);
        draw(m1 - TILE.seamM, m1, true);
      }
    };
    const every = (everyM: number, draw: (m: number) => void) => {
      const count = Math.floor(lengthM / everyM);
      for (let i = 0; i < count; i++) draw(((i + 0.5) * lengthM) / count);
    };

    shell.tint = ASPHALT;
    face(shell, 0, lengthM, [line.rightM, -FLOOR_DROP_M], [-line.leftM, -FLOOR_DROP_M]);
    bays(CEILING_BAY_M, (m0, m1, seam) => {
      shell.tint = seam ? DARK_CONCRETE : CONCRETE;
      face(shell, m0, m1, [-line.leftM, CEILING_M], [line.rightM, CEILING_M]);
    });

    for (const sign of [-1, 1] as const) {
      const wallM = sign < 0 ? line.leftM : line.rightM;
      if (sign === line.open) {
        shell.tint = PALE_CONCRETE;
        box(shell, 0, lengthM, sign * (wallM - FOOTWAY.widthM), sign * wallM, -FLOOR_DROP_M, FOOTWAY.raiseM);
        box(shell, 0, lengthM, sign * wallM, sign * (wallM + 0.3), -0.5, COLUMN.parapetM);
        shell.tint = CONCRETE;
        box(shell, 0, lengthM, sign * wallM, sign * (wallM + COLUMN.sizeM), COLUMN.beamM, CEILING_M);
        every(COLUMN.everyM, (m) =>
          box(shell, m - COLUMN.sizeM / 2, m + COLUMN.sizeM / 2, sign * wallM, sign * (wallM + COLUMN.sizeM), COLUMN.parapetM, COLUMN.beamM));
      } else {
        shell.tint = DARK_CONCRETE;
        inward(shell, sign, 0, lengthM, wallM, -FLOOR_DROP_M, TILE.bottomM);
        inward(shell, sign, 0, lengthM, wallM, TILE.topM, CEILING_M);
        bays(TILE.panelM, (m0, m1, seam) => {
          shell.tint = seam ? SEAM : TILES;
          inward(shell, sign, m0, m1, wallM, TILE.bottomM, TILE.middleM);
          inward(shell, sign, m0, m1, wallM, TILE.middleM + TILE.seamM, TILE.topM);
        });
        shell.tint = SEAM;
        inward(shell, sign, 0, lengthM, wallM, TILE.middleM, TILE.middleM + TILE.seamM);
      }
      every(LAMP.everyM, (m) =>
        box(lamps, m - LAMP.lengthM / 2, m + LAMP.lengthM / 2, sign * (wallM - LAMP.depthM), sign * wallM, LAMP.bottomM, LAMP.bottomM + LAMP.heightM));
    }

    // What shows from outside, up to where the hill is over the roof: the slab, its edge and the wall's end.
    for (const [mouth, into, cutM] of [[0, 1, line.cutsM[0]], [lengthM, -1, line.cutsM[1]]] as const) {
      const span = (from: number, to: number): [number, number] =>
        into > 0 ? [mouth + from, mouth + to] : [mouth - to, mouth - from];
      const [left, right] = [-line.leftM - WALL_M, line.rightM + WALL_M];
      shell.tint = PALE_CONCRETE;
      face(shell, ...span(0, cutM), [right, CEILING_M + ROOF_M], [left, CEILING_M + ROOF_M]);
      box(shell, ...span(-LINTEL.frontM, LINTEL.depthM), left, right, CEILING_M, CEILING_M + LINTEL.heightM);
      for (const sign of [-1, 1] as const) {
        const wallM = sign < 0 ? line.leftM : line.rightM;
        if (sign === line.open) {
          box(shell, ...span(-0.3, WALL_M), sign * wallM, sign * (wallM + WALL_M), -0.5, CEILING_M);
          box(shell, ...span(-0.3, cutM), sign * wallM, sign * (wallM + PIER_M), -0.5, 0);
        } else {
          box(shell, ...span(-0.3, cutM), sign * wallM, sign * (wallM + PIER_M), -0.5, CEILING_M);
        }
      }
    }
  }
  // Its lamps light it, not the sky: every face as bright as one that looks up, or the ceiling is black.
  for (let i = 0; i < shell.normals.length; i++) shell.normals[i] = Number(i % 3 === 1);
  shell.colors = shell.albedo;
  return { shell, lamps };
}
