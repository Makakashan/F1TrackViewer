"use client";

import { useEffect, useState } from "react";

export interface CircuitFacts {
  /** The lap drawn in a 100 by 60 box. */
  path: string;
  /** Metres. */
  length: number;
  opened: number;
  firstgp: number;
}

const cache = new Map<string, Promise<CircuitFacts | null>>();

function load(id: string): Promise<CircuitFacts | null> {
  let pending = cache.get(id);
  if (!pending) {
    pending = fetch(`/circuits/${id}.geojson`)
      .then((res) => res.json())
      .then((geojson) => {
        const { geometry, properties } = geojson.features[0];
        const { length, opened, firstgp } = properties;
        return { path: outlinePath(geometry.coordinates), length, opened, firstgp };
      })
      .catch(() => null);
    cache.set(id, pending);
  }
  return pending;
}

function outlinePath(coords: [number, number][]): string {
  const squash = Math.cos((coords[0][1] * Math.PI) / 180);
  const points = coords.map(([lon, lat]) => [lon * squash, -lat]);
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const width = Math.max(...xs) - minX;
  const height = Math.max(...ys) - minY;
  const scale = Math.min(92 / width, 52 / height);
  const ox = (100 - width * scale) / 2;
  const oy = (60 - height * scale) / 2;
  return points.map(([x, y], i) => `${i ? "L" : "M"}${(ox + (x - minX) * scale).toFixed(2)} ${(oy + (y - minY) * scale).toFixed(2)}`).join("");
}

/** A circuit's shape and numbers, once they are here. */
export function useCircuitFacts(id: string | null): CircuitFacts | null {
  const [loaded, setLoaded] = useState<{ id: string; facts: CircuitFacts | null } | null>(null);
  useEffect(() => {
    if (!id) return;
    let live = true;
    void load(id).then((facts) => live && setLoaded({ id, facts }));
    return () => {
      live = false;
    };
  }, [id]);
  return loaded && loaded.id === id ? loaded.facts : null;
}

/** The lap as a line, in the colour of the text round it unless `className` gives the stroke. */
export function CircuitOutline({ id, width = 1.5, className = "stroke-current" }: { id: string; width?: number; className?: string }) {
  const path = useCircuitFacts(id)?.path;
  return (
    <svg viewBox="0 0 100 60" className="h-full w-full" aria-hidden>
      {path && <path d={path} fill="none" strokeWidth={width} strokeLinejoin="round" vectorEffect="non-scaling-stroke" className={className} />}
    </svg>
  );
}
