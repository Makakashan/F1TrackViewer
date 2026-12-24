/** What the viewer is told of the lap: how high it runs, and where it is under a roof. */

import type { HeightField } from "./heightfield";
import type { ScenePlane } from "./plane";
import type { VaultedRuns } from "./gallery";

/**
 * Index spans of the centreline that run underground, so the runtime skips drawing
 * the ribbon there instead of fighting the depth buffer.
 */
export function buriedSpans(
  plane: ScenePlane,
  field: HeightField,
  vaults: VaultedRuns,
): [number, number][] {
  // Walk the 3 m profile, not the drawn centreline: its sparse tunnel vertices left
  // 51 m of ribbon inside the hill.
  const points = field.trackProfile.coords;
  if (points.length < 2) return [];

  // Fractions of lap length, not vertex count; vertex spacing varies by who drew it.
  const distances = [0];
  for (let i = 1; i < points.length; i++) {
    distances.push(
      distances[i - 1] +
        Math.hypot(
          plane.x(points[i][0]) - plane.x(points[i - 1][0]),
          plane.z(points[i][1]) - plane.z(points[i - 1][1]),
        ),
    );
  }
  const last = points.length - 1;
  const closed = points[0][0] === points[last][0] && points[0][1] === points[last][1];
  const total = closed
    ? distances[last]
    : distances[last] +
      Math.hypot(
        plane.x(points[0][0]) - plane.x(points[last][0]),
        plane.z(points[0][1]) - plane.z(points[last][1]),
      );
  if (total <= 0) return [];

  // Hide the ribbon exactly where the vault covers the road. The tag and raw cover
  // both hid it while the car was still in the open.
  const spans: [number, number][] = [];
  let start = -1;
  for (let i = 0; i < points.length; i++) {
    const covered = vaults.covers(points[i][0], points[i][1]);
    if (covered && start < 0) start = i;
    if (!covered && start >= 0) {
      spans.push([distances[start] / total, distances[i - 1] / total]);
      start = -1;
    }
  }
  if (start >= 0) spans.push([distances[start] / total, distances[last] / total]);
  return spans;
}

/**
 * The track's height along its centreline, one value per vertex. The runtime still
 * builds the ribbon and needs to know where the ground ended up.
 */
export function trackElevations(field: HeightField, coords: [number, number][], plane: ScenePlane): number[] {
  const points = coords.slice();
  const first = points[0];
  const last = points[points.length - 1];
  if (first && last && first[0] === last[0] && first[1] === last[1]) points.pop();

  // Read the field's own track profile, not the ground: in a tunnel the ground
  // is the hill overhead, and the profile is the only thing that knows where
  // the road runs between the mouths.
  const profile = field.trackProfile;
  return points.map(([lon, lat]) => {
    const x = plane.x(lon);
    const z = plane.z(lat);
    let best = 0;
    let bestDistance = Infinity;
    for (let i = 0; i < profile.coords.length; i++) {
      const distance =
        (plane.x(profile.coords[i][0]) - x) ** 2 + (plane.z(profile.coords[i][1]) - z) ** 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = profile.elevations[i];
      }
    }
    return Number.parseFloat(best.toFixed(2));
  });
}
