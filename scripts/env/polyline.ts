type Point = { x: number; z: number };

/** A way as straight pieces, its near-straight corners left out. */
export function straightened(points: Point[], slackM = 0.6): Point[] {
  if (points.length < 3) return points;
  const [a, b] = [points[0], points[points.length - 1]];
  const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  let [far, at] = [0, 0];
  points.forEach((p, i) => {
    // Cut at its own end, a way that nearly closes would be cut for ever.
    if (i === 0 || i === points.length - 1) return;
    const off = length > 1 ? Math.abs((b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x)) / length : Math.hypot(p.x - a.x, p.z - a.z);
    if (off > far) [far, at] = [off, i];
  });
  return far < slackM ? [a, b] : [...straightened(points.slice(0, at + 1), slackM).slice(0, -1), ...straightened(points.slice(at), slackM)];
}

/** Its pieces: where each starts, how long it is and which way it goes. */
export const pieces = (points: Point[]) => points.slice(1).map((to, i) => {
  const from = points[i];
  const lengthM = Math.hypot(to.x - from.x, to.z - from.z);
  return { from, lengthM, along: { x: (to.x - from.x) / (lengthM || 1), z: (to.z - from.z) / (lengthM || 1) } };
}).filter(({ lengthM }) => lengthM > 0.5);
