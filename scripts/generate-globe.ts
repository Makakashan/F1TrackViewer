/**
 * Builds the globe's Earth maps from NASA public-domain sources:
 *   earth-day.jpg    Blue Marble Next Generation, July 2004 — land colour.
 *   earth-relief.png R = land elevation (GEBCO 2008), G = land mask.
 *   earth-depth.webp  how deep the sea is (GEBCO 2008).
 *   earth-lights.webp the lights of towns (Black Marble 2016).
 *   globe-looks.webp  the three looks of the globe as little Earths, for the settings.
 * Downloads are cached in .cache/globe/; pass --refresh to fetch them again.
 */
import { existsSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

const ROOT = join(import.meta.dir, "..");
const CACHE = join(ROOT, ".cache", "globe");
const OUT = join(ROOT, "public", "textures", "earth");
const WIDTH = 4096;
const HEIGHT = WIDTH / 2;
/** The Black Marble's red at which bare ground ends and a town begins. */
const LIGHTS_FLOOR = 40;

const SOURCES = {
  day: "https://eoimages.gsfc.nasa.gov/images/imagerecords/74000/74092/world.200407.3x5400x2700.jpg",
  elevation:
    "https://eoimages.gsfc.nasa.gov/images/imagerecords/73000/73934/gebco_08_rev_elev_21600x10800.png",
  // Land is pure white in the bathymetry map, which makes it the coastline.
  bathymetry:
    "https://eoimages.gsfc.nasa.gov/images/imagerecords/73000/73963/gebco_08_rev_bath_21600x10800.png",
  // NASA's own server gives it only at 279 MB; this is the same picture, in the public domain too.
  lights:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/af/BlackMarble20161km.jpg/3840px-BlackMarble20161km.jpg",
};

/** A little Earth's size, and the size it is drawn at to be shrunk from. */
const LOOK_PX = 144;
const LOOK_DRAWN = 432;
/** What they are turned to: the Mediterranean, where the globe opens. */
const LOOK_AT = { lat: 38, lon: 16 };

interface Ground {
  land: number;
  height: number;
  depth: number;
  town: number;
  rgb: number[];
}

/** Night, day and graphite side by side, in the colours of the globe's own shader. */
function drawLooks(groundAt: (lat: number, lon: number) => Ground): Buffer {
  const out = Buffer.alloc(LOOK_DRAWN * LOOK_DRAWN * 3 * 4);
  const [sin0, cos0] = [Math.sin, Math.cos].map((f) => f((LOOK_AT.lat * Math.PI) / 180));
  const mix = (a: number[], b: number[], t: number) => a.map((v, k) => v + (b[k] - v) * t);
  for (let py = 0; py < LOOK_DRAWN; py++) {
    for (let px = 0; px < LOOK_DRAWN; px++) {
      const x = ((px + 0.5) / LOOK_DRAWN) * 2 - 1;
      const y = 1 - ((py + 0.5) / LOOK_DRAWN) * 2;
      const r2 = x * x + y * y;
      if (r2 > 1) continue;
      const z = Math.sqrt(1 - r2);
      const lat = (Math.asin(z * sin0 + y * cos0) * 180) / Math.PI;
      const lon = LOOK_AT.lon + (Math.atan2(x, z * cos0 - y * sin0) * 180) / Math.PI;
      const { land, height, depth, town, rgb } = groundAt(lat, lon);
      const luma = rgb[0] * 0.21 + rgb[1] * 0.72 + rgb[2] * 0.07;
      const light = Math.max(0, x * -0.5 + y * 0.6 + z * 0.62);
      const limb = (1 - z) ** 2.6;
      const night = mix(mix([24, 54, 84], [12, 30, 52], depth), rgb.map((v) => 14 + v * 0.42), land);
      const day = mix(mix([48, 124, 146], [22, 62, 100], depth ** 0.6), rgb.map((v) => Math.min(255, v * 1.35)), land);
      const grey = mix([22, 22, 24], Array(3).fill(74 + luma * 0.22 + height * 70), land);
      [
        mix(mix(night.map((v) => v * (0.55 + light * 0.7)), [255, 190, 104], Math.min(1, town * land * 1.4)), [120, 178, 255], limb * (0.25 + light)),
        mix(day.map((v) => v * (0.4 + light * 0.75)), [150, 196, 255], limb * 0.8),
        mix(grey.map((v) => v * (0.45 + light * 0.75)), [190, 190, 194], limb * (0.15 + light * 0.7)),
      ].forEach((pixel, look) => {
        const i = (py * LOOK_DRAWN * 3 + look * LOOK_DRAWN + px) * 4;
        for (let k = 0; k < 3; k++) out[i + k] = Math.min(255, pixel[k]);
        out[i + 3] = 255;
      });
    }
  }
  return out;
}

async function cached(url: string) {
  const file = join(CACHE, url.slice(url.lastIndexOf("/") + 1));
  if (existsSync(file)) return file;
  console.log(`fetch ${url}`);
  const response = await fetch(url, { headers: { "User-Agent": "circuit-bake/1.0" } });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  await writeFile(file, new Uint8Array(await response.arrayBuffer()));
  return file;
}

async function grey(file: string) {
  const { data } = await sharp(file, { limitInputPixels: false })
    .extractChannel(0)
    .resize(WIDTH, HEIGHT, { kernel: "lanczos3" })
    .raw()
    .toBuffer({ resolveWithObject: true });
  return data;
}

async function main() {
  if (process.argv.includes("--refresh")) await rm(CACHE, { recursive: true, force: true });
  await mkdir(CACHE, { recursive: true });
  await mkdir(OUT, { recursive: true });

  const day = await cached(SOURCES.day);
  const elevationFile = await cached(SOURCES.elevation);
  const bathymetryFile = await cached(SOURCES.bathymetry);
  const lights = await grey(await cached(SOURCES.lights));

  await sharp(day)
    .resize(WIDTH, HEIGHT, { kernel: "lanczos3" })
    .jpeg({ quality: 86, mozjpeg: true })
    .toFile(join(OUT, "earth-day.jpg"));

  // Threshold at full resolution so the coast keeps its shape, then let the resize antialias it.
  const { data: bath, info } = await sharp(bathymetryFile, { limitInputPixels: false })
    .extractChannel(0)
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (let i = 0; i < bath.length; i++) bath[i] = bath[i] === 255 ? 255 : 0;
  // A one-channel raw buffer comes back from resize as three; keep the first.
  const mask = await sharp(bath, { raw: { width: info.width, height: info.height, channels: 1 } })
    .resize(WIDTH, HEIGHT, { kernel: "lanczos3" })
    .extractChannel(0)
    .raw()
    .toBuffer();
  const elevation = await grey(elevationFile);
  const sea = await grey(bathymetryFile);

  const relief = Buffer.alloc(WIDTH * HEIGHT * 3);
  for (let i = 0; i < WIDTH * HEIGHT; i++) {
    relief[i * 3] = elevation[i];
    relief[i * 3 + 1] = mask[i];
  }
  await sharp(relief, { raw: { width: WIDTH, height: HEIGHT, channels: 3 } })
    .png({ compressionLevel: 9 })
    .toFile(join(OUT, "earth-relief.png"));

  // Soft to look at, so a quarter of the relief's size and a lossy file are enough for the sea.
  const depth = sea.map((value, i) => (mask[i] > 127 ? 0 : 255 - value));
  const towns = lights.map((value) => Math.max(0, value - LIGHTS_FLOOR) * (255 / (255 - LIGHTS_FLOOR)));
  const raw = { raw: { width: WIDTH, height: HEIGHT, channels: 1 as const } };
  await sharp(depth, raw).resize(1024).webp({ quality: 80 }).toFile(join(OUT, "earth-depth.webp"));
  await sharp(towns, raw).resize(3072).webp({ quality: 72 }).toFile(join(OUT, "earth-lights.webp"));

  const colour = await sharp(join(OUT, "earth-day.jpg")).raw().toBuffer();
  const frames = drawLooks((lat, lon) => {
    const i = Math.min(HEIGHT - 1, Math.floor(((90 - lat) / 180) * HEIGHT)) * WIDTH + (Math.floor(((lon + 540) / 360) * WIDTH) % WIDTH);
    return { land: mask[i] / 255, height: elevation[i] / 255, depth: depth[i] / 255, town: towns[i] / 255, rgb: [colour[i * 3], colour[i * 3 + 1], colour[i * 3 + 2]] };
  });
  await sharp(frames, { raw: { width: LOOK_DRAWN * 3, height: LOOK_DRAWN, channels: 4 } })
    .resize(LOOK_PX * 3, LOOK_PX)
    .webp({ quality: 86 })
    .toFile(join(OUT, "globe-looks.webp"));

  console.log(`wrote the Earth's maps to ${OUT}`);
}

await main();
