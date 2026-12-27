import * as THREE from "three";

/** Metres across the road, over it, and along it. */
export type Place = [number, number, number];
export type PlaceAt = (...place: Place) => THREE.Vector3;

const TUBE_SIDES = 6;

/** Where a leg ends, over the road: sunk, since the ground beside a road lies lower than it. */
export const FOOT_M = -2;

/** Collects the tubes and prisms a structure over the road is made of into one geometry. */
export function gantryParts(at: PlaceAt) {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  return {
    tube(a: Place, b: Place, radius: number) {
      const [start, end] = [at(...a), at(...b)];
      const along = end.clone().sub(start).normalize();
      const u = new THREE.Vector3(0, 1, 0).cross(along);
      if (u.lengthSq() < 1e-6) u.set(1, 0, 0);
      u.normalize();
      const v = along.clone().cross(u);
      const base = positions.length / 3;
      for (let i = 0; i < TUBE_SIDES; i++) {
        const angle = (i / TUBE_SIDES) * Math.PI * 2;
        const out = u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v, Math.sin(angle));
        for (const point of [start, end]) {
          positions.push(...point.clone().addScaledVector(out, radius).toArray());
          normals.push(...out.toArray());
        }
        const [p, q] = [base + i * 2, base + ((i + 1) % TUBE_SIDES) * 2];
        indices.push(p, q, p + 1, p + 1, q, q + 1);
      }
    },

    /** From `a` to `b`, `width` to either side in all, `heightM` up from both. */
    prism(a: Place, b: Place, width: Place, heightM: number) {
      const corner = (end: Place, side: number, over: number) =>
        at(end[0] + (width[0] * side) / 2, end[1] + (width[1] * side) / 2 + over, end[2] + (width[2] * side) / 2);
      const c = [a, b].flatMap((end) => [-1, 1].flatMap((side) => [0, heightM].map((over) => corner(end, side, over))));
      const middle = c.reduce((sum, point) => sum.add(point), new THREE.Vector3()).multiplyScalar(1 / 8);
      for (const face of [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]]) {
        const [p, q, , s] = face.map((i) => c[i]);
        const out = q.clone().sub(p).cross(s.clone().sub(p)).normalize();
        const isOutward = out.dot(p.clone().sub(middle)) > 0;
        if (!isOutward) out.negate();
        const base = positions.length / 3;
        for (const i of face) {
          positions.push(...c[i].toArray());
          normals.push(...out.toArray());
        }
        indices.push(...(isOutward ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((i) => base + i));
      }
    },

    build() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
      geometry.setIndex(indices);
      return geometry;
    },
  };
}

/** Where a banner hangs: both sides of the beam carry one. */
export interface BannerPlace {
  fromM: number;
  toM: number;
  bottomM: number;
  topM: number;
  halfDepthM: number;
}

export function buildBanner({ fromM, toM, bottomM, topM, halfDepthM }: BannerPlace, at: PlaceAt): THREE.BufferGeometry {
  const corners: number[] = [];
  const uvs: number[] = [];
  const faces: number[] = [];
  for (const side of [-1, 1]) {
    for (const isBack of [false, true]) {
      const base = corners.length / 3;
      // Read from the side it faces: its left is the left of whoever drives up to it.
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        const across = side < 0 ? fromM + u * (toM - fromM) : toM - u * (toM - fromM);
        corners.push(...at(across, bottomM + v * (topM - bottomM), side * halfDepthM).toArray());
        // The back is blank cloth: all of it reads one corner of the picture.
        uvs.push(...(isBack ? [0.01, 0.02] : [u, v]));
      }
      faces.push(...(isBack ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]).map((corner) => base + corner));
    }
  }
  const banner = new THREE.BufferGeometry();
  banner.setAttribute("position", new THREE.Float32BufferAttribute(corners, 3));
  banner.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  banner.setIndex(faces);
  banner.computeVertexNormals();
  return banner;
}

export interface BannerPaint {
  text: string;
  cloth: string;
  ink: string;
  /** Height of the capitals, where it was measured. */
  letterM?: number;
  /** A second word on cloth of its own, after a star that stands on the seam. */
  tail?: { text: string; cloth: string; star: string };
}

/** A capital's share of the font size. */
const CAP_HEIGHT = 0.73;

export function paintBanner({ text, cloth, ink, letterM, tail }: BannerPaint, { fromM, toM, bottomM, topM }: BannerPlace): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = Math.round((canvas.width * (topM - bottomM)) / (toM - fromM));
  const { width, height } = canvas;
  const pen = canvas.getContext("2d")!;
  pen.fillStyle = cloth;
  pen.fillRect(0, 0, width, height);
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  const fontPx = letterM ? ((letterM / CAP_HEIGHT) * height) / (topM - bottomM) : Math.min(height, 96) * 0.6;
  pen.font = `800 ${fontPx}px Inter, "Helvetica Neue", Arial, sans-serif`;
  const write = (word: string, middle: number, room: number) => {
    pen.fillStyle = ink;
    pen.fillText(word, middle, height * 0.52, room);
  };
  if (tail) {
    const [seam, end] = [width * 0.56, width * 0.81];
    pen.fillStyle = tail.cloth;
    pen.beginPath();
    pen.moveTo(seam, 0);
    pen.lineTo(end, 0);
    pen.lineTo(end - height * 0.2, height);
    pen.lineTo(seam, height);
    pen.fill();
    write(text, width * 0.34, width * 0.34);
    write(tail.text, (seam + height * 0.5 + end) / 2, width * 0.17);
    pen.beginPath();
    for (let i = 0; i < 10; i++) {
      const [turn, reach] = [(i * Math.PI) / 5, height * (i % 2 ? 0.18 : 0.46)];
      pen.lineTo(seam + Math.sin(turn) * reach, height * 0.52 - Math.cos(turn) * reach);
    }
    pen.closePath();
    pen.fillStyle = tail.star;
    pen.strokeStyle = ink;
    pen.lineWidth = height * 0.03;
    pen.fill();
    pen.stroke();
  } else write(text, width / 2, width * 0.92);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
