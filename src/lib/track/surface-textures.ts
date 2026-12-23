import * as THREE from "three";

/** Tiling textures for race-view surfaces, drawn on a canvas so nothing ships in `public/`. */

/** One asphalt tile, in metres. */
export const ASPHALT_TILE_M = 7;
/** One tile of fence wire, in metres. */
export const FENCE_TILE_M = 0.5;
/** One tile of a tyre wall is one tyre along it. */
export const TYRE_M = 0.65;
/** Where the tyre tile keeps each face, as fractions of its height: from, to. */
export const TYRE_TILE = { stack: [0.01, 0.32], belt: [0.34, 0.65], top: [0.67, 0.99] } as const;

/** A fixed sequence, so the texture is the same on every load. */
function sequence(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** How much of the material's colour the tile lets through, on average. */
export const ASPHALT_TILE_TONE = 0.77;

/** Near-white with wear patches and aggregate speckle; the material colour sets the tone. */
export function createAsphaltTexture(size = 512): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#e4e4e4";
  ctx.fillRect(0, 0, size, size);

  const random = sequence(1929);
  // Broad patches are what the eye still reads from a helicopter; drawn nine
  // times over so the tile wraps without a seam.
  for (let i = 0; i < 46; i++) {
    const x = random() * size;
    const y = random() * size;
    const r = size * (0.06 + random() * 0.22);
    const tone = random() < 0.55 ? "0,0,0" : "255,255,255";
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, `rgba(${tone},0.045)`);
    gradient.addColorStop(1, `rgba(${tone},0)`);
    ctx.fillStyle = gradient;
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        ctx.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
      }
    }
  }

  const image = ctx.getImageData(0, 0, size, size);
  const data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    const grain = (random() - 0.5) * 24;
    data[i] += grain;
    data[i + 1] += grain;
    data[i + 2] += grain;
  }
  ctx.putImageData(image, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

let shared: Record<"asphalt" | "fence" | "tyres" | "daylight", THREE.CanvasTexture> | null = null;

/**
 * One set for the page, never disposed. Small tiles cost less to keep than
 * to rebuild, and a texture freed by the development double mount before its
 * first draw left the road black.
 */
export function surfaceTextures(anisotropy: number) {
  shared ??= { asphalt: createAsphaltTexture(), fence: createFenceTexture(), tyres: createTyreTexture(), daylight: createDaylightMatcap() };
  for (const texture of Object.values(shared)) texture.anisotropy = anisotropy;
  return shared;
}

/** Diamond wire on transparent; mipmapped down, it becomes the veil a fence is from far away. */
export function createFenceTexture(size = 64): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.strokeStyle = "rgba(52,56,61,1)";
  ctx.lineWidth = 2;
  const step = size / 2;
  for (let k = -size; k <= size * 2; k += step) {
    ctx.beginPath();
    ctx.moveTo(k, 0);
    ctx.lineTo(k + size, size);
    ctx.moveTo(k, size);
    ctx.lineTo(k + size, 0);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** The three faces of a tyre wall, one above another: rings from above, the belted front, the bare stack. */
export function createTyreTexture(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size * 3;
  const ctx = canvas.getContext("2d")!;
  const gap = "#2e3034";
  const rubber = "#696c72";
  ctx.fillStyle = gap;
  ctx.fillRect(0, 0, size, size * 3);

  const ring = (radius: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, radius * size, 0, Math.PI * 2);
    ctx.fill();
  };
  ring(0.49, rubber);
  ring(0.4, "#858990");
  ring(0.3, rubber);
  ring(0.24, "#1d1e21");

  const TYRES = 5;
  const height = size / TYRES;
  for (const face of [1, 2]) {
    for (let i = 0; i < TYRES; i++) {
      const y = face * size + i * height;
      const shade = ctx.createLinearGradient(0, 0, size, 0);
      shade.addColorStop(0, gap);
      shade.addColorStop(0.3, rubber);
      shade.addColorStop(0.7, rubber);
      shade.addColorStop(1, gap);
      ctx.fillStyle = shade;
      ctx.fillRect(0, y + 1, size, height - 3);
    }
  }
  // The belt leaves the top and the bottom tyre showing.
  ctx.fillStyle = "#53565c";
  ctx.fillRect(0, size + height * 0.7, size, size - height * 1.4);
  ctx.fillStyle = "#8d9198";
  for (const y of [1.3, 3.7]) ctx.fillRect(size * 0.46, size + height * y - 4, 8, 8);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Plain daylight as a matcap: the map's coloured lamps turned grey steel purple. */
export function createDaylightMatcap(size = 64): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const sky = ctx.createLinearGradient(0, 0, 0, size);
  sky.addColorStop(0, "#ffffff");
  sky.addColorStop(0.45, "#e4e4e4");
  sky.addColorStop(0.6, "#c6c6c6");
  sky.addColorStop(1, "#8f8f8f");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
