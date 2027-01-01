import * as THREE from "three";

const ROW = 65_536;
const besides = (key: number) => [key - 1, key + 1, key - ROW, key + ROW];
const RIM_CELLS = 2;

/** Heights over the ground plan, for one surface to give way to another. */
export class HeightGrid {
  private readonly cells = new Map<number, number>();

  constructor(readonly cellM: number) {}

  private key(column: number, row: number) {
    return column * ROW + row;
  }

  set(x: number, z: number, y: number, pick: (a: number, b: number) => number) {
    const key = this.key(Math.round(x / this.cellM), Math.round(z / this.cellM));
    const held = this.cells.get(key);
    this.cells.set(key, held === undefined ? y : pick(held, y));
  }

  at(x: number, z: number): number | undefined {
    return this.cells.get(this.key(Math.round(x / this.cellM), Math.round(z / this.cellM)));
  }

  /** What `pick` makes of each cell where the two grids cross, and not where they only lie side by side: there no cell has all its neighbours in both. */
  with(other: HeightGrid, pick: (own: number, others: number) => number): HeightGrid {
    const crossed = new HeightGrid(this.cellM);
    const isShared = (key: number) => this.cells.has(key) && other.cells.has(key);
    for (const [key, y] of this.cells) {
      if (isShared(key) && besides(key).every(isShared)) crossed.cells.set(key, pick(y, other.cells.get(key)!));
    }
    // Out to the rim, which goes the way of what it is the rim of.
    for (let step = 0; step < RIM_CELLS; step++) {
      for (const [key, y] of [...crossed.cells]) {
        for (const beside of besides(key)) if (isShared(beside) && !crossed.cells.has(beside)) crossed.cells.set(beside, y);
      }
    }
    return crossed;
  }

  /** Lets nothing fall away from a height faster than this, for so many metres round it. */
  spread(reachM: number, slope: number) {
    let edge = [...this.cells.keys()];
    for (let step = 0; step < reachM / this.cellM; step++) {
      const next = new Set<number>();
      for (const key of edge) {
        const y = this.cells.get(key)! - slope * this.cellM;
        for (const beside of besides(key)) {
          if ((this.cells.get(beside) ?? 0) >= y) continue;
          this.cells.set(beside, y);
          next.add(beside);
        }
      }
      edge = [...next];
    }
    return this;
  }

  /** Carries every edge outwards, level, by so many metres. */
  widen(reachM: number) {
    let edge = [...this.cells.keys()];
    for (let step = 0; step < reachM / this.cellM; step++) {
      const next: number[] = [];
      for (const key of edge) {
        const y = this.cells.get(key)!;
        for (const beside of besides(key)) {
          if (this.cells.has(beside)) continue;
          this.cells.set(beside, y);
          next.push(beside);
        }
      }
      edge = next;
    }
    return this;
  }
}

const planM = (a: THREE.Vector3, b: THREE.Vector3) => Math.hypot(a.x - b.x, a.z - b.z);
/** How many pieces a triangle is cut into, for one to land in every cell. */
const stepsOver = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, cellM: number) =>
  Math.max(1, Math.ceil(Math.max(planM(a, b), planM(a, c), planM(b, c)) / (cellM * 0.7)));

/** The lowest or the highest a surface lies in each cell, only `within` a box or for its first `vertices` if so asked. */
export function heightsOf(surface: THREE.BufferGeometry, cellM: number, pick: (a: number, b: number) => number, { within, vertices = Infinity }: { within?: THREE.Box3; vertices?: number } = {}): HeightGrid {
  const grid = new HeightGrid(cellM);
  const position = surface.getAttribute("position");
  const index = surface.getIndex();
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const corners = [a, b, c];
  const reach = new THREE.Box3();
  const count = Math.min(vertices, index ? index.count : position.count);
  for (let i = 0; i + 2 < count; i += 3) {
    corners.forEach((corner, k) => corner.fromBufferAttribute(position, index ? index.getX(i + k) : i + k));
    if (within && !within.intersectsBox(reach.setFromPoints(corners))) continue;
    const steps = stepsOver(a, b, c, cellM);
    for (let u = 0; u <= steps; u++) {
      for (let v = 0; v <= steps - u; v++) {
        const [p, q] = [u / steps, v / steps];
        const r = 1 - p - q;
        grid.set(a.x * r + b.x * p + c.x * q, a.z * r + b.z * p + c.z * q, a.y * r + b.y * p + c.y * q, pick);
      }
    }
  }
  return grid;
}

/** A lifted surface comes up to the other this gently, from this far out. */
const RAMP = { slope: 0.04, reachM: 10 };

/** Brings the first `vertices` of a surface, and the paint on them, `clearM` over another where they cross, and up to it from round about. */
export function meetAt(surface: THREE.BufferGeometry, other: THREE.BufferGeometry, cellM: number, clearM: number, vertices: number): (geometry: THREE.BufferGeometry) => void {
  surface.computeBoundingBox();
  const near = surface.boundingBox!.clone().expandByScalar(RAMP.reachM * 2);
  const lifts = heightsOf(surface, cellM, Math.min, { vertices })
    .with(heightsOf(other, cellM, Math.max, { within: near }), (own, top) => top + clearM - own)
    .spread(RAMP.reachM, RAMP.slope);
  return (geometry) => {
    const position = geometry.getAttribute("position");
    for (let i = 0; i < position.count; i++) {
      position.setY(i, position.getY(i) + (lifts.at(position.getX(i), position.getZ(i)) ?? 0));
    }
    position.needsUpdate = true;
  };
}

/** Brings what comes through a floor down under it. What stands `standsM` over it is meant to. */
export function sinkUnder(floor: HeightGrid, geometry: THREE.BufferGeometry, clearM: number, matrix = new THREE.Matrix4(), standsM = Infinity) {
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const back = matrix.clone().invert();
  const [a, b, c, middle, moved] = Array.from({ length: 5 }, () => new THREE.Vector3());
  const place = (i: number, into: THREE.Vector3) => into.fromBufferAttribute(position, i).applyMatrix4(matrix);
  const lower = (i: number, by: number) => {
    place(i, moved).y -= by;
    position.setY(i, moved.applyMatrix4(back).y);
    position.needsUpdate = true;
  };
  /** How far a point is through the floor. */
  const through = (x: number, y: number, z: number) => {
    const level = floor.at(x, z);
    return level === undefined || y > level + standsM ? 0 : Math.max(0, y - level + clearM);
  };

  for (let i = 0; i < position.count; i++) {
    const { x, y, z } = place(i, a);
    const by = through(x, y, z);
    if (by) lower(i, by);
  }
  // A triangle can still rise through it between its corners.
  const count = index ? index.count : position.count;
  const corner = (i: number) => (index ? index.getX(i) : i);
  for (let i = 0; i + 2 < count; i += 3) {
    const corners = [corner(i), corner(i + 1), corner(i + 2)];
    place(corners[0], a);
    place(corners[1], b);
    place(corners[2], c);
    middle.copy(a).add(b).add(c).divideScalar(3);
    if (![a, b, c, middle].some(({ x, z }) => floor.at(x, z) !== undefined)) continue;
    const steps = stepsOver(a, b, c, floor.cellM);
    let by = 0;
    for (let u = 0; u <= steps; u++) {
      for (let v = 0; v <= steps - u; v++) {
        const [p, q] = [u / steps, v / steps];
        const r = 1 - p - q;
        by = Math.max(by, through(a.x * r + b.x * p + c.x * q, a.y * r + b.y * p + c.y * q, a.z * r + b.z * p + c.z * q));
      }
    }
    if (by > 1e-3) for (const k of corners) lower(k, by);
  }
}
