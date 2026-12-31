"use client";

import { useEffect, useMemo, useRef } from "react";
import { Html, useCursor } from "@react-three/drei";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { isRebuilt } from "@/lib/circuit-meta";
import { latLonToVector3 } from "./globe-surface";

export interface GlobeCircuit {
  id: string;
  name: string;
  shortName: string;
  country: string;
  lat: number;
  lon: number;
  type: string;
  hasEnvironment: boolean;
  hasTerrain: boolean;
}

export interface MarkerOffset {
  angle: number;
  magnitude: number;
}

export function markerPositionForCircuit(
  circuit: Pick<GlobeCircuit, "lat" | "lon">,
  radius: number,
  visualOffset?: MarkerOffset,
) {
  const basePosition = latLonToVector3(circuit.lat, circuit.lon, radius);
  if (!visualOffset || visualOffset.magnitude <= 0) return basePosition;

  const surfaceNormal = basePosition.clone().normalize();
  const east = new THREE.Vector3(0, 1, 0).cross(surfaceNormal);
  if (east.lengthSq() < 0.0001) east.set(1, 0, 0);
  east.normalize();
  const north = surfaceNormal.clone().cross(east).normalize();
  const tangentOffset = east
    .multiplyScalar(Math.cos(visualOffset.angle) * visualOffset.magnitude)
    .add(
      north.multiplyScalar(
        Math.sin(visualOffset.angle) * visualOffset.magnitude,
      ),
    );

  return basePosition.add(tangentOffset).normalize().multiplyScalar(radius);
}

/** Radius of the dot on the screen, in pixels: a circuit rebuilt from surveys, and the rest. */
const DOT_PX = { rebuilt: 7, plain: 5.5 };
/** Half the side of a marker's quad, in pixels: room for the widest ring. */
const QUAD_PX = 30;
/** Within this of a dot the pointer is on it; a finger is wider than a mouse. */
const REACH_PX = { fine: 14, coarse: 26 };
const STATE_IDLE = 0;
const STATE_HOVERED = 1;
const STATE_SELECTED = 2;

/** How much of the world one pixel covers at a point's depth. */
export function worldPerPixel(camera: THREE.Camera, at: THREE.Vector3, heightPx: number) {
  const depth = Math.max(-at.clone().applyMatrix4(camera.matrixWorldInverse).z, 0.001);
  return (2 * depth) / (camera.projectionMatrix.elements[5] * heightPx);
}

const markerMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, heightPx: { value: 1 }, isFaded: { value: 0 } },
    defines: { QUAD_PX: QUAD_PX.toFixed(1) },
    transparent: true,
    depthWrite: false,
    // The relief stands taller than a marker in the mountains; the horizon fade hides the far side instead.
    depthTest: false,
    vertexShader: /* glsl */ `
      attribute float state;
      attribute float radius;
      uniform float heightPx;
      uniform float isFaded;
      varying vec2 vPoint;
      varying float vFade;
      varying float vState;
      varying float vRadius;

      void main() {
        vec4 centre = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float facing = dot(normalize(centre.xyz), normalize(cameraPosition));
        float horizon = length(centre.xyz) / length(cameraPosition);
        vFade = smoothstep(horizon, horizon + 0.14, facing) * (state < 0.5 ? mix(1.0, 0.75, isFaded) : 1.0);
        vState = state;
        vRadius = state > 0.5 ? 8.0 : radius;
        vPoint = position.xy * QUAD_PX;
        // Faces the screen at one size on it, so that coming closer pulls neighbours apart.
        vec4 view = viewMatrix * centre;
        view.xy += vPoint * (2.0 * -view.z / (projectionMatrix[1][1] * heightPx));
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float time;
      varying vec2 vPoint;
      varying float vFade;
      varying float vState;
      varying float vRadius;

      const vec3 RED = vec3(1.0, 0.023, 0.008);

      void main() {
        float d = length(vPoint);
        float isHovered = step(0.5, vState) * step(vState, 1.5);
        // Under its own lap a selected circuit needs no dot.
        if (vState > 1.5) discard;

        float core = 1.0 - smoothstep(vRadius - 0.6, vRadius + 0.6, d);
        // A dark edge keeps the dot apart from snow, sand and the lights of towns.
        float shade = (1.0 - smoothstep(vRadius, vRadius + 4.0, d)) * 0.75;
        float cycle = fract(time * 0.9);
        float ripple = (1.0 - smoothstep(0.5, 1.6, abs(d - 10.0 - cycle * 16.0))) * (1.0 - cycle) * isHovered;

        // A white ring no town's light has: red inside where the circuit was rebuilt, dark where it was not.
        float isRed = step(6.0, vRadius);
        float inside = 1.0 - smoothstep(vRadius - 2.6, vRadius - 1.6, d);
        vec3 dotColor = mix(vec3(1.0), mix(vec3(0.004), RED, isRed), inside);
        vec3 color = mix(vec3(0.0), dotColor, core);
        float alpha = max(core, shade);
        float line = ripple * 0.8;
        color = mix(color, vec3(1.0), line);
        alpha = max(alpha, line);

        gl_FragColor = vec4(color, alpha * vFade);
        #include <colorspace_fragment>
      }
    `,
  });

/** The nearest marker within a pointer's reach on the screen, on the near side: neighbours never steal each other's press. */
function nearestRaycast(camera: THREE.Camera, heightPx: number) {
  const centre = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const reach = window.matchMedia("(pointer: coarse)").matches ? REACH_PX.coarse : REACH_PX.fine;
  return function (this: THREE.InstancedMesh, raycaster: THREE.Raycaster, hits: THREE.Intersection[]) {
    let best: { index: number; px: number; point: THREE.Vector3 } | null = null;
    for (let index = 0; index < this.count; index++) {
      this.getMatrixAt(index, matrix);
      centre.setFromMatrixPosition(matrix.premultiply(this.matrixWorld));
      if (centre.dot(camera.position) < centre.lengthSq()) continue;
      const px = raycaster.ray.distanceToPoint(centre) / worldPerPixel(camera, centre, heightPx);
      if (px <= reach && (!best || px < best.px)) best = { index, px, point: centre.clone() };
    }
    if (best) hits.push({ object: this, instanceId: best.index, point: best.point, distance: raycaster.ray.origin.distanceTo(best.point) });
  };
}

interface GlobeMarkersProps {
  circuits: GlobeCircuit[];
  /** Where each marker stands, in globe space. */
  positions: THREE.Vector3[];
  selectedId: string | null;
  hoveredId: string | null;
  onHover: (circuit: GlobeCircuit) => void;
  onSelect: (circuit: GlobeCircuit) => void;
  onBlur: () => void;
}

/** Every circuit in one instanced draw: a dot of one size on the screen, red where the circuit was rebuilt, hollow where it was not. */
export default function GlobeMarkers({
  circuits,
  positions,
  selectedId,
  hoveredId,
  onHover,
  onSelect,
  onBlur,
}: GlobeMarkersProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const { camera, invalidate, size } = useThree();
  const geometry = useMemo(() => {
    const quad = new THREE.PlaneGeometry(2, 2);
    quad.setAttribute("state", new THREE.InstancedBufferAttribute(new Float32Array(circuits.length), 1));
    quad.setAttribute(
      "radius",
      new THREE.InstancedBufferAttribute(Float32Array.from(circuits, ({ id }) => (isRebuilt(id) ? DOT_PX.rebuilt : DOT_PX.plain)), 1),
    );
    return quad;
  }, [circuits]);
  const material = useMemo(() => markerMaterial(), []);
  const isHovering = hoveredId !== null && hoveredId !== selectedId;
  useCursor(hoveredId !== null);

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const matrix = new THREE.Matrix4();
    positions.forEach((position, index) => mesh.setMatrixAt(index, matrix.makeTranslation(position)));
    mesh.instanceMatrix.needsUpdate = true;
    invalidate();
  }, [positions, invalidate]);

  useEffect(() => {
    const state = geometry.getAttribute("state") as THREE.InstancedBufferAttribute;
    circuits.forEach((circuit, index) => {
      state.setX(
        index,
        circuit.id === selectedId ? STATE_SELECTED : circuit.id === hoveredId ? STATE_HOVERED : STATE_IDLE,
      );
    });
    state.needsUpdate = true;
    invalidate();
  }, [circuits, geometry, selectedId, hoveredId, invalidate]);

  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    const { heightPx, isFaded, time } = (meshRef.current.material as THREE.ShaderMaterial).uniforms;
    heightPx.value = size.height;
    isFaded.value = selectedId === null ? 0 : 1;
    if (!isHovering) return;
    time.value = clock.elapsedTime;
    invalidate();
  });

  const raycast = useMemo(() => nearestRaycast(camera, size.height), [camera, size.height]);

  const circuitOf = (event: ThreeEvent<PointerEvent | MouseEvent>) =>
    event.instanceId === undefined ? undefined : circuits[event.instanceId];
  const hoveredIndex = isHovering ? circuits.findIndex(({ id }) => id === hoveredId) : -1;

  return (
    <>
      <instancedMesh
        ref={meshRef}
        args={[geometry, material, circuits.length]}
        raycast={raycast}
        frustumCulled={false}
        renderOrder={2}
        onPointerMove={(event) => {
          event.stopPropagation();
          const circuit = circuitOf(event);
          if (circuit && circuit.id !== hoveredId) onHover(circuit);
        }}
        onPointerOut={(event) => {
          event.stopPropagation();
          onBlur();
        }}
        onClick={(event) => {
          event.stopPropagation();
          const circuit = circuitOf(event);
          if (circuit) onSelect(circuit);
        }}
      />
      {hoveredIndex >= 0 && positions[hoveredIndex] && (
        <Html position={positions[hoveredIndex]} zIndexRange={[5, 0]} className="pointer-events-none">
          <span className="block translate-x-5 -translate-y-1/2 whitespace-nowrap rounded-full bg-[#111113] px-3 py-1.5 text-sm font-medium text-white">
            {circuits[hoveredIndex].shortName}
          </span>
        </Html>
      )}
    </>
  );
}
