/**
 * How far each texel's centre is from the edge of what is drawn, positive inside. A picture
 * blurs its edges between texels; a distance runs straight across them, so the viewer can
 * cut the edge sharp at any zoom. Measured from the shapes themselves, not from a raster.
 */

export interface Point {
  x: number;
  z: number;
}

export class DistanceField {
  readonly values: Float32Array;

  constructor(
    readonly width: number,
    readonly height: number,
    private readonly origin: Point,
    private readonly texelM: number,
    /** Distances are exact this far each side of an edge, and flat beyond. */
    readonly rangeM: number,
  ) {
    this.values = new Float32Array(width * height).fill(-rangeM);
  }

  /** Visit the texels within `reach` metres of the segment. `side` is above 0 on its left. */
  private near(a: Point, b: Point, reach: number, visit: (i: number, distance: number, t: number, side: number) => void) {
    const column = (x: number) => (x - this.origin.x) / this.texelM - 0.5;
    const row = (z: number) => (z - this.origin.z) / this.texelM - 0.5;
    const x0 = Math.max(0, Math.ceil(column(Math.min(a.x, b.x) - reach)));
    const x1 = Math.min(this.width - 1, Math.floor(column(Math.max(a.x, b.x) + reach)));
    const z0 = Math.max(0, Math.ceil(row(Math.min(a.z, b.z) - reach)));
    const z1 = Math.min(this.height - 1, Math.floor(row(Math.max(a.z, b.z) + reach)));
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const square = dx * dx + dz * dz;
    for (let r = z0; r <= z1; r++) {
      const pz = this.origin.z + (r + 0.5) * this.texelM - a.z;
      for (let c = x0; c <= x1; c++) {
        const px = this.origin.x + (c + 0.5) * this.texelM - a.x;
        const t = square > 0 ? Math.min(1, Math.max(0, (px * dx + pz * dz) / square)) : 0;
        const distance = Math.hypot(px - t * dx, pz - t * dz);
        // z points south, so left of the way is where this comes out positive.
        if (distance <= reach) visit(r * this.width + c, distance, t, pz * -dx + px * dz);
      }
    }
  }

  private raise(i: number, distance: number) {
    this.values[i] = Math.max(this.values[i], Math.min(this.rangeM, distance));
  }

  /** A road of one width. */
  line(points: Point[], widthM: number) {
    for (let k = 1; k < points.length; k++) {
      this.near(points[k - 1], points[k], widthM / 2 + this.rangeM, (i, distance) =>
        this.raise(i, widthM / 2 - distance),
      );
    }
  }

  /** Ground beside a closed line, reaching a different distance at each of its points. */
  beside(loop: Point[], reach: number[], side: 1 | -1) {
    for (let k = 0; k < loop.length; k++) {
      const next = (k + 1) % loop.length;
      if (reach[k] <= 0 && reach[next] <= 0) continue;
      const furthest = Math.max(reach[k], reach[next]) + this.rangeM;
      this.near(loop[k], loop[next], furthest, (i, distance, t, left) => {
        if (left * side >= 0) this.raise(i, reach[k] + (reach[next] - reach[k]) * t - distance);
      });
    }
  }

  /** The polygon's own distances, for `add` and `cut`. */
  private polygon(points: Point[]): Float32Array {
    const edge = new Float32Array(this.values.length).fill(this.rangeM);
    for (let k = 0; k < points.length; k++) {
      this.near(points[k], points[(k + 1) % points.length], this.rangeM, (i, distance) => {
        edge[i] = Math.min(edge[i], distance);
      });
    }
    for (let r = 0; r < this.height; r++) {
      const z = this.origin.z + (r + 0.5) * this.texelM;
      const crossings: number[] = [];
      for (let k = 0; k < points.length; k++) {
        const [a, b] = [points[k], points[(k + 1) % points.length]];
        if (a.z > z !== b.z > z) crossings.push(a.x + ((z - a.z) / (b.z - a.z)) * (b.x - a.x));
      }
      crossings.sort((a, b) => a - b);
      let passed = 0;
      for (let c = 0; c < this.width; c++) {
        const x = this.origin.x + (c + 0.5) * this.texelM;
        while (passed < crossings.length && crossings[passed] <= x) passed++;
        if (passed % 2 === 0) edge[r * this.width + c] *= -1;
      }
    }
    return edge;
  }

  add(points: Point[]) {
    this.polygon(points).forEach((distance, i) => this.raise(i, distance));
  }

  cut(points: Point[]) {
    this.polygon(points).forEach((distance, i) => {
      this.values[i] = Math.min(this.values[i], -distance);
    });
  }
}
