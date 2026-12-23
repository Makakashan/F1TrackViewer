import * as THREE from "three";

/**
 * Painted ground does not end at the edge of the block: past the rim the land runs on
 * in its bare colour and dissolves into haze, and the sky above it is the same haze.
 */

/** Each ring's distance past the rim, as a share of the rim's own distance from the centre. */
const RINGS = [0, 0.04, 0.12, 0.28, 0.6, 1.1, 2, 3.4];
/** Metres from the centre between which the land dissolves. */
const FADE_M = { from: 2600, to: 7200 };
/** The land past the rim levels out over this share, or a hill at the edge would run on as a ridge. */
const LEVEL_BY = 0.6;
/** Height of the far dunes, which is what gives the skyline a line. */
const DUNE_M = 9;

export interface SkyColors {
  haze: string;
  zenith: string;
}

export const SKY: Record<"light" | "dark", SkyColors> = {
  light: { haze: "#D8CDBD", zenith: "#A9BFD3" },
  dark: { haze: "#2F2925", zenith: "#080A11" },
};

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Long low swells; the same circuit always gets the same ones. */
function dunes(x: number, z: number): number {
  return (
    (Math.sin(x / 610 + z / 1130) + Math.sin(z / 470 - x / 890) + 0.5 * Math.sin((x + z) / 270)) / 2.5
  );
}

/** The land past the rim settles to the height of the rim this far either way, seen from the centre. */
const LEVEL_WITHIN_RAD = 0.35;
/** The sea's own rim lies at nought. */
const SEA_M = 0.05;

/**
 * What lies past the rim, grown outward from the block's own wall: the wall's top edge is
 * the rim exactly as the terrain drew it, so the two meet without a seam. Where that edge
 * is the sea's, the sea runs on instead of the land.
 */
export function buildHorizon(
  plinth: THREE.Mesh,
  land: string,
): { land: THREE.BufferGeometry; sea: THREE.BufferGeometry | null } {
  const position = plinth.geometry.getAttribute("position");
  const index = plinth.geometry.getIndex();
  const count = index ? index.count : position.count;
  const corner = (i: number) =>
    new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(plinth.matrixWorld);

  const box = new THREE.Box3().setFromObject(plinth);
  // The wall stands on one flat floor; anything well above it is the rim.
  const isRim = (v: THREE.Vector3) => v.y > box.min.y + 1;
  const rim: [THREE.Vector3, THREE.Vector3][] = [];
  for (let i = 0; i < count; i += 3) {
    const top = [corner(i), corner(i + 1), corner(i + 2)].filter(isRim);
    // Of a wall's two triangles, one has both of its top corners.
    if (top.length === 2) rim.push([top[0], top[1]]);
  }

  const heights = rim.map(([a, b]) => ({ angle: Math.atan2(a.z + b.z, a.x + b.x), y: (a.y + b.y) / 2 }));
  const levels = new Map<string, number>();
  const levelAt = (v: THREE.Vector3) => {
    const key = `${v.x.toFixed(1)},${v.z.toFixed(1)}`;
    let level = levels.get(key);
    if (level === undefined) {
      const angle = Math.atan2(v.z, v.x);
      const near = heights.filter((h) => {
        const apart = Math.abs(h.angle - angle);
        return Math.min(apart, Math.PI * 2 - apart) < LEVEL_WITHIN_RAD;
      });
      level = near.reduce((sum, h) => sum + h.y, 0) / Math.max(1, near.length);
      levels.set(key, level);
    }
    return level;
  };

  const surface = (edges: [THREE.Vector3, THREE.Vector3][], color: THREE.Color, sea: boolean) => {
    const positions: number[] = [];
    const colors: number[] = [];
    const push = (v: THREE.Vector3, ring: number) => {
      const x = v.x * (1 + ring);
      const z = v.z * (1 + ring);
      const away = smooth(Math.min(1, ring / LEVEL_BY));
      positions.push(x, sea ? v.y : v.y + (levelAt(v) + dunes(x, z) * DUNE_M - v.y) * away, z);
      const gone = (Math.hypot(x, z) - FADE_M.from) / (FADE_M.to - FADE_M.from);
      colors.push(color.r, color.g, color.b, 1 - smooth(Math.min(1, Math.max(0, gone))));
    };
    for (const [a, b] of edges) {
      // Wound to face up whichever way round the wall listed its corners.
      const [p, q] = a.z * b.x - a.x * b.z > 0 ? [a, b] : [b, a];
      for (let i = 0; i + 1 < RINGS.length; i++) {
        const [near, far] = [RINGS[i], RINGS[i + 1]];
        push(p, near);
        push(p, far);
        push(q, near);
        push(q, near);
        push(p, far);
        push(q, far);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
    // Lit as flat ground: the swells are a silhouette, and shading them would band the haze.
    geometry.setAttribute(
      "normal",
      new THREE.Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3),
    );
    return geometry;
  };

  const isSea = ([a, b]: [THREE.Vector3, THREE.Vector3]) => Math.max(a.y, b.y) < SEA_M;
  const shore = rim.filter(isSea);
  return {
    land: surface(rim.filter((edge) => !isSea(edge)), new THREE.Color(land), false),
    sea: shore.length ? surface(shore, new THREE.Color("#ffffff"), true) : null,
  };
}

/** Haze to a little above the horizon, sky over it, haze below: what the land dissolves into. */
export function skyTexture({ haze, zenith }: SkyColors): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, zenith);
  gradient.addColorStop(0.3, zenith);
  gradient.addColorStop(0.49, haze);
  gradient.addColorStop(1, haze);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
