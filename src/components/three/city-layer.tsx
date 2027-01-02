"use client";

/** Mounts the baked city, in one piece once all of it is here. */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

import { useSplash } from "@/lib/splash";
import { BAKED_MESH_COLORS, WATER_ROUGHNESS, type BakedMeshKind } from "@/lib/env/diorama-palette";
import { paintBays } from "@/lib/env/bay-paint";
import { paintFacades, paintLights } from "@/lib/env/facade-paint";
import { drapeUv, paintGround, type GroundTextures } from "@/lib/env/ground-paint";
import { buildHorizon, skyTexture } from "@/lib/env/horizon";
import { buildOutskirts, paintOutskirts } from "@/lib/env/outskirts";
import { setLowDetail } from "@/lib/env/near-instances";
import { buildStreetLamps, LAMP_STRIDE } from "@/lib/env/street-lamps";
import { buildTownBoxes } from "@/lib/env/town-boxes";
import { standPastRim, type GroundAt } from "@/lib/env/past-rim";
import { buildPalms, buildSpruces, buildTrees, standTrees, TREE_STRIDE } from "@/lib/env/trees";
import { paintSea, setSeaSky } from "@/lib/env/water";
import { sinkUnder, type HeightGrid } from "@/lib/track/height-grid";
import {
  beyondUrls,
  CITY_BELTS,
  cityBeltUrl,
  groundUrls,
  cityFileUrl,
  type BeyondMap,
  type CityManifest,
  type Daylight,
  type GroundMap,
} from "@/lib/env/city-loader";

export interface CityLayerProps {
  manifest: CityManifest;
  /** The theme the scene is drawn in. The bake ships the light one. */
  resolvedTheme: "light" | "dark";
  /** The sky after sunset. */
  isNight?: boolean;
  onLoaded?: () => void;
  /** The ground's paint, for what lies on it outside the bake. Null once it is gone. */
  onGroundLoaded?: (textures: GroundTextures | null) => void;
  /** How high the land past the block lies, once it is known. */
  onPastRim?: (groundAt: GroundAt | null) => void;
  /** A paved road has its own barrier along it. */
  hideBarrier?: boolean;
  /** Admin only: draw the ground and nothing else, so its shading is its own. */
  terrainOnly?: boolean;
  shadows?: CityShadows;
  /** On a phone: of the town's small things only those by the lap. */
  lowDetail?: boolean;
  /** The level of the pit lane, and of the lap in a plain town: the baked ground keeps under it. */
  roadFloor?: HeightGrid | null;
}

/** Repaint a belt for the theme by mesh name; the GLB carries only the light palette. */
function paintForTheme(group: THREE.Group, theme: "light" | "dark", water?: Daylight) {
  const palette = { ...BAKED_MESH_COLORS[theme], ...(water && { water: water.sea }), ...(water?.lake && { pond: water.lake }) };
  group.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of materials as THREE.MeshStandardMaterial[]) {
      // Painted ground brings its own colour, as a model does, and takes the same dimming.
      const color = palette[material.map ? "model" : (node.name as BakedMeshKind)];
      if (color) material.color?.set(color);
    }
  });
}

async function loadGround(circuitId: string, map: GroundMap): Promise<GroundTextures> {
  const loader = new THREE.TextureLoader();
  const urls = groundUrls(circuitId, map);
  const load = (url?: string) => (url ? loader.loadAsync(url) : undefined);
  const all = (group: string[]) => Promise.all(group.map((url) => loader.loadAsync(url)));
  const [art, detail, lampLight, layers, near] = await Promise.all([load(urls.art), load(urls.detail), load(urls.lampLight), all(urls.layers), all(urls.near)]);
  return { layers, art, detail, lampLight, near };
}

/** Ground, and the roof of a way under the pits; a parapet over this much stands there for good. */
const GROUND_MESHES = new Set(["terrain", "portal", "pier", "park"]);
const ROAD_CLEAR_M = 0.08;
const PARAPET_M = 0.6;

function layUnderRoads(group: THREE.Object3D, floor: HeightGrid) {
  group.updateMatrixWorld(true);
  group.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const name = node.name.replace(/_\d+$/, "");
    if (GROUND_MESHES.has(name)) sinkUnder(floor, node.geometry, ROAD_CLEAR_M, node.matrixWorld, name === "terrain" ? Infinity : PARAPET_M);
  });
}

/** What the paint lies on: the ground, and a road that dives under it. */
const PAINTED_MESHES = new Set(["terrain", "boreRoad"]);

/** Lay the ground's paint over it, straight down. */
function drapeGround(group: THREE.Group, map: GroundMap, textures: GroundTextures) {
  group.updateMatrixWorld(true);
  group.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || !PAINTED_MESHES.has(node.name)) return;
    drapeUv(node.geometry, map, node.matrixWorld);
    paintGround(node.material as THREE.MeshStandardMaterial, map, textures);
  });
}

interface Beyond {
  heights: Int16Array;
  paint: THREE.Texture;
  lamps: THREE.Texture | null;
  nearPaint: THREE.Texture;
  nearRoads: THREE.Texture;
  plots: THREE.Texture | null;
  houses: Int16Array;
  trees: Int16Array | null;
}

async function numbers(url: string): Promise<Int16Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return new Int16Array(await res.arrayBuffer());
}

async function loadBeyond(circuitId: string, beyond: BeyondMap): Promise<Beyond> {
  const urls = beyondUrls(circuitId, beyond);
  const loader = new THREE.TextureLoader();
  const [heights, houses, trees, paint, lamps, nearPaint, nearRoads, plots] = await Promise.all([
    numbers(urls.heights),
    numbers(urls.houses),
    urls.trees ? numbers(urls.trees) : null,
    loader.loadAsync(urls.paint),
    urls.lamps ? loader.loadAsync(urls.lamps) : null,
    loader.loadAsync(urls.nearPaint),
    loader.loadAsync(urls.nearRoads),
    urls.plots ? loader.loadAsync(urls.plots) : null,
  ]);
  paint.colorSpace = THREE.SRGBColorSpace;
  // One channel, or a map this fine is four times the memory.
  nearRoads.format = THREE.RedFormat;
  return { heights, houses, trees, paint, lamps, nearPaint, nearRoads, plots };
}

function disposeBeyond(beyond: Beyond | null) {
  beyond?.paint.dispose();
  beyond?.lamps?.dispose();
  beyond?.nearPaint.dispose();
  beyond?.nearRoads.dispose();
  beyond?.plots?.dispose();
}

/** On painted ground the block has no cut face: the country goes on from where the wall stood. */
function openHorizon(group: THREE.Group, ground: GroundMap, map: BeyondMap, { heights, paint, lamps, nearPaint, nearRoads, plots, houses, trees }: Beyond, lampLight?: THREE.Texture) {
  const plinth = group.getObjectByName("plinth");
  if (!(plinth instanceof THREE.Mesh)) return null;
  const { land, sea, groundAt, meetLight } = buildHorizon(plinth, heights, map);
  const material = new THREE.MeshStandardMaterial({ map: paint, vertexColors: true, transparent: true, roughness: 0.95 });
  paintOutskirts(material, ground, map, nearPaint, nearRoads, lamps, plots && lampLight ? { plots, lampLight } : null);
  const horizon = new THREE.Mesh(land, material);
  horizon.name = "horizon";
  // Over the sea, which runs on under it.
  horizon.renderOrder = 1;
  // Named as the sea is, so it takes the sea's colour in either theme, and as glossy, or the sun
  // whitens the one inside the block alone.
  const water = new THREE.Mesh(
    sea,
    new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: WATER_ROUGHNESS }),
  );
  water.name = "water";
  group.add(water, horizon, ...buildOutskirts(houses, map.outskirts, groundAt));
  if (trees) group.add(...(ground.spruces ? buildSpruces : buildTrees)(standTrees(trees, groundAt), true));
  plinth.removeFromParent();
  plinth.geometry.dispose();
  (plinth.material as THREE.Material).dispose();
  return { meetLight, groundAt };
}

/**
 * Meshes that z-fight with the ground: the ones that lie *on* it, and the
 * plinth's wall, which the seabed's edge meets in its own plane.
 */
const DECAL_MESHES = new Set(["park", "pool", "pond", "pitch", "bays", "plinth"]);

/**
 * `polygonOffset` instead of lifting the geometry: decals sit 0.12 m up, under the
 * depth precision at range, and a real lift would float them up close.
 */
function liftDecals(group: THREE.Group) {
  group.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const name = node.name.replace(/_\d+$/, "");
    // The sea is the other way round: land is held only 0.25 m over it, and a
    // coastal flat like Jeddah's showed the water through it from a distance.
    const sign = DECAL_MESHES.has(name) ? -1 : name === "water" ? 1 : 0;
    if (!sign) return;
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of materials) {
      material.polygonOffset = true;
      material.polygonOffsetFactor = 2 * sign;
      material.polygonOffsetUnits = 4 * sign;
      material.needsUpdate = true;
    }
  });
}

/** A paved road has its own barrier along it; the baked one would stand beside it. */
function setBarrierVisible(group: THREE.Object3D, visible: boolean) {
  group.traverse((node) => {
    if (node instanceof THREE.Mesh && node.name === "barrier") node.visible = visible;
  });
}

/** How much of the city the sun's shadow map knows: phones take shadows and are spared drawing theirs. */
export type CityShadows = "none" | "takes" | "casts";
const SHADOW_CASTERS = new Set(["building", "model"]);
function setShadows(group: THREE.Object3D, shadows: CityShadows) {
  group.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    node.receiveShadow = shadows !== "none";
    node.castShadow = shadows === "casts" && SHADOW_CASTERS.has(node.name.replace(/_\d+$/, ""));
  });
}

/** Everything but the ground off, so a shadow on the terrain is the terrain's own. */
const TERRAIN_TAB_KEEPS = new Set([
  "terrain",
  "water",
  "pier",
  "portal",
  "tunnel",
  "boreRoad",
  "gallery",
  "lamp",
  "plinth",
  "horizon",
]);
function setTerrainOnly(group: THREE.Object3D, only: boolean) {
  group.traverse((node) => {
    // Water, quays, decks and the portal's sleeve are ground: hidden, the tab
    // shows pits the app never has. The loader numbers same-named meshes.
    if (node instanceof THREE.Mesh) {
      const kind = node.name.replace(/_\d+$/, "");
      node.visible = !only || TERRAIN_TAB_KEEPS.has(kind);
    }
  });
}

function disposeGroup(group: THREE.Group) {
  group.traverse((node) => {
    if (!(node instanceof THREE.Mesh || node instanceof THREE.Points)) return;
    if (node instanceof THREE.InstancedMesh) node.dispose();
    if (node instanceof THREE.Points) (node.material as THREE.PointsMaterial).map?.dispose();
    node.geometry.dispose();
    const material = node.material;
    if (Array.isArray(material)) material.forEach((m) => m.dispose());
    else material?.dispose();
  });
}

function disposeGround(ground: GroundTextures | null) {
  // The fields are the country's own picture, and go with it.
  for (const texture of ground ? [...ground.layers, ...ground.near, ground.art, ground.detail, ground.lampLight] : []) texture?.dispose();
}

export default function CityLayer({
  manifest,
  resolvedTheme,
  isNight = false,
  onLoaded,
  onGroundLoaded,
  onPastRim,
  hideBarrier = false,
  terrainOnly = false,
  shadows = "none",
  lowDetail = false,
  roadFloor = null,
}: CityLayerProps) {
  const invalidate = useThree((state) => state.invalidate);
  const gl = useThree((state) => state.gl);
  const get = useThree((state) => state.get);
  const rootRef = useRef<THREE.Group>(null);
  // Read through a ref by the loader: a dependency there would refetch the city on a theme switch.
  const themeRef = useRef(resolvedTheme);
  const hideBarrierRef = useRef(hideBarrier);
  const terrainOnlyRef = useRef(terrainOnly);
  const shadowsRef = useRef(shadows);
  const lowDetailRef = useRef(lowDetail);
  const roadFloorRef = useRef(roadFloor);
  const [error, setError] = useState<string | null>(null);
  const daylight = manifest.ground?.daylight;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const { circuitId, ground: map } = manifest;
    let loaded: THREE.Group[] = [];
    let cancelled = false;
    let ground: GroundTextures | null = null;
    let beyond: Beyond | null = null;

    // Without its pictures the ground is plain, which is no reason to lose the city.
    const orNothing = <T,>(what: string, load: Promise<T> | undefined): Promise<T | null> =>
      (load ?? Promise.resolve(null)).catch((err) => {
        console.warn(`city layer: no ${what}: ${String(err)}`);
        return null;
      });

    (async () => {
      const pictures = Promise.all([
        orNothing("ground map", map && loadGround(circuitId, map)),
        orNothing("country past the block", map?.beyond && loadBeyond(circuitId, map.beyond)),
        orNothing("trees", map?.trees ? numbers(cityFileUrl(circuitId, map.trees)) : undefined),
        orNothing("palms", map?.palms ? numbers(cityFileUrl(circuitId, map.palms)) : undefined),
        orNothing("street lamps", map?.streetLamps ? numbers(cityFileUrl(circuitId, map.streetLamps)) : undefined),
        orNothing("roofs and yards", map?.boxes ? numbers(cityFileUrl(circuitId, map.boxes)) : undefined),
        orNothing("spruces", map?.spruces ? numbers(cityFileUrl(circuitId, map.spruces)) : undefined),
      ]);
      const belts = await Promise.allSettled(
        CITY_BELTS.map(async (belt) => {
          const { scene } = await loader.loadAsync(cityBeltUrl(circuitId, belt));
          scene.name = `city-${belt}`;
          return scene;
        }),
      );
      const [groundTextures, country, trees, palms, streetLamps, boxes, spruces] = await pictures;
      const groups = belts.flatMap((belt) => (belt.status === "fulfilled" ? [belt.value] : []));
      const failed = belts.find((belt) => belt.status === "rejected");
      if (cancelled || failed) {
        groups.forEach(disposeGroup);
        disposeGround(groundTextures);
        disposeBeyond(country);
        if (!cancelled && failed) setError(String(failed.reason));
        return;
      }
      [loaded, ground, beyond] = [groups, groundTextures, country];

      if (ground && map?.beyond?.hasFields) ground.fields = beyond?.paint;
      for (const texture of [...(ground?.layers ?? []), ground?.art, ground?.detail, beyond?.paint, beyond?.lamps, beyond?.nearPaint, beyond?.nearRoads, beyond?.plots]) if (texture) texture.anisotropy = gl.capabilities.getMaxAnisotropy();
      let horizon: ReturnType<typeof openHorizon> = null;
      for (const group of groups) {
        if (roadFloorRef.current) layUnderRoads(group, roadFloorRef.current);
        if (map && ground) drapeGround(group, map, ground);
        if (map?.beyond && beyond) {
          horizon = openHorizon(group, map, map.beyond, beyond, ground?.lampLight) ?? horizon;
          const { beyond: around, daylight } = map;
          const { nearPaint } = beyond;
          group.traverse((node) => {
            if (node instanceof THREE.Mesh && node.name === "water") paintSea(node.material, around.outskirts, nearPaint, daylight);
          });
        }
        group.traverse((node) => {
          if (node instanceof THREE.Mesh && node.name === "building" && node.geometry.hasAttribute("uv")) paintFacades(node.material);
          if (node instanceof THREE.Mesh && node.name.startsWith("model") && node.geometry.hasAttribute("color")) paintLights(node.material);
          if (node instanceof THREE.Mesh && node.name === "bays") paintBays(node.material);
        });
        paintForTheme(group, themeRef.current, map?.daylight);
        liftDecals(group);
        setTerrainOnly(group, terrainOnlyRef.current);
        // After it: the call above turns every mesh back on.
        if (!terrainOnlyRef.current) setBarrierVisible(group, !hideBarrierRef.current);
      }
      const groundAt = (horizon as ReturnType<typeof openHorizon>)?.groundAt ?? null;
      onPastRim?.(groundAt);
      if (trees || palms || spruces || streetLamps || boxes) {
        const group = new THREE.Group().add(...(trees ? buildTrees(standPastRim(trees, TREE_STRIDE, groundAt)) : []), ...(palms ? buildPalms(standPastRim(palms, TREE_STRIDE, groundAt)) : []), ...(spruces ? buildSpruces(spruces) : []), ...(streetLamps ? buildStreetLamps(standPastRim(streetLamps, LAMP_STRIDE, groundAt)) : []), ...(boxes ? [buildTownBoxes(boxes)] : []));
        group.name = "trees";
        paintForTheme(group, themeRef.current);
        setTerrainOnly(group, terrainOnlyRef.current);
        groups.push(group);
      }
      for (const group of groups) {
        setShadows(group, shadowsRef.current);
        setLowDetail(group, lowDetailRef.current);
      }
      // All at once: the sea lies under the whole block, and shows wherever a belt is not in yet.
      root.add(...groups);
      horizon?.meetLight(root.getObjectsByProperty("name", "terrain").filter((node) => node instanceof THREE.Mesh));
      if (ground) onGroundLoaded?.(ground);
      onLoaded?.();
      useSplash.getState().finish();
      // frameloop is "demand": a city that arrives outside a render is a change nothing would otherwise draw.
      invalidate();
    })();

    return () => {
      cancelled = true;
      for (const group of loaded) {
        root.remove(group);
        disposeGroup(group);
      }
      onGroundLoaded?.(null);
      onPastRim?.(null);
      disposeGround(ground);
      disposeBeyond(beyond);
      invalidate();
    };
  }, [manifest, gl, invalidate, onLoaded, onGroundLoaded, onPastRim]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    themeRef.current = resolvedTheme;
    paintForTheme(root, resolvedTheme, daylight);
    invalidate();
  }, [resolvedTheme, daylight, invalidate]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    hideBarrierRef.current = hideBarrier;
    setBarrierVisible(root, !hideBarrier);
    invalidate();
  }, [hideBarrier, invalidate]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    terrainOnlyRef.current = terrainOnly;
    setTerrainOnly(root, terrainOnly);
    if (!terrainOnly) setBarrierVisible(root, !hideBarrierRef.current);
    invalidate();
  }, [terrainOnly, invalidate]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    shadowsRef.current = shadows;
    setShadows(root, shadows);
    invalidate();
  }, [shadows, invalidate]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    lowDetailRef.current = lowDetail;
    setLowDetail(root, lowDetail);
    invalidate();
  }, [lowDetail, invalidate]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    roadFloorRef.current = roadFloor;
    if (roadFloor) layUnderRoads(root, roadFloor);
    invalidate();
  }, [roadFloor, invalidate]);

  const skies = manifest.ground?.sky;
  useLayoutEffect(() => {
    if (!skies) return;
    const colors = skies[isNight ? "dark" : "light"];
    setSeaSky(colors);
    const sky = skyTexture(colors);
    const { scene } = get();
    scene.background = sky;
    invalidate();
    return () => {
      scene.background = null;
      sky.dispose();
      invalidate();
    };
  }, [skies, isNight, get, invalidate]);

  useEffect(() => {
    if (!error) return;
    console.warn(`city layer: ${error}`);
    useSplash.getState().finish();
  }, [error]);

  return <group ref={rootRef} name="city" />;
}
