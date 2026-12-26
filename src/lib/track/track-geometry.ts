import * as THREE from "three";
import { distanceToCurveS, sectorArcFraction } from "@/lib/track/track-markers";
import type { SectorDefinition, TrackMarkers } from "@/lib/track/track-markers";

/** Half-width may be a constant (manual slider) or a function of normalized arc position s ∈ [0. */
export type HalfWidth = number | ((s: number) => number);
/** The ribbon's half width a fresh link draws; the bake meets the ground to it. */
export const DEFAULT_HALF_WIDTH_M = 7;
export type TrackColorAt = (s: number, target: THREE.Color) => void;

export function halfWidthAt(halfWidth: HalfWidth, s: number): number {
  return typeof halfWidth === "function" ? halfWidth(s) : halfWidth;
}

/** How much darker the ribbon's side walls are than its driving surface. */
const WALL_SHADE = 0.42;
const SIDE_LEAN_M = 0.4;

/** Where the side wall under a track edge ends. */
export type TrackBottomYAt = (x: number, z: number, topY: number) => number;

/** A road's cross-sections one after another: where each lies, which way it runs and its share of the lap. */
interface Stations {
  points: THREE.Vector3[];
  tangents: THREE.Vector3[];
  arcS: number[];
}

interface Extrusion {
  halfWidth: HalfWidth;
  topRaise: number;
  groundY: number;
  bottomYAt?: TrackBottomYAt;
  colorAt?: TrackColorAt;
  /** The sides' own colour, as a multiple of the road's. Without one they are the road's, in shade. */
  sideColor?: THREE.Color;
  /** Strips the road is cut into lengthwise, for one that is not level across. */
  lanes: number;
}

/** Top surface and side walls down to the ground. Flat-shaded quads. */
function extrude(
  { points, tangents, arcS }: Stations,
  { halfWidth, topRaise, groundY, bottomYAt, colorAt, sideColor, lanes }: Extrusion,
): THREE.BufferGeometry {
  const up = new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3();
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const vertexColor = new THREE.Color();
  const shaded = new THREE.Color();

  const pushV = (x: number, y: number, z: number, shade = 1) => {
    positions.push(x, y, z);
    const color = shade < 1 && sideColor ? sideColor : shaded.copy(vertexColor).multiplyScalar(shade);
    colors.push(color.r, color.g, color.b);
  };

  points.forEach((p, i) => {
    colorAt?.(arcS[i], vertexColor);
    side.crossVectors(tangents[i], up);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    side.normalize();

    const hw = halfWidthAt(halfWidth, arcS[i]);
    const topY = p.y + topRaise;
    const wallTopY = topY - 0.08;
    // Leaning in under the road: ground that falls away right at its edge is a wall in the same plane.
    const foot = sideColor ? Math.max(0, 1 - SIDE_LEAN_M / hw) : 1;
    const at = (share: number) => [p.x + side.x * hw * share, p.z + side.z * hw * share] as const;
    for (let lane = 0; lane <= lanes; lane++) {
      const [x, z] = at(1 - (2 * lane) / lanes);
      pushV(x, topY, z);
    }
    for (const sign of [1, -1]) {
      const [x, z] = at(sign);
      const [footX, footZ] = at(sign * foot);
      pushV(x, wallTopY, z, WALL_SHADE);
      pushV(footX, bottomYAt ? bottomYAt(x, z, topY) : groundY, footZ, WALL_SHADE);
    }
  });

  const normals = new Float32Array(positions.length);
  const [a, ab, ac, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const pushQuad = (...corners: [number, number, number, number]) => {
    const [i1, i2, i3, i4] = corners;
    indices.push(i1, i3, i2, i2, i3, i4);
    a.fromArray(positions, i1 * 3);
    ab.fromArray(positions, i2 * 3).sub(a);
    ac.fromArray(positions, i3 * 3).sub(a);
    n.crossVectors(ab, ac).normalize();
    for (const corner of corners) n.toArray(normals, corner * 3);
  };

  const stride = lanes + 5;
  const [leftTop, leftFoot, rightTop, rightFoot] = [1, 2, 3, 4].map((k) => lanes + k);
  for (let i = 0; i < points.length - 1; i++) {
    const [here, next] = [i * stride, (i + 1) * stride];
    for (let lane = 0; lane < lanes; lane++) pushQuad(here + lane, here + lane + 1, next + lane, next + lane + 1);
    pushQuad(here + leftTop, here + leftFoot, next + leftTop, next + leftFoot);
    pushQuad(next + rightTop, next + rightFoot, here + rightTop, here + rightFoot);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  // Always present: even without a colorAt the walls carry their own shade.
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

/** The whole lap's ribbon. */
export function buildExtrudedTrack(
  curve: THREE.CatmullRomCurve3,
  halfWidth: HalfWidth,
  topRaise: number,
  groundY: number,
  samples: number,
  bottomYAt?: TrackBottomYAt,
  colorAt?: TrackColorAt,
  sideColor?: THREE.Color,
  lanes = 1,
): THREE.BufferGeometry {
  const arcS = Array.from({ length: samples + 1 }, (_, i) => i / samples);
  return extrude(
    { points: curve.getSpacedPoints(samples), tangents: arcS.map((s) => curve.getTangentAt(s)), arcS },
    { halfWidth, topRaise, groundY, bottomYAt, colorAt, sideColor, lanes },
  );
}

/** Build a line-segments geometry tracing both top edges of the ribbon. */
export function buildTrackOutline(
  curve: THREE.CatmullRomCurve3,
  halfWidth: HalfWidth,
  topRaise: number,
  samples: number,
): THREE.BufferGeometry {
  const N = samples;
  const pts = curve.getSpacedPoints(N);
  const tangents: THREE.Vector3[] = [];
  for (let i = 0; i <= N; i++) {
    tangents.push(curve.getTangentAt(i / N));
  }

  const up = new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3();

  const leftPts: number[] = [];
  const rightPts: number[] = [];
  for (let i = 0; i <= N; i++) {
    const p = pts[i];
    const t = tangents[i];
    side.crossVectors(t, up);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    side.normalize();
    const hw = halfWidthAt(halfWidth, i / N);
    const topY = p.y + topRaise;
    leftPts.push(p.x + side.x * hw, topY, p.z + side.z * hw);
    rightPts.push(p.x - side.x * hw, topY, p.z - side.z * hw);
  }

  const positions: number[] = [];
  for (let i = 0; i < N; i++) {
    positions.push(leftPts[i * 3], leftPts[i * 3 + 1], leftPts[i * 3 + 2]);
    positions.push(
      leftPts[(i + 1) * 3],
      leftPts[(i + 1) * 3 + 1],
      leftPts[(i + 1) * 3 + 2],
    );
    positions.push(
      rightPts[i * 3],
      rightPts[i * 3 + 1],
      rightPts[i * 3 + 2],
    );
    positions.push(
      rightPts[(i + 1) * 3],
      rightPts[(i + 1) * 3 + 1],
      rightPts[(i + 1) * 3 + 2],
    );
  }

  const outlineGeo = new THREE.BufferGeometry();
  outlineGeo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  return outlineGeo;
}

// Sector-colored track mesh
function wrap01(value: number): number {
  return ((value % 1) + 1) % 1;
}

/** The ribbon of a single sector. */
export function buildSectorMesh(
  curve: THREE.CatmullRomCurve3,
  sector: SectorDefinition,
  markers: TrackMarkers,
  halfWidth: HalfWidth,
  topRaise: number,
  groundY: number,
  totalSamples: number,
  bottomYAt?: TrackBottomYAt,
  lanes = 1,
): THREE.BufferGeometry {
  const { lapLengthMeters, startFinish, directionSign } = markers;
  const [fromS, toS] = [sector.fromDistance, sector.toDistance].map((distance) =>
    distanceToCurveS(distance, lapLengthMeters, startFinish.s, directionSign),
  );
  const span = sectorArcFraction(fromS, toS, directionSign);
  const count = Math.max(20, Math.round(totalSamples * span));
  const arcS = Array.from({ length: count + 1 }, (_, i) => wrap01(fromS + directionSign * span * (i / count)));
  return extrude(
    { points: arcS.map((s) => curve.getPointAt(s)), tangents: arcS.map((s) => curve.getTangentAt(s)), arcS },
    { halfWidth, topRaise, groundY, bottomYAt, lanes },
  );
}

/** Build a white sector split line — a thin line across the track at a sector boundary distance. */
export function buildSectorSplitLineGeometry(
  curve: THREE.CatmullRomCurve3,
  distance: number,
  markers: TrackMarkers,
  halfWidth: number,
  topRaise: number,
): THREE.BufferGeometry {
  const s = distanceToCurveS(
    distance,
    markers.lapLengthMeters,
    markers.startFinish.s,
    markers.directionSign,
  );

  const center = curve.getPointAt(wrap01(s));
  const tangent = curve.getTangentAt(wrap01(s)).normalize();
  const up = new THREE.Vector3(0, 1, 0);
  const across = new THREE.Vector3().crossVectors(tangent, up);
  if (across.lengthSq() < 1e-6) across.set(1, 0, 0);
  across.normalize();

  const markerLength = halfWidth * 2.15;
  const markerDepth = Math.max(2.0, halfWidth * 0.28);
  const y = center.y + topRaise + 0.09;

  // Two triangles forming a thin white rectangle across the track
  const positions: number[] = [];
  const indices: number[] = [];

  function pushVertex(acrossOffset: number, depthOffset: number) {
    const p = center
      .clone()
      .addScaledVector(across, acrossOffset)
      .addScaledVector(tangent, depthOffset);
    positions.push(p.x, y, p.z);
  }

  pushVertex(-markerLength / 2, -markerDepth / 2); // 0
  pushVertex(markerLength / 2, -markerDepth / 2);  // 1
  pushVertex(-markerLength / 2, markerDepth / 2);   // 2
  pushVertex(markerLength / 2, markerDepth / 2);    // 3

  indices.push(0, 2, 1, 1, 2, 3);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** UVs from the ground plane in tiles of `tileMeters`, so a road texture has no seam along the lap. */
export function addTopDownUv(
  geometry: THREE.BufferGeometry,
  tileMeters: number,
): THREE.BufferGeometry {
  const position = geometry.getAttribute("position");
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    uv[i * 2] = position.getX(i) / tileMeters;
    uv[i * 2 + 1] = position.getZ(i) / tileMeters;
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geometry;
}
