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
    /** Its other side: a map a whole number of texels each way has none quite square, and over four kilometres that is metres. */
    private readonly downM = texelM,
  ) {
    this.values = new Float32Array(width * height).fill(-rangeM);
  }

  /** Visit the texels within `reach` metres of the segment. */
  private near(a: Point, b: Point, reach: number, visit: (i: number, distance: number) => void) {
    const column = (x: number) => (x - this.origin.x) / this.texelM - 0.5;
    const row = (z: number) => (z - this.origin.z) / this.downM - 0.5;
    const x0 = Math.max(0, Math.ceil(column(Math.min(a.x, b.x) - reach)));
    const x1 = Math.min(this.width - 1, Math.floor(column(Math.max(a.x, b.x) + reach)));
    const z0 = Math.max(0, Math.ceil(row(Math.min(a.z, b.z) - reach)));
    const z1 = Math.min(this.height - 1, Math.floor(row(Math.max(a.z, b.z) + reach)));
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const square = dx * dx + dz * dz;
    for (let r = z0; r <= z1; r++) {
      const pz = this.origin.z + (r + 0.5) * this.downM - a.z;
      for (let c = x0; c <= x1; c++) {
        const px = this.origin.x + (c + 0.5) * this.texelM - a.x;
        const t = square > 0 ? Math.min(1, Math.max(0, (px * dx + pz * dz) / square)) : 0;
        const distance = Math.hypot(px - t * dx, pz - t * dz);
        if (distance <= reach) visit(r * this.width + c, distance);
      }
    }
  }

  private raise(i: number, distance: number) {
    this.values[i] = Math.max(this.values[i], Math.min(this.rangeM, distance));
  }

  /** A road of one width. Its ends are round, to join the next one, unless they are cut square. */
  line(points: Point[], widthM: number, square = { from: false, to: false }) {
    for (let k = 1; k < points.length; k++) {
      const [a, b] = [points[k - 1], points[k]];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      this.near(a, b, widthM / 2 + this.rangeM, (i, distance) => {
        let inside = widthM / 2 - distance;
        if (length > 0 && ((square.from && k === 1) || (square.to && k === points.length - 1))) {
          const x = this.origin.x + ((i % this.width) + 0.5) * this.texelM - a.x;
          const z = this.origin.z + (Math.floor(i / this.width) + 0.5) * this.downM - a.z;
          const along = (x * (b.x - a.x) + z * (b.z - a.z)) / length;
          if (square.from && k === 1) inside = Math.min(inside, along);
          if (square.to && k === points.length - 1) inside = Math.min(inside, length - along);
        }
        this.raise(i, inside);
      });
    }
  }

  /** The shape's own distances, for `add` and `cut`: a ring within a ring is a hole. */
  private shape(rings: Point[][]): Float32Array {
    const edge = new Float32Array(this.values.length).fill(this.rangeM);
    const sides = rings.flatMap((ring) => ring.map((a, k) => [a, ring[(k + 1) % ring.length]]));
    for (const [a, b] of sides) {
      this.near(a, b, this.rangeM, (i, distance) => {
        edge[i] = Math.min(edge[i], distance);
      });
    }
    for (let r = 0; r < this.height; r++) {
      const z = this.origin.z + (r + 0.5) * this.downM;
      const crossings: number[] = [];
      for (const [a, b] of sides) {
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

  add(rings: Point[][]) {
    this.shape(rings).forEach((distance, i) => this.raise(i, distance));
  }

  cut(rings: Point[][]) {
    this.shape(rings).forEach((distance, i) => {
      this.values[i] = Math.min(this.values[i], -distance);
    });
  }
}
