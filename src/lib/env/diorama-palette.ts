import * as THREE from "three";
/** Color palette for the F1 TV style low-poly diorama. */
export const DIORAMA_COLORS = {
  terrain: "#ECEEF1",
  building: "#F4F6F8",
  buildingSide: "#D5DAE1",
  water: "#1F6D91",
  waterTop: "#28A6D9",
  // The cut face of the block the diorama is carved from: darker than the ground
  // on top, or the sides read as more paper.
  plinth: "#8E949C",
} as const;

/** The mesh kinds the bake writes, one material each. */
export type BakedMeshKind =
  | "terrain"
  | "building"
  | "water"
  | "tunnel"
  | "portal"
  | "pier"
  | "barrier"
  | "prop"
  | "propDark"
  | "model"
  | "pool"
  | "pond"
  | "pitch"
  | "plinth"
  | "boreRoad"
  | "gallery"
  | "lamp"
  | "park"
  | "bays";

/** A sheen, not a mirror: glossier, the sun's glint covers the whole bay from a height. */
export const WATER_ROUGHNESS = 0.6;

/**
 * Baked mesh colours per theme. The light set is in the GLB, the dark set is applied
 * by `city-layer.tsx`. `model` is white because kit houses carry vertex colour.
 */
export const BAKED_MESH_COLORS: Record<"light" | "dark", Record<BakedMeshKind, string>> = {
  light: {
    terrain: DIORAMA_COLORS.terrain,
    // A deck is ground you can walk on, not a wall, so it reads as terrain.
    pier: DIORAMA_COLORS.terrain,
    building: DIORAMA_COLORS.building,
    water: DIORAMA_COLORS.water,
    // Not black: a black bore reads as a hole painted on the hill, because
    // nothing in it changes with depth. Dark enough to stay a tunnel.
    tunnel: "#23272D",
    portal: DIORAMA_COLORS.buildingSide,
    barrier: "#C9CFD6",
    prop: DIORAMA_COLORS.building,
    model: "#FFFFFF",
    pool: DIORAMA_COLORS.waterTop,
    // Still water inland is green with weed.
    pond: "#5F7D62",
    pitch: "#7BA562",
    // Barely green: a quarter of the way from ground to wood, enough to say "not pavement".
    park: "#CEDBD2",
    // Worn white, as a car park's lines are.
    bays: "#D8D6CF",
    plinth: DIORAMA_COLORS.plinth,
    // The road going in, which is what says the hole leads somewhere.
    boreRoad: "#4A4F56",
    // Its walls, roof and road have their own colours, as a model does.
    gallery: "#FFFFFF",
    lamp: "#FFEBC4",
    // A hull, a crane leg, a stand frame: what sits below the deck line.
    // Glass and shade: hulls' windows, cockpits.
    propDark: "#4B5763",
  },
  dark: {
    // The light set at 32% luminance with a cool tilt, keeping its spread between kinds
    // so the form stays readable.
    terrain: "#8B8E95",
    pier: "#8B8E95",
    building: "#909399",
    water: "#0E3F55",
    tunnel: "#101317",
    portal: "#7D828A",
    barrier: "#757B83",
    prop: "#909399",
    // A tint over the kit house's own vertex colour, not a colour of its own.
    model: "#96999D",
    pool: "#146282",
    pond: "#33473A",
    pitch: "#4C6340",
    bays: "#83827E",
    plinth: "#51565E",
    boreRoad: "#282C32",
    gallery: "#96999D",
    lamp: "#FFEBC4",
    park: "#8FA398",
    propDark: "#7D828A",
  },
};

/** On painted ground the road goes on into the paint, so it is lit as the ground is and takes the same dimming. */
export const asGround = (color: string, theme: "light" | "dark") =>
  new THREE.Color(color).multiply(new THREE.Color(BAKED_MESH_COLORS[theme].model));
