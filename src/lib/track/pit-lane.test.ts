import { describe, expect, test } from "bun:test";
import * as THREE from "three";
import { PIT_LANES } from "@/data/pit-lanes";
import { PIT_ORDER, TEAMS_2025 } from "@/lib/race/f1-teams";
import { besidePitLane, buildPitLaneGeometry, opensToPitLane } from "@/lib/track/pit-lane";

const HALF_WIDTH_M = 7.5;
const RAISE_M = 1;
const pit = PIT_LANES["bh-2002"];
const TEAMS = PIT_ORDER.map(({ name, livery }) => ({ name, ...livery }));

/** A lap big enough that the lane beside it is nearly straight. */
function lap(): THREE.CatmullRomCurve3 {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < 128; i++) {
    const a = (i / 128) * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(a) * 860, 0, Math.sin(a) * 860));
  }
  return new THREE.CatmullRomCurve3(points, true);
}

describe("the pit lane", () => {
  const curve = lap();
  const { surface, solids, boards } = buildPitLaneGeometry(pit, curve, HALF_WIDTH_M, RAISE_M, TEAMS);
  const lapLengthM = curve.getLength();

  test("faces up and lies on the road's level or just over it", () => {
    const normal = surface.getAttribute("normal");
    const position = surface.getAttribute("position");
    for (let i = 0; i < position.count; i++) {
      expect(normal.getY(i)).toBeGreaterThan(0.9);
      expect(position.getY(i)).toBeGreaterThan(RAISE_M - 0.01);
      expect(position.getY(i)).toBeLessThan(RAISE_M + 0.5);
    }
  });

  test("lies as far under the road as it is told to, past the pit wall and nowhere else", () => {
    const sunk = buildPitLaneGeometry({ ...pit, fall: [[-1000, 1.5], [1000, 1.5]] }, curve, HALF_WIDTH_M, RAISE_M, TEAMS).surface.getAttribute("position");
    const level = surface.getAttribute("position");
    const drops = new Map<boolean, number[]>([[true, []], [false, []]]);
    for (let i = 0; i < sunk.count; i++) {
      const offset = Math.abs(Math.hypot(sunk.getX(i), sunk.getZ(i)) - 860) - HALF_WIDTH_M;
      if (offset > 1.9) drops.get(true)!.push(level.getY(i) - sunk.getY(i));
      if (offset < 0.7) drops.get(false)!.push(level.getY(i) - sunk.getY(i));
    }
    expect(Math.min(...drops.get(true)!)).toBeCloseTo(1.5, 3);
    expect(Math.max(...drops.get(false)!)).toBeCloseTo(0, 3);
  });

  test("paints a sponsor's boxes between their two edges, over the lane", () => {
    const boxes = { fromM: 40, toM: 145, nearM: 14, farM: 16.4, pitchM: 10.5, colors: ["#00ff00", "#0000ff"] };
    const painted = buildPitLaneGeometry({ ...pit, boxes }, curve, HALF_WIDTH_M, RAISE_M, TEAMS).surface;
    const [position, color] = [painted.getAttribute("position"), painted.getAttribute("color")];
    for (const channel of [1, 2]) {
      const own = Array.from({ length: position.count }, (_, i) => i).filter((i) => color.array[i * color.itemSize + channel] > 0.99 && color.array[i * color.itemSize] < 0.01);
      expect(own.length).toBeGreaterThan(0);
      for (const i of own) {
        const offset = Math.abs(Math.hypot(position.getX(i), position.getZ(i)) - 860);
        expect(offset).toBeGreaterThan(14);
        expect(offset).toBeLessThan(16.5);
        expect(position.getY(i)).toBeGreaterThan(RAISE_M);
      }
    }
  });

  test("puts nothing standing on the road", () => {
    const position = solids.getAttribute("position");
    for (let i = 0; i < position.count; i++) {
      if (position.getY(i) <= RAISE_M + 0.1) continue;
      const offset = Math.abs(Math.hypot(position.getX(i), position.getZ(i)) - 860);
      expect(offset).toBeGreaterThan(HALF_WIDTH_M);
    }
  });

  test("gives every team its garages, and its name on them and on its stand", () => {
    expect(new Set(PIT_ORDER).size).toBe(TEAMS_2025.length);
    expect(boards.getAttribute("position").count).toBe(PIT_ORDER.length * 3 * 4);
    // The board over the garages faces the road, so its normal points at the middle of the lap's circle or away.
    const position = boards.getAttribute("position");
    const normal = boards.getAttribute("normal");
    const radius = Math.hypot(position.getX(0), position.getZ(0));
    const outward = (normal.getX(0) * position.getX(0) + normal.getZ(0) * position.getZ(0)) / radius;
    expect(Math.sign(outward)).toBe(radius > 860 ? -1 : 1);
  });

  test("lies the other way round where the pits are on the left", () => {
    const mirrored = buildPitLaneGeometry({ ...pit, isLeft: true }, curve, HALF_WIDTH_M, RAISE_M, TEAMS);
    const reach = (geometry: THREE.BufferGeometry) => {
      const position = geometry.getAttribute("position");
      return Math.hypot(position.getX(0), position.getZ(0)) - 860;
    };
    expect(reach(mirrored.boards)).toBeCloseTo(-reach(boards), 1);
    const normal = mirrored.surface.getAttribute("normal");
    for (let i = 0; i < normal.count; i++) expect(normal.getY(i)).toBeGreaterThan(0.9);
    // A name still reads from the side its board faces.
    const [position, facing, uv] = ["position", "normal", "uv"].map((name) => mirrored.boards.getAttribute(name));
    const read = new THREE.Vector3(position.getX(2) - position.getX(0), 0, position.getZ(2) - position.getZ(0));
    const right = new THREE.Vector3(0, 1, 0).cross(new THREE.Vector3(facing.getX(0), 0, facing.getZ(0)));
    expect(read.dot(right) * (uv.getX(2) - uv.getX(0))).toBeGreaterThan(0);
  });

  test("opens at both ends and is walled off between them", () => {
    const at = (m: number) => ((m / lapLengthM) % 1 + 1) % 1;
    expect(opensToPitLane(pit, at(-340), lapLengthM)).toBe(true);
    expect(opensToPitLane(pit, at(360), lapLengthM)).toBe(true);
    expect(opensToPitLane(pit, at(0), lapLengthM)).toBe(false);
    expect(besidePitLane(pit, at(0), lapLengthM)).toBe(true);
    expect(besidePitLane(pit, at(1500), lapLengthM)).toBe(false);
  });
});

describe("a pit lane behind its own building", () => {
  const monaco = PIT_LANES["mc-1929"];
  const curve = lap();
  // A street circuit's road, and its exit road ends against it.
  const roadHalfM = 5;
  const { surface, solids, boards } = buildPitLaneGeometry(monaco, curve, roadHalfM, RAISE_M, TEAMS);

  test("starts its own paving at the road's edge, not over the road", () => {
    const [position, color] = [surface.getAttribute("position"), surface.getAttribute("color")];
    const paving = new THREE.Color(monaco.paving).getHexString();
    let nearest = Infinity;
    for (let i = 0; i < position.count; i++) {
      if (new THREE.Color(color.getX(i), color.getY(i), color.getZ(i)).getHexString() !== paving) continue;
      nearest = Math.min(nearest, Math.abs(Math.hypot(position.getX(i), position.getZ(i)) - 860));
    }
    expect(nearest).toBeCloseTo(roadHalfM, 0);
  });

  test("turns its garages away from the road", () => {
    const position = boards.getAttribute("position");
    const normal = boards.getAttribute("normal");
    const radius = Math.hypot(position.getX(0), position.getZ(0));
    const outward = (normal.getX(0) * position.getX(0) + normal.getZ(0) * position.getZ(0)) / radius;
    expect(Math.sign(outward)).toBe(radius > 860 ? 1 : -1);
  });

  test("puts the teams' stands a floor over their garages, not on the wall", () => {
    const seats = new Set(TEAMS.map((team) => new THREE.Color(team.accent).getHexString()));
    const [position, color] = [solids.getAttribute("position"), solids.getAttribute("color")];
    const upstairs = new Set<string>();
    for (let i = 0; i < position.count; i++) {
      const offset = Math.hypot(position.getX(i), position.getZ(i)) - 860;
      const paint = new THREE.Color(color.getX(i), color.getY(i), color.getZ(i)).getHexString();
      if (!seats.has(paint)) continue;
      if (position.getY(i) > 4.5) upstairs.add(paint);
      // Between the road and the building's back.
      else expect(Math.abs(offset)).toBeGreaterThan(monaco.building!.backM);
    }
    expect(upstairs).toEqual(seats);
  });

  test("turns the lit side of every screen to the crew, away from the lane", () => {
    const [position, normal, color] = ["position", "normal", "color"].map((name) => solids.getAttribute(name));
    let screens = 0;
    for (let i = 0; i < position.count; i++) {
      // Only what gives its own light is brighter than white; the lamps there are white themselves.
      const lit = Math.max(color.getX(i), color.getY(i), color.getZ(i)) > 1 && color.getX(i) !== color.getZ(i);
      if (!lit) continue;
      const outward = normal.getX(i) * position.getX(i) + normal.getZ(i) * position.getZ(i);
      const across = Math.hypot(position.getX(i), position.getZ(i)) - 860;
      expect(Math.sign(outward)).toBe(-Math.sign(across));
      screens++;
    }
    expect(screens).toBeGreaterThan(0);
  });

  test("names every team over its garages and again on its balcony", () => {
    const uv = boards.getAttribute("uv");
    const position = boards.getAttribute("position");
    const rows = (over: boolean) => {
      const found = new Set<number>();
      for (let i = 0; i < uv.count; i++) if (position.getY(i) > 6 === over) found.add(Math.ceil((1 - uv.getY(i)) * TEAMS.length - 1e-3));
      return found.size;
    };
    expect(rows(false)).toBeGreaterThanOrEqual(TEAMS.length);
    expect(rows(true)).toBeGreaterThanOrEqual(TEAMS.length);
  });

  test("has room for every team", () => {
    expect(monaco.garages.rows.reduce((sum, row) => sum + row.teams, 0)).toBe(PIT_ORDER.length);
  });

  test("paves the walk past its rail up to a parapet over the road below", () => {
    const { edge } = monaco.terrace!;
    const [position, atM] = [solids.getAttribute("position"), edge[3][0]];
    const s = ((atM / curve.getLength()) % 1 + 1) % 1;
    const foot = curve.getPointAt(s);
    let [top, bottom] = [-Infinity, Infinity];
    for (let i = 0; i < position.count; i++) {
      const across = Math.hypot(position.getX(i), position.getZ(i)) - Math.hypot(foot.x, foot.z);
      const along = Math.hypot(position.getX(i) - foot.x, position.getZ(i) - foot.z);
      if (along > edge[3][1] + 1 || Math.abs(Math.abs(across) - edge[3][1]) > 0.35) continue;
      top = Math.max(top, position.getY(i));
      bottom = Math.min(bottom, position.getY(i));
    }
    expect(top - bottom).toBeGreaterThan(5);
  });

  test("walls its entry road without standing in the lap", () => {
    const position = solids.getAttribute("position");
    for (let i = 0; i < position.count; i++) {
      if (position.getY(i) <= RAISE_M + 0.1) continue;
      const offset = Math.abs(Math.hypot(position.getX(i), position.getZ(i)) - 860);
      // The gantry's foot across the road and the lap's own wall line are the nearest.
      expect(offset).toBeGreaterThan(roadHalfM - 0.5);
    }
  });

  test("its exit road bends into the lap without a corner", () => {
    const { points } = monaco.exit!;
    const road = new THREE.CatmullRomCurve3(points.map(([m, o]) => new THREE.Vector3(m, 0, o)));
    const turns = Array.from({ length: 60 }, (_, i) =>
      road.getTangentAt(i / 60).angleTo(road.getTangentAt((i + 1) / 60)));
    expect(Math.max(...turns)).toBeLessThan(0.2);
  });
});

describe("a pit lane past open grass", () => {
  const curve = lap();
  const { surface, solids, banks } = buildPitLaneGeometry(PIT_LANES["gb-1948"], curve, HALF_WIDTH_M, RAISE_M, TEAMS);

  test("lies level, with grass between it and the road", () => {
    const position = surface.getAttribute("position");
    const beside = Array.from({ length: position.count }, (_, i) => position.getY(i)).filter((y) => y > RAISE_M - 0.02);
    expect(Math.max(...beside)).toBeLessThan(RAISE_M + 0.35);
    expect(banks!.getAttribute("position").count).toBeGreaterThan(0);
  });

  test("lights its grass as the flat ground is lit", () => {
    const normal = banks!.getAttribute("normal");
    for (let i = 0; i < normal.count; i++) expect(normal.getY(i)).toBe(1);
  });

  test("has garages for every team behind a face that stands at an angle", () => {
    expect(solids.getAttribute("position").count).toBeGreaterThan(0);
    expect(PIT_LANES["gb-1948"].garages.rows.reduce((sum, { teams }) => sum + teams, 0)).toBe(PIT_ORDER.length);
  });
});
