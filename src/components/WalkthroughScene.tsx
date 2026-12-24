'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Move,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { INTERIORS, type LightingMode, type UnitKey } from '@/data/interiors';
import type { FloorFlat } from '@/data/project';
import { LightCtx, ZoneView } from '@/components/interior/Furniture';
import { Shell } from '@/components/interior/Shell';

const FLOOR_REAL_H = 3.15;
const PODIUM_REAL_H = 5.2;
const EYE_H = 1.6;

export interface WalkthroughSceneProps {
  floor: number;
  flat: FloorFlat;
  floorFlats: FloorFlat[];
  light: LightingMode;
  onChangeLight: (l: LightingMode) => void;
  onSwitchFlat: (flat: FloorFlat) => void;
  onExit: () => void;
  onBook: () => void;
}

export interface TourWaypoint {
  id: string;
  label: string;
  pos: [number, number, number];
  look: [number, number, number];
  /** Show this stop in the quick-jump pill bar? */
  stop?: boolean;
}

export interface ConceptInteriorRoom {
  id: string;
  label: string;
  sub: string;
  x: number;
  z: number;
  yawDeg: number;
}

/** Room camera centers inside exact residence.glb (cm-verified against wall & furniture bounds!) */
export const CONCEPT_INTERIOR_ROOMS: ConceptInteriorRoom[] = [
  { id: 'foyer', label: 'Entrance', sub: 'Main door entry hall', x: 4.55, z: -0.1, yawDeg: -90 },
  { id: 'living', label: 'Living Area', sub: '3.65 × 5.12 m · opens to sky deck', x: 0.68, z: -1.45, yawDeg: 18 },
  { id: 'deck', label: 'Sky Deck', sub: '4.50 × 1.52 m · open balcony view', x: 0.55, z: -5.42, yawDeg: 8 },
  { id: 'dining', label: 'Dining Area', sub: '2.95 × 3.15 m · 6-seat dining table', x: 0.92, z: 1.15, yawDeg: -125 },
  { id: 'kitchen', label: 'Kitchen', sub: '2.60 × 3.05 m · L-shape modular counter', x: 2.55, z: 2.05, yawDeg: 120 },
  { id: 'master', label: 'Master Bedroom', sub: '4.27 × 3.35 m · king bed & balcony', x: -2.2, z: 2.65, yawDeg: -118 },
  { id: 'bed-north', label: 'Bedroom 2', sub: '3.35 × 3.98 m · attached bath', x: -2.2, z: -4.25, yawDeg: -52 },
  { id: 'bed-east', label: 'Bedroom 4', sub: '3.20 × 3.97 m · attached bath', x: 3.15, z: -1.9, yawDeg: 35 },
];

/**
 * CM-verified, ZERO-wall-clipping doorway-to-doorway eye-level walkthrough inside EXACT residence.glb:
 * Entry Door -> Living Area -> Sky Deck Balcony -> Dining Area -> Kitchen -> Master Bedroom -> Bedroom 2 -> Bedroom 4
 */
const RESIDENCE_GLB_PATH: TourWaypoint[] = [
  // 1. Entering front door (East corridor)
  { id: 'foyer', label: 'Entering Apartment', pos: [4.85, EYE_H, -0.1], look: [1.8, 1.52, -0.15], stop: true },
  { id: 'foyer', label: 'Entrance Foyer', pos: [3.4, EYE_H, -0.1], look: [1.1, 1.5, -0.95] },
  // 2. Smooth turn into Living Area
  { id: 'living', label: 'Living Area', pos: [1.45, EYE_H, -0.45], look: [0.35, 1.48, -2.55], stop: true },
  { id: 'living', label: 'Living Area', pos: [0.68, EYE_H, -1.75], look: [1.9, 1.42, -2.6] },
  { id: 'living', label: 'Living Area', pos: [0.62, EYE_H, -3.25], look: [0.6, 1.5, -5.6] },
  // 3. Straight through sliding glass door onto North Sky Deck
  { id: 'deck', label: 'Sky Deck Balcony', pos: [0.58, EYE_H, -4.72], look: [0.55, 1.5, -6.8] },
  { id: 'deck', label: 'Sky Deck Balcony', pos: [0.55, EYE_H, -5.45], look: [2.4, 1.5, -6.0], stop: true },
  { id: 'deck', label: 'Sky Deck Balcony', pos: [0.55, EYE_H, -5.45], look: [-1.8, 1.5, -6.2] },
  // 4. Re-enter Living -> cross smoothly to Dining Area
  { id: 'dining', label: 'Dining Area', pos: [0.7, EYE_H, -3.1], look: [0.5, 1.48, 0.8] },
  { id: 'dining', label: 'Dining Area', pos: [0.9, EYE_H, 0.35], look: [-0.05, 1.38, 1.9], stop: true },
  { id: 'dining', label: 'Dining Area', pos: [0.95, EYE_H, 1.45], look: [-0.15, 1.3, 2.0] },
  // 5. Step straight through open archway into Kitchen
  { id: 'kitchen', label: 'Kitchen', pos: [1.75, EYE_H, 1.85], look: [3.2, 1.35, 1.95] },
  { id: 'kitchen', label: 'Kitchen', pos: [2.6, EYE_H, 2.05], look: [3.75, 1.32, 1.45], stop: true },
  { id: 'kitchen', label: 'Kitchen', pos: [2.5, EYE_H, 2.0], look: [3.0, 1.38, 0.65] },
  // 6. Back past Dining into Master Bedroom
  { id: 'master', label: 'Master Bedroom', pos: [1.2, EYE_H, 1.15], look: [-1.6, 1.45, 1.25] },
  { id: 'master', label: 'Master Bedroom', pos: [-1.2, EYE_H, 1.15], look: [-3.2, 1.42, 2.6] },
  { id: 'master', label: 'Master Bedroom', pos: [-2.15, EYE_H, 2.65], look: [-4.4, 1.32, 3.6], stop: true },
  { id: 'master', label: 'Master Bedroom', pos: [-2.2, EYE_H, 2.7], look: [-4.6, 1.45, 2.05] },
  // 7. Walk North through West lobby & exact door gap (Z=-3.0, X=-2.15) into Bedroom 2
  { id: 'bed-north', label: 'Hallway to Bedroom 2', pos: [-2.15, EYE_H, 0.95], look: [-2.15, 1.48, -3.2] },
  { id: 'bed-north', label: 'Bedroom 2', pos: [-2.15, EYE_H, -2.0], look: [-2.15, 1.46, -4.4] },
  { id: 'bed-north', label: 'Bedroom 2', pos: [-2.15, EYE_H, -3.0], look: [-3.1, 1.42, -5.0] },
  { id: 'bed-north', label: 'Bedroom 2', pos: [-2.25, EYE_H, -4.3], look: [-3.8, 1.32, -5.4], stop: true },
  // 8. Return out into Living corridor -> step North through door into Bedroom 4 (East)
  { id: 'bed-east', label: 'Bedroom 4', pos: [-2.15, EYE_H, -2.6], look: [-1.2, 1.48, -0.2] },
  { id: 'bed-east', label: 'Bedroom 4', pos: [0.85, EYE_H, -0.2], look: [3.2, 1.48, -0.4] },
  { id: 'bed-east', label: 'Bedroom 4', pos: [3.15, EYE_H, -0.75], look: [3.7, 1.42, -2.6] },
  { id: 'bed-east', label: 'Bedroom 4', pos: [3.15, EYE_H, -1.9], look: [4.35, 1.32, -3.45], stop: true },
];

/** Exact doorway-to-doorway eye-level paths for 3 BHK L T3 & 3 BHK L T4 (matching src/data/interiors.ts!) */
function getLayoutWalkthroughPath(unitKey: UnitKey): TourWaypoint[] {
  if (unitKey === '3bhk-l-t3') {
    return [
      { id: 'foyer', label: 'Entering Apartment', pos: [0.7, EYE_H, 11.4], look: [0.7, 1.5, 8.6], stop: true },
      { id: 'living', label: 'Living Area', pos: [0.95, EYE_H, 8.8], look: [1.65, 1.46, 5.6] },
      { id: 'living', label: 'Living Area', pos: [1.75, EYE_H, 6.4], look: [1.25, 1.45, 3.4], stop: true },
      { id: 'balcony_nw', label: 'Balcony', pos: [1.3, EYE_H, 4.4], look: [1.3, 1.48, 2.2] },
      { id: 'balcony_nw', label: 'Balcony', pos: [1.3, EYE_H, 3.0], look: [1.3, 1.48, 0.5], stop: true },
      { id: 'dining', label: 'Dining Area', pos: [1.85, EYE_H, 5.8], look: [4.6, 1.4, 7.6] },
      { id: 'dining', label: 'Dining Area', pos: [3.2, EYE_H, 7.5], look: [4.8, 1.35, 7.8], stop: true },
      { id: 'puja', label: 'Pooja Niche', pos: [4.4, EYE_H, 7.1], look: [4.75, 1.35, 5.7], stop: true },
      { id: 'kitchen', label: 'Kitchen', pos: [4.05, EYE_H, 8.8], look: [3.6, 1.38, 10.6] },
      { id: 'kitchen', label: 'Kitchen', pos: [3.85, EYE_H, 10.45], look: [2.2, 1.32, 11.2], stop: true },
      { id: 'bedroom_2', label: 'Bedroom 2', pos: [4.8, EYE_H, 7.1], look: [6.4, 1.45, 5.4] },
      { id: 'bedroom_2', label: 'Bedroom 2', pos: [6.35, EYE_H, 5.8], look: [5.4, 1.4, 3.2] },
      { id: 'bedroom_2', label: 'Bedroom 2', pos: [6.1, EYE_H, 4.1], look: [4.5, 1.3, 3.1], stop: true },
      { id: 'master', label: 'Master Bedroom', pos: [6.85, EYE_H, 3.55], look: [8.8, 1.38, 2.3] },
      { id: 'master', label: 'Master Bedroom', pos: [8.0, EYE_H, 2.85], look: [9.8, 1.32, 1.9], stop: true },
      { id: 'bedroom_3', label: 'Bedroom 3', pos: [6.6, EYE_H, 6.2], look: [6.9, 1.45, 9.2] },
      { id: 'bedroom_3', label: 'Bedroom 3', pos: [7.2, EYE_H, 9.2], look: [9.6, 1.35, 9.9], stop: true },
    ];
  }

  // Default: 3 BHK L T4 / 4 BHK East-entry layout in interiors.ts
  return [
    { id: 'foyer', label: 'Entering Apartment', pos: [11.9, EYE_H, 6.12], look: [8.6, 1.48, 6.0], stop: true },
    { id: 'living', label: 'Living Area', pos: [9.6, EYE_H, 6.05], look: [7.2, 1.48, 4.2] },
    { id: 'living', label: 'Living Area', pos: [7.35, EYE_H, 4.85], look: [7.35, 1.45, 1.8], stop: true },
    { id: 'balcony_n', label: 'North Balcony', pos: [7.35, EYE_H, 2.2], look: [7.35, 1.48, -0.4] },
    { id: 'balcony_n', label: 'North Balcony', pos: [7.35, EYE_H, 0.8], look: [7.35, 1.48, -2.0], stop: true },
    { id: 'dining', label: 'Dining Area', pos: [7.25, EYE_H, 4.5], look: [7.0, 1.4, 8.0] },
    { id: 'dining', label: 'Dining Area', pos: [7.05, EYE_H, 7.6], look: [6.6, 1.3, 8.5], stop: true },
    { id: 'kitchen', label: 'Kitchen', pos: [8.45, EYE_H, 7.5], look: [9.95, 1.35, 8.0] },
    { id: 'kitchen', label: 'Kitchen', pos: [9.55, EYE_H, 8.1], look: [10.8, 1.32, 7.8], stop: true },
    { id: 'master', label: 'Master Bedroom', pos: [5.4, EYE_H, 7.95], look: [3.2, 1.42, 9.6] },
    { id: 'master', label: 'Master Bedroom', pos: [4.85, EYE_H, 9.65], look: [2.8, 1.32, 10.6], stop: true },
    { id: 'bedroom_nw', label: 'Bedroom 2', pos: [4.55, EYE_H, 6.5], look: [4.55, 1.45, 3.8] },
    { id: 'bedroom_nw', label: 'Bedroom 2', pos: [4.45, EYE_H, 3.2], look: [2.8, 1.35, 1.8], stop: true },
  ];
}

function buildSpline(waypoints: TourWaypoint[]) {
  const posCurve = new THREE.CatmullRomCurve3(
    waypoints.map((w) => new THREE.Vector3(...w.pos)),
    true,
    'centripetal',
    0.5,
  );
  const lookCurve = new THREE.CatmullRomCurve3(
    waypoints.map((w) => new THREE.Vector3(...w.look)),
    true,
    'centripetal',
    0.5,
  );
  const stops = waypoints.map((w, i) => ({
    t: i / waypoints.length,
    id: w.id,
    label: w.label,
    isChapter: Boolean(w.stop),
  }));
  return {
    posCurve,
    lookCurve,
    stops,
    totalDurationSec: Math.max(38, waypoints.length * 2.55),
  };
}

const GLB_GLOW_MAP: Record<string, { color: string; day: number; golden: number; night: number }> = {
  cove: { color: '#ffd29a', day: 0.35, golden: 0.85, night: 2.2 },
  head: { color: '#fff0c8', day: 0.2, golden: 0.6, night: 2.0 },
  winA: { color: '#ffc477', day: 0, golden: 0.1, night: 1.4 },
  winB: { color: '#ffe0b0', day: 0, golden: 0.08, night: 0.9 },
};

const SKY_GRAD: Record<LightingMode, [string, string, string]> = {
  day: ['#5d8cc2', '#a8cbe6', '#eef2f5'],
  golden: ['#657d96', '#b7b0a7', '#e5be9a'],
  night: ['#050e23', '#0e2044', '#263c66'],
};

function InteriorSky({ light }: { light: LightingMode }) {
  const mat = useMemo(() => {
    const [top, mid, horizon] = SKY_GRAD[light];
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color(top) },
        uMid: { value: new THREE.Color(mid) },
        uHorizon: { value: new THREE.Color(horizon) },
      },
      vertexShader: `
        varying vec3 vWp;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWp = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        varying vec3 vWp;
        void main() {
          float h = normalize(vWp).y;
          vec3 col = h < 0.16
            ? mix(uHorizon, uMid, clamp((h + 0.06) / 0.22, 0.0, 1.0))
            : mix(uMid, uTop, clamp((h - 0.16) / 0.56, 0.0, 1.0));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
  }, [light]);
  return (
    <mesh material={mat}>
      <sphereGeometry args={[90, 28, 20]} />
    </mesh>
  );
}

/** Exact residence.glb interior from Colosseum Tower E concept.html */
export function ExactResidenceGLB({
  light,
  showRoof = true,
}: {
  light: LightingMode;
  showRoof?: boolean;
}) {
  const { scene } = useGLTF('/models/residence.glb');

  const cloned = useMemo(() => {
    const copy = scene.clone(true);
    const matMap = new Map<THREE.Material, THREE.Material>();
    copy.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.Material) {
        let m = matMap.get(obj.material);
        if (!m) {
          m = obj.material.clone();
          matMap.set(obj.material, m);
        }
        obj.material = m;
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return copy;
  }, [scene]);

  useEffect(() => {
    const roof = cloned.getObjectByName('Roof');
    if (roof) roof.visible = showRoof;

    const seen = new Set<THREE.Material>();
    cloned.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const mat = obj.material as THREE.MeshStandardMaterial;
      if (!mat || seen.has(mat)) return;
      seen.add(mat);
      const baseName = (mat.name || '').split('.')[0];
      if (baseName === 'glass') {
        mat.color.set('#9fc4cc');
        mat.transparent = true;
        mat.opacity = 0.2;
        mat.depthWrite = false;
        mat.roughness = 0.06;
      } else if (baseName === 'ceil') {
        mat.side = THREE.DoubleSide;
      }
      const glow = GLB_GLOW_MAP[baseName];
      if (glow) {
        mat.emissive.set(glow.color);
        mat.emissiveIntensity = glow[light];
      }
    });
  }, [cloned, light, showRoof]);

  return <primitive object={cloned} />;
}

/** Exact per-apartment Shell + Furniture interior (for 3 BHK L T3, 3 BHK L T4, etc.) */
function LayoutInterior({ unitKey, light }: { unitKey: UnitKey; light: LightingMode }) {
  const layout = INTERIORS[unitKey];
  const lampInt = light === 'night' ? 1.8 : light === 'golden' ? 0.9 : 0.3;
  return (
    <LightCtx.Provider value={lampInt}>
      <Shell layout={layout} mode={light} ceilingVisible showBackdrop showRoomLights={false} />
      {layout.zones.map((z, i) => (
        <ZoneView key={i} z={z} />
      ))}
    </LightCtx.Provider>
  );
}

/** Eye-level Steadicam doorway-to-doorway walkthrough + seamless 360° / WASD takeover */
function FirstPersonRig({
  light,
  floor,
  waypoints,
  locked,
  autoPlay,
  speed,
  resetKey,
  bounds,
  onPauseAuto,
  onActiveRoomChange,
  progressRef,
  dragTarget,
  targetPosRef,
  yawPitchRef,
  jumpTReqRef,
  minimapDotRef,
  minimapConeRef,
  compassDegRef,
}: {
  light: LightingMode;
  floor: number;
  waypoints: TourWaypoint[];
  locked: boolean;
  autoPlay: boolean;
  speed: number;
  resetKey: number;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  onPauseAuto: () => void;
  onActiveRoomChange: (id: string, label: string) => void;
  progressRef: React.RefObject<HTMLDivElement | null>;
  dragTarget: React.RefObject<HTMLDivElement | null>;
  targetPosRef: React.MutableRefObject<THREE.Vector3>;
  yawPitchRef: React.MutableRefObject<{ yaw: number; pitch: number }>;
  jumpTReqRef: React.MutableRefObject<number | null>;
  minimapDotRef: React.RefObject<SVGCircleElement | null>;
  minimapConeRef: React.RefObject<SVGPathElement | null>;
  compassDegRef: React.RefObject<HTMLSpanElement | null>;
}) {
  const { camera } = useThree();
  const spline = useMemo(() => buildSpline(waypoints), [waypoints]);
  const tourT = useRef(0);
  const lastRoomKey = useRef('');
  const keys = useRef<Set<string>>(new Set());
  const dragging = useRef(false);
  const lastPtr = useRef({ x: 0, y: 0 });
  const lastDeg = useRef(-1);

  const desiredPos = useMemo(() => new THREE.Vector3(), []);
  const desiredLook = useMemo(() => new THREE.Vector3(), []);
  const smoothLook = useRef(new THREE.Vector3(...waypoints[0].look));
  const fwd = useMemo(() => new THREE.Vector3(), []);
  const right = useMemo(() => new THREE.Vector3(), []);
  const move = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    tourT.current = 0;
    lastRoomKey.current = '';
    spline.posCurve.getPointAt(0, desiredPos);
    spline.lookCurve.getPointAt(0, desiredLook);
    targetPosRef.current.copy(desiredPos);
    camera.position.copy(desiredPos);
    smoothLook.current.copy(desiredLook);
    if (progressRef.current) progressRef.current.style.transform = 'scaleX(0)';
    onActiveRoomChange(waypoints[0].id, waypoints[0].label);
  }, [resetKey, spline, waypoints, camera, targetPosRef, desiredPos, desiredLook, progressRef, onActiveRoomChange]);

  useEffect(() => {
    const onKD = (e: KeyboardEvent) => {
      keys.current.add(e.code);
      if (
        autoPlay &&
        (e.code === 'KeyW' ||
          e.code === 'KeyA' ||
          e.code === 'KeyS' ||
          e.code === 'KeyD' ||
          e.code.startsWith('Arrow'))
      ) {
        onPauseAuto();
      }
    };
    const onKU = (e: KeyboardEvent) => {
      keys.current.delete(e.code);
    };
    const onMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement) {
        if (autoPlay) onPauseAuto();
        yawPitchRef.current.yaw += e.movementX * 0.0024;
        yawPitchRef.current.pitch = THREE.MathUtils.clamp(
          yawPitchRef.current.pitch - e.movementY * 0.002,
          -1.15,
          1.15,
        );
      } else if (dragging.current) {
        const dx = e.clientX - lastPtr.current.x;
        const dy = e.clientY - lastPtr.current.y;
        lastPtr.current = { x: e.clientX, y: e.clientY };
        yawPitchRef.current.yaw -= dx * 0.005;
        yawPitchRef.current.pitch = THREE.MathUtils.clamp(
          yawPitchRef.current.pitch - dy * 0.004,
          -1.15,
          1.15,
        );
      }
    };
    const onDown = (e: PointerEvent) => {
      if (!locked && dragTarget.current && dragTarget.current.contains(e.target as Node)) {
        dragging.current = true;
        lastPtr.current = { x: e.clientX, y: e.clientY };
        if (autoPlay) onPauseAuto();
      }
    };
    const onUp = () => {
      dragging.current = false;
    };
    const onWheel = (e: WheelEvent) => {
      if (!(camera instanceof THREE.PerspectiveCamera)) return;
      camera.fov = THREE.MathUtils.clamp(camera.fov + e.deltaY * 0.03, 46, 86);
      camera.updateProjectionMatrix();
    };
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKD);
      window.removeEventListener('keyup', onKU);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('wheel', onWheel);
    };
  }, [locked, autoPlay, onPauseAuto, dragTarget, yawPitchRef, camera]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);

    if (jumpTReqRef.current !== null) {
      tourT.current = jumpTReqRef.current;
      jumpTReqRef.current = null;
      spline.posCurve.getPointAt(tourT.current, desiredPos);
      spline.lookCurve.getPointAt(tourT.current, desiredLook);
      targetPosRef.current.copy(desiredPos);
      smoothLook.current.copy(desiredLook);
      camera.position.lerp(desiredPos, 0.45);
    }

    let activeYaw = yawPitchRef.current.yaw;

    if (autoPlay) {
      tourT.current = (tourT.current + (dt * speed) / spline.totalDurationSec) % 1;
      const t = tourT.current;

      spline.posCurve.getPointAt(t, desiredPos);
      spline.lookCurve.getPointAt(t, desiredLook);

      const kp = 1 - Math.exp(-3.4 * dt);
      const kl = 1 - Math.exp(-2.8 * dt);
      camera.position.lerp(desiredPos, kp);
      smoothLook.current.lerp(desiredLook, kl);
      targetPosRef.current.copy(camera.position);
      camera.lookAt(smoothLook.current);

      const dirX = smoothLook.current.x - camera.position.x;
      const dirY = smoothLook.current.y - camera.position.y;
      const dirZ = smoothLook.current.z - camera.position.z;
      const horiz = Math.hypot(dirX, dirZ) || 1;
      activeYaw = Math.atan2(dirX, -dirZ);
      yawPitchRef.current.yaw = activeYaw;
      yawPitchRef.current.pitch = Math.atan2(dirY, horiz);

      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${t.toFixed(4)})`;
      }

      let curStop = spline.stops[0];
      for (const st of spline.stops) {
        if (t >= st.t) curStop = st;
      }
      const key = `${curStop.id}:${curStop.label}`;
      if (key !== lastRoomKey.current) {
        lastRoomKey.current = key;
        onActiveRoomChange(curStop.id, curStop.label);
      }
    } else {
      if (keys.current.has('KeyQ')) yawPitchRef.current.yaw -= 1.6 * dt;
      if (keys.current.has('KeyE')) yawPitchRef.current.yaw += 1.6 * dt;

      const { yaw, pitch } = yawPitchRef.current;
      activeYaw = yaw;
      fwd.set(Math.sin(yaw), 0, -Math.cos(yaw));
      right.set(Math.cos(yaw), 0, Math.sin(yaw));
      move.set(0, 0, 0);

      if (keys.current.has('KeyW') || keys.current.has('ArrowUp')) move.add(fwd);
      if (keys.current.has('KeyS') || keys.current.has('ArrowDown')) move.sub(fwd);
      if (keys.current.has('KeyD') || keys.current.has('ArrowRight')) move.add(right);
      if (keys.current.has('KeyA') || keys.current.has('ArrowLeft')) move.sub(right);

      if (move.lengthSq() > 0) {
        move.normalize().multiplyScalar(3.4 * dt);
        targetPosRef.current.x = THREE.MathUtils.clamp(
          targetPosRef.current.x + move.x,
          bounds.minX,
          bounds.maxX,
        );
        targetPosRef.current.z = THREE.MathUtils.clamp(
          targetPosRef.current.z + move.z,
          bounds.minZ,
          bounds.maxZ,
        );
        targetPosRef.current.y = EYE_H;
      }

      camera.position.lerp(targetPosRef.current, Math.min(1, dt * 10));
      smoothLook.current.set(
        camera.position.x + Math.sin(yaw) * Math.cos(pitch) * 3,
        camera.position.y + Math.sin(pitch) * 3,
        camera.position.z - Math.cos(yaw) * Math.cos(pitch) * 3,
      );
      camera.lookAt(smoothLook.current);
    }

    if (compassDegRef.current) {
      const deg = (((Math.round((activeYaw * 180) / Math.PI) % 360) + 360) % 360);
      if (deg !== lastDeg.current) {
        lastDeg.current = deg;
        const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
        compassDegRef.current.textContent = `${deg}° ${dirs[Math.round(deg / 45) % 8]}`;
      }
    }

    if (minimapDotRef.current && minimapConeRef.current) {
      minimapDotRef.current.setAttribute('cx', camera.position.x.toFixed(2));
      minimapDotRef.current.setAttribute('cy', camera.position.z.toFixed(2));
      const coneLen = 2.4;
      const half = 0.54;
      const x1 = camera.position.x + Math.sin(activeYaw - half) * coneLen;
      const z1 = camera.position.z - Math.cos(activeYaw - half) * coneLen;
      const x2 = camera.position.x + Math.sin(activeYaw + half) * coneLen;
      const z2 = camera.position.z - Math.cos(activeYaw + half) * coneLen;
      minimapConeRef.current.setAttribute(
        'd',
        `M ${camera.position.x.toFixed(2)} ${camera.position.z.toFixed(2)} L ${x1.toFixed(2)} ${z1.toFixed(2)} A ${coneLen} ${coneLen} 0 0 1 ${x2.toFixed(2)} ${z2.toFixed(2)} Z`,
      );
    }
  });

  const isNight = light === 'night';
  const isGolden = light === 'golden';
  const elevOffset = -(floor - 1) * 0.25;

  return (
    <>
      <InteriorSky light={light} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -6 + elevOffset * 1.4, 0]}>
        <circleGeometry args={[85, 32]} />
        <meshStandardMaterial
          color={isNight ? '#0e1613' : isGolden ? '#3c4629' : '#657e55'}
          roughness={0.98}
        />
      </mesh>
      <hemisphereLight
        args={[
          isNight ? '#55679c' : '#fff1dd',
          isNight ? '#141019' : '#6b5540',
          isNight ? 0.78 : isGolden ? 1.4 : 1.6,
        ]}
      />
      <directionalLight
        position={[-20, 24, 18]}
        color={isNight ? '#8ea6e8' : '#ffc891'}
        intensity={isNight ? 0.55 : isGolden ? 2.15 : 2.35}
      />
      <pointLight position={[bounds.minX + 3, 2.5, bounds.minZ + 4]} color="#ffe2b5" intensity={isNight ? 16 : 9} distance={16} decay={2} />
      <pointLight position={[bounds.maxX - 3, 2.5, bounds.maxZ - 4]} color="#ffdfb0" intensity={isNight ? 16 : 9} distance={16} decay={2} />
      <pointLight position={[(bounds.minX + bounds.maxX) / 2, 2.5, (bounds.minZ + bounds.maxZ) / 2]} color="#ffe5be" intensity={isNight ? 18 : 10} distance={18} decay={2} />
    </>
  );
}

export default function WalkthroughScene({
  floor,
  flat,
  floorFlats,
  light,
  onChangeLight,
  onSwitchFlat,
  onExit,
  onBook,
}: WalkthroughSceneProps) {
  const useExactGLB = flat.unitKey === '4bhk-std' || flat.unitKey === '4bhk';
  const layout = INTERIORS[flat.unitKey];

  const waypoints = useMemo(
    () => (useExactGLB ? RESIDENCE_GLB_PATH : getLayoutWalkthroughPath(flat.unitKey)),
    [useExactGLB, flat.unitKey],
  );

  const chapterStops = useMemo(
    () =>
      waypoints
        .map((w, i) => ({ ...w, t: i / waypoints.length }))
        .filter((w) => w.stop),
    [waypoints],
  );

  const bounds = useMemo(
    () =>
      useExactGLB
        ? { minX: -6.5, maxX: 6.6, minZ: -6.5, maxZ: 6.6 }
        : { minX: 0.4, maxX: layout.w - 0.4, minZ: 0.4, maxZ: layout.d - 0.4 },
    [useExactGLB, layout.w, layout.d],
  );

  const [activeRoomId, setActiveRoomId] = useState(waypoints[0].id);
  const [activeLabel, setActiveLabel] = useState(waypoints[0].label);
  const [autoPlay, setAutoPlay] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [resetKey, setResetKey] = useState(0);
  const [locked, setLocked] = useState(false);

  const dragTargetRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  const targetPosRef = useRef(new THREE.Vector3(...waypoints[0].pos));
  const yawPitchRef = useRef({ yaw: 0, pitch: 0 });
  const jumpTReqRef = useRef<number | null>(null);
  const minimapDotRef = useRef<SVGCircleElement | null>(null);
  const minimapConeRef = useRef<SVGPathElement | null>(null);
  const compassDegRef = useRef<HTMLSpanElement | null>(null);

  // Restart smoothly from the entrance door whenever switching to another apartment!
  useEffect(() => {
    setResetKey((k) => k + 1);
    setAutoPlay(true);
  }, [flat.id]);

  const handlePauseAuto = useCallback(() => {
    setAutoPlay(false);
  }, []);

  const handleActiveRoomChange = useCallback((id: string, label: string) => {
    setActiveRoomId(id);
    setActiveLabel(label);
  }, []);

  const jumpToChapter = (t: number, id: string, label: string) => {
    jumpTReqRef.current = t;
    setActiveRoomId(id);
    setActiveLabel(label);
    setAutoPlay(true);
  };

  const stepFlat = (delta: number) => {
    if (floorFlats.length <= 1) return;
    const idx = floorFlats.findIndex((f) => f.id === flat.id);
    const nextIdx = (idx + delta + floorFlats.length) % floorFlats.length;
    onSwitchFlat(floorFlats[nextIdx]);
  };

  useEffect(() => {
    const onLockChange = () => {
      setLocked(document.pointerLockElement === dragTargetRef.current);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.pointerLockElement) onExit();
    };
    document.addEventListener('pointerlockchange', onLockChange);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('pointerlockchange', onLockChange);
      window.removeEventListener('keydown', onEsc);
    };
  }, [onExit]);

  const togglePointerLock = () => {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    } else {
      setAutoPlay(false);
      dragTargetRef.current?.requestPointerLock?.();
    }
  };

  const elevationM = Math.round(PODIUM_REAL_H + (floor - 1) * FLOOR_REAL_H);
  const minimapBox = useExactGLB
    ? '-7.5 -7.5 15 15'
    : `-0.5 -0.5 ${layout.w + 1} ${layout.d + 1}`;

  return (
    <div className="fixed inset-0 z-50 bg-[#0c0a09] select-none">
      {/* Live 3D door-to-door eye-level walkthrough */}
      <div
        ref={dragTargetRef}
        onDoubleClick={togglePointerLock}
        className={`h-full w-full ${locked ? 'cursor-none' : 'cursor-grab active:cursor-grabbing'}`}
      >
        <Canvas
          key={`${flat.id}-${flat.unitKey}`}
          dpr={[1, 1.5]}
          camera={{ fov: 70, near: 0.08, far: 160 }}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: light === 'night' ? 0.96 : 1.08,
          }}
        >
          <Suspense fallback={null}>
            {useExactGLB ? (
              <ExactResidenceGLB light={light} showRoof />
            ) : (
              <LayoutInterior unitKey={flat.unitKey} light={light} />
            )}
            <FirstPersonRig
              light={light}
              floor={floor}
              waypoints={waypoints}
              locked={locked}
              autoPlay={autoPlay}
              speed={speed}
              resetKey={resetKey}
              bounds={bounds}
              onPauseAuto={handlePauseAuto}
              onActiveRoomChange={handleActiveRoomChange}
              progressRef={progressRef}
              dragTarget={dragTargetRef}
              targetPosRef={targetPosRef}
              yawPitchRef={yawPitchRef}
              jumpTReqRef={jumpTReqRef}
              minimapDotRef={minimapDotRef}
              minimapConeRef={minimapConeRef}
              compassDegRef={compassDegRef}
            />
          </Suspense>
        </Canvas>
      </div>

      {locked && (
        <div className="pointer-events-none fixed left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2">
          <div className="h-1.5 w-1.5 rounded-full bg-white/85 ring-2 ring-black/40" />
        </div>
      )}

      {/* Top HUD */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-start justify-between px-5 pt-5 md:px-7">
        <div className="pointer-events-auto flex flex-col gap-2">
          <button
            type="button"
            onClick={onExit}
            className="hud-glass flex w-fit cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-white hover:text-[#11151d]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Floor plan
          </button>
          <div className="rounded-2xl border border-white/15 bg-black/50 px-4 py-2 backdrop-blur-md">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.2em] text-[#f0cf8e]">
              Flat {flat.id} · Floor {floor} · {flat.wing} · ~{elevationM} m high
            </p>
            <p className="mt-0.5 text-sm font-medium text-white">
              {flat.label} <span className="text-white/65">· {flat.rera} RERA · Room-by-Room Tour</span>
            </p>
          </div>
        </div>

        <div className="hud-glass pointer-events-none hidden items-center gap-3 rounded-full px-5 py-2 sm:flex">
          <span className={`h-1.5 w-1.5 rounded-full ${autoPlay ? 'bg-[#7ee0a8] animate-pulse' : 'bg-[#f0cf8e]'}`} />
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white">
            {activeLabel}
          </span>
          <span className="h-3 w-px bg-white/25" />
          <span
            ref={compassDegRef}
            className="min-w-[68px] text-center text-[11px] font-medium tabular-nums text-[#f0cf8e]"
          >
            0° N
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2.5">
          <div className="hud-glass-soft hidden items-center gap-1.5 rounded-full px-2.5 py-2 md:flex">
            {(['day', 'golden', 'night'] as LightingMode[]).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => onChangeLight(l)}
                title={`${l} mood`}
                aria-label={`${l} mood`}
                className={`h-2.5 w-2.5 cursor-pointer rounded-full transition-all ${
                  light === l
                    ? l === 'golden'
                      ? 'scale-125 bg-[#f4be75] ring-2 ring-white/40'
                      : l === 'day'
                        ? 'scale-125 bg-[#d9edff] ring-2 ring-white/40'
                        : 'scale-125 bg-[#8ca8eb] ring-2 ring-white/40'
                    : 'bg-white/30 hover:bg-white/60'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={togglePointerLock}
            className={`hud-glass hidden cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-[10.5px] font-semibold uppercase tracking-[0.16em] transition sm:flex ${
              locked ? 'bg-white text-[#11151d]' : 'text-white hover:bg-white/15'
            }`}
          >
            <Crosshair className="h-3.5 w-3.5" />
            {locked ? 'Exit FPS' : 'FPS Look'}
          </button>

          <button
            type="button"
            onClick={onBook}
            className="hud-pill-white cursor-pointer whitespace-nowrap rounded-full px-5 py-2 text-[10.5px] font-semibold uppercase tracking-[0.16em]"
          >
            Book a viewing
          </button>
        </div>
      </header>

      {/* Bottom-Left Door-to-Door Walkthrough Controls */}
      <div className="pointer-events-auto fixed bottom-6 left-5 z-30 flex flex-col gap-2 md:left-7 md:bottom-7">
        <div className="hud-glass flex w-fit flex-wrap items-center gap-2 rounded-full py-1.5 pl-2 pr-3.5">
          <button
            type="button"
            onClick={() => setAutoPlay((p) => !p)}
            aria-label={autoPlay ? 'Pause walkthrough' : 'Play walkthrough'}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white text-[#11151d] transition hover:bg-[#f0cf8e]"
          >
            {autoPlay ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-[1px]" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setResetKey((k) => k + 1);
              setAutoPlay(true);
            }}
            title="Walk from front door again"
            aria-label="Replay from front door"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/18 bg-white/8 text-white/80 transition hover:bg-white/20 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
          </button>

          <div className="flex flex-col gap-1 px-1">
            <div className="flex items-center justify-between gap-4 text-[9.5px] uppercase tracking-[0.16em]">
              <span className="font-semibold text-white">{activeLabel}</span>
              <span className="text-[#f0cf8e]">{autoPlay ? 'Walking' : 'Paused'}</span>
            </div>
            <div className="h-1 w-36 overflow-hidden rounded-full bg-white/18 sm:w-44">
              <div
                ref={progressRef}
                className="h-full w-full origin-left bg-[#f0cf8e] will-change-transform"
                style={{ transform: 'scaleX(0)' }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSpeed((s) => (s === 1 ? 1.5 : s === 1.5 ? 0.65 : 1))}
            className="cursor-pointer rounded-full border border-white/18 bg-white/8 px-2.5 py-1 text-[9.5px] font-semibold tabular-nums text-white/85 transition hover:bg-white/20"
          >
            {speed === 0.65 ? '0.6×' : speed === 1.5 ? '1.5×' : '1×'}
          </button>

          {floorFlats.length > 1 && (
            <div className="flex items-center gap-1 border-l border-white/15 pl-2">
              <button
                type="button"
                onClick={() => stepFlat(-1)}
                title="Previous apartment"
                aria-label="Previous apartment"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/18 bg-white/8 text-white/80 transition hover:bg-white hover:text-[#11151d]"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => stepFlat(1)}
                title="Next apartment"
                aria-label="Next apartment"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/18 bg-white/8 text-white/80 transition hover:bg-white hover:text-[#11151d]"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Live Chapter Bar (optional jump — tour automatically walks through ALL of them!) */}
        <div className="hud-glass hidden w-fit flex-wrap items-center gap-1 rounded-full p-1 sm:flex">
          {chapterStops.map((st, idx) => (
            <button
              key={`${st.id}-${idx}`}
              type="button"
              onClick={() => jumpToChapter(st.t, st.id, st.label)}
              className={`cursor-pointer rounded-full px-3 py-1 text-[9.5px] font-semibold uppercase tracking-[0.14em] transition ${
                st.id === activeRoomId
                  ? 'bg-white text-[#11151d]'
                  : 'text-white/70 hover:bg-white/10 hover:text-white'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        <div className="hud-glass pointer-events-none flex w-fit items-center gap-2.5 rounded-2xl px-3.5 py-1.5 text-[9.5px] uppercase tracking-[0.14em] text-white/80">
          <Move className="h-3.5 w-3.5 text-[#f0cf8e]" />
          <span>Drag or press</span>
          <span className="rounded border border-white/25 bg-white/10 px-1.5 py-0.5 font-semibold text-white">
            WASD
          </span>
          <span>anytime to look 360° & walk freely</span>
        </div>
      </div>

      {/* Bottom-Right Live Blueprint Minimap */}
      <div className="hud-glass pointer-events-auto fixed bottom-6 right-5 z-30 flex w-44 flex-col overflow-hidden rounded-2xl p-2 md:right-7 md:bottom-7 md:w-48">
        <p className="mb-1 flex items-center justify-between px-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-white/60">
          <span>Flat {flat.id} Map</span>
          <span>Live tour</span>
        </p>
        <svg viewBox={minimapBox} className="h-40 w-full rounded-xl bg-[#15110f]">
          {useExactGLB ? (
            <>
              <rect x={-7} y={-7} width={14} height={14} rx={0.4} fill="#261f19" stroke="#dfb98244" strokeWidth={0.14} />
              <rect x={-1.5} y={-4.7} width={3.75} height={4.9} fill="#3a3026" />
              <rect x={-1.5} y={-6.4} width={3.75} height={1.6} fill="#4f4030" />
              <rect x={-1.5} y={0.4} width={2.9} height={3.0} fill="#3a3026" />
              <rect x={1.45} y={0.4} width={2.6} height={3.0} fill="#45382a" />
              <rect x={-5.8} y={1.9} width={4.2} height={3.3} fill="#342b22" />
              <rect x={-5.0} y={-6.8} width={3.4} height={3.8} fill="#342b22" />
              <rect x={2.35} y={-4.7} width={3.1} height={4.0} fill="#342b22" />
            </>
          ) : (
            layout.rooms.map((r) => (
              <rect
                key={r.id}
                x={r.x + 0.05}
                y={r.z + 0.05}
                width={Math.max(0.1, r.w - 0.1)}
                height={Math.max(0.1, r.d - 0.1)}
                fill={r.kind === 'balcony' ? '#5e4c3a' : r.kind === 'odu' ? '#222' : '#3a3026'}
                stroke="#18130f"
                strokeWidth={0.12}
              />
            ))
          )}
          <path ref={minimapConeRef} d="" fill="rgba(223, 185, 130, 0.42)" />
          <circle ref={minimapDotRef} cx={waypoints[0].pos[0]} cy={waypoints[0].pos[2]} r={0.38} fill="#dfb982" />
        </svg>
      </div>
    </div>
  );
}

useGLTF.preload('/models/residence.glb');
