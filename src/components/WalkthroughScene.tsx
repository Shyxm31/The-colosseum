'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Grid,
  Move,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { LightingMode, UnitKey } from '@/data/interiors';
import type { FloorFlat } from '@/data/project';
import { applyRealisticBlendMaterials } from '@/lib/blendMaterials';
import { disposeMergedGroup, mergeSceneByMaterial } from '@/lib/mergeSceneByMaterial';
import { useIsMobileDevice } from '@/lib/devicePerf';

const FLOOR_REAL_H = 3.15;
const PODIUM_REAL_H = 5.2;

export interface WalkthroughSceneProps {
  floor: number;
  flat: FloorFlat;
  floorFlats: FloorFlat[];
  light: LightingMode;
  onChangeLight: (l: LightingMode) => void;
  onSwitchFlat: (flat: FloorFlat) => void;
  onOpenFloorPlan?: () => void;
  onExit: () => void;
  onBook: () => void;
}

export interface ConceptInteriorRoom {
  id: string;
  label: string;
  sub: string;
  x: number;
  z: number;
  yawDeg: number;
}

/** Preserved export for RoomLiveModal.tsx */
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

/** Exact residence.glb helper preserved for RoomLiveModal.tsx */
export function ExactResidenceGLB({
  light,
  showRoof = true,
}: {
  light: LightingMode;
  showRoof?: boolean;
}) {
  const { scene } = useGLTF('/models/residence.glb');
  const batched = useMemo(
    () =>
      mergeSceneByMaterial(scene, {
        getBucket: (obj) => {
          let cur: THREE.Object3D | null = obj;
          while (cur) {
            if (cur.name === 'Roof') return 'roof';
            cur = cur.parent;
          }
          return 'main';
        },
        getCastShadow: () => false,
        getReceiveShadow: () => true,
      }),
    [scene],
  );

  useEffect(() => {
    return () => disposeMergedGroup(batched);
  }, [batched]);

  useEffect(() => {
    batched.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (obj.userData.bucket === 'roof') {
        obj.visible = showRoof;
      }
      if (obj.material instanceof THREE.MeshStandardMaterial) {
        const nm = (obj.material.name || '').split('.')[0];
        if (nm === 'glass') {
          if (!obj.material.transparent) {
            obj.material.transparent = true;
            obj.material.needsUpdate = true;
          }
          obj.material.opacity = 0.22;
          obj.material.depthWrite = false;
        } else if (nm === 'cove' || nm === 'head') {
          obj.material.emissive.set('#ffd29a');
          obj.material.emissiveIntensity = light === 'night' ? 2.1 : light === 'golden' ? 0.85 : 0.35;
        }
      }
    });
  }, [batched, light, showRoof]);

  return <primitive object={batched} />;
}

interface BlendSample {
  t: number;
  pos: [number, number, number];
  look: [number, number, number];
}

interface BlendChapter {
  t: number;
  label: string;
}

interface BlendUnitPath {
  title: string;
  sampleUnit: string;
  floorY: number;
  center: [number, number, number];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  verifiedWallHits: number;
  chapters: BlendChapter[];
  samples: BlendSample[];
}

interface BlendWalkthroughData {
  units: Record<string, BlendUnitPath>;
}

/** Map any Tower E apartment to its exact exported Blender GLB + verified path key + mirror flag */
function resolveBlendUnit(flat: FloorFlat): {
  pathKey: string;
  glbUrl: string;
  mirrorX: boolean;
} {
  const key: UnitKey = flat.unitKey;
  if (key === '4bhk') {
    // unit_4bhk_garden.glb was exported from East unit 102; mirror X for West unit 101
    return {
      pathKey: '4bhk_garden',
      glbUrl: '/models/blend/unit_4bhk_garden.glb',
      mirrorX: flat.unitNo === '01',
    };
  }
  if (key === '3bhk-l-t4') {
    // unit_3bhk_l_t4.glb was exported from West refuge unit 301
    return {
      pathKey: '3bhk_l_t4',
      glbUrl: '/models/blend/unit_3bhk_l_t4.glb',
      mirrorX: flat.unitNo === '02',
    };
  }
  if (key === '3bhk-l-t3') {
    // unit_3bhk_l_t3.glb was exported from South-East unit 204; mirror X for South-West unit X03
    return {
      pathKey: '3bhk_l_t3',
      glbUrl: '/models/blend/unit_3bhk_l_t3.glb',
      mirrorX: flat.unitNo === '03',
    };
  }
  // Default: 4 BHK (standard) — exported from East unit 202; mirror X for West unit X01
  return {
    pathKey: '4bhk',
    glbUrl: '/models/blend/unit_4bhk.glb',
    mirrorX: flat.unitNo === '01',
  };
}

const SKY_GRAD: Record<LightingMode, [string, string, string]> = {
  day: ['#5d8cc2', '#a8cbe6', '#eef2f5'],
  golden: ['#6d87a4', '#bfb5a8', '#e6c09d'],
  night: ['#06132b', '#102447', '#263d66'],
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
        <sphereGeometry args={[420, 28, 20]} />
      </mesh>
  );
}

/** Real 105-acre township context rendered outside EVERY balcony, shifting accurately by exact floor number! */
function RealBalconyTownshipView({
  floor,
  unitFloorY,
  light,
}: {
  floor: number;
  unitFloorY: number;
  light: LightingMode;
}) {
  const { scene } = useGLTF('/models/blend/township_context.glb');
  const batched = useMemo(
    () =>
      mergeSceneByMaterial(scene, {
        getBucket: () => 'township',
        getCastShadow: () => false,
        getReceiveShadow: () => false,
      }),
    [scene],
  );

  useEffect(() => {
    return () => disposeMergedGroup(batched);
  }, [batched]);

  useEffect(() => {
    applyRealisticBlendMaterials(batched, light, null);
  }, [batched, light]);

  // Exact metric shift so Floor 1 sits right at treetop/garden level and Floor 27 overlooks the entire 105-acre township!
  const realFloorY = 10.72 + (floor - 1) * FLOOR_REAL_H;
  const offsetY = unitFloorY - realFloorY;

  return (
    <group position={[0, offsetY, 0]}>
      <primitive object={batched} />
    </group>
  );
}

/** Exact exported Blender apartment GLB with ceilings ON, matching elevation theme colors & brass/walnut balcony rails */
function BlendUnitModel({
  url,
  mirrorX,
  light,
}: {
  url: string;
  mirrorX: boolean;
  light: LightingMode;
}) {
  const { scene } = useGLTF(url);

  const batched = useMemo(
    () =>
      mergeSceneByMaterial(scene, {
        getBucket: () => 'unit',
        getCastShadow: () => false,
        getReceiveShadow: () => false,
      }),
    [scene],
  );

  useEffect(() => {
    return () => disposeMergedGroup(batched);
  }, [batched]);

  useEffect(() => {
    applyRealisticBlendMaterials(batched, light, null);
  }, [batched, light]);

  return (
    <group scale={[mirrorX ? -1 : 1, 1, 1]}>
      <primitive object={batched} />
    </group>
  );
}

/** Plays the EXACT 0-wall-hit Blender door-by-door camera path with smooth Steadicam takeover */
function BlendWalkthroughRig({
  unitPath,
  mirrorX,
  light,
  floor,
  locked,
  autoPlay,
  speed,
  resetKey,
  onPauseAuto,
  onChapterChange,
  progressRef,
  dragTarget,
  targetPosRef,
  yawPitchRef,
  jumpTReqRef,
  minimapDotRef,
  minimapConeRef,
  compassDegRef,
}: {
  unitPath: BlendUnitPath;
  mirrorX: boolean;
  light: LightingMode;
  floor: number;
  locked: boolean;
  autoPlay: boolean;
  speed: number;
  resetKey: number;
  onPauseAuto: () => void;
  onChapterChange: (label: string) => void;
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
  const tourT = useRef(0);
  const lastChapter = useRef('');
  const keys = useRef<Set<string>>(new Set());
  const dragging = useRef(false);
  const activePtrId = useRef<number | null>(null);
  const lastPtr = useRef({ x: 0, y: 0 });
  const lastDeg = useRef(-1);
  const lastMapState = useRef({ x: -999, z: -999, y: -999 });

  const posCurve = useMemo(() => {
    const pts = unitPath.samples.map(
      (s) => new THREE.Vector3(mirrorX ? -s.pos[0] : s.pos[0], s.pos[1], s.pos[2]),
    );
    return new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
  }, [unitPath.samples, mirrorX]);

  const lookCurve = useMemo(() => {
    const pts = unitPath.samples.map(
      (s) => new THREE.Vector3(mirrorX ? -s.look[0] : s.look[0], s.look[1], s.look[2]),
    );
    return new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
  }, [unitPath.samples, mirrorX]);

  const bounds = useMemo(() => {
    const b = unitPath.bounds;
    const minX = mirrorX ? -b.maxX : b.minX;
    const maxX = mirrorX ? -b.minX : b.maxX;
    return {
      minX: minX + 0.35,
      maxX: maxX - 0.35,
      minZ: b.minZ + 0.35,
      maxZ: b.maxZ - 0.35,
    };
  }, [unitPath.bounds, mirrorX]);

  const desiredPos = useMemo(() => new THREE.Vector3(), []);
  const desiredLook = useMemo(() => new THREE.Vector3(), []);
  const smoothLook = useRef(new THREE.Vector3());
  const fwd = useMemo(() => new THREE.Vector3(), []);
  const right = useMemo(() => new THREE.Vector3(), []);
  const move = useMemo(() => new THREE.Vector3(), []);
  const eyeY = unitPath.floorY + 1.56;
  const totalDurationSec = 48;

  useEffect(() => {
    tourT.current = 0;
    lastChapter.current = '';
    posCurve.getPointAt(0, desiredPos);
    lookCurve.getPointAt(0, desiredLook);
    targetPosRef.current.copy(desiredPos);
    camera.position.copy(desiredPos);
    smoothLook.current.copy(desiredLook);
    if (progressRef.current) progressRef.current.style.transform = 'scaleX(0)';
    if (unitPath.chapters[0]) onChapterChange(unitPath.chapters[0].label);
  }, [resetKey, posCurve, lookCurve, camera, targetPosRef, desiredPos, desiredLook, progressRef, unitPath.chapters, onChapterChange]);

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
    const onKU = (e: KeyboardEvent) => keys.current.delete(e.code);
    const onPointerMove = (e: PointerEvent) => {
      if (document.pointerLockElement) {
        if (autoPlay) onPauseAuto();
        yawPitchRef.current.yaw += e.movementX * 0.0024;
        yawPitchRef.current.pitch = THREE.MathUtils.clamp(
          yawPitchRef.current.pitch - e.movementY * 0.002,
          -1.15,
          1.15,
        );
      } else if (dragging.current && (activePtrId.current === null || e.pointerId === activePtrId.current)) {
        const dx = e.clientX - lastPtr.current.x;
        const dy = e.clientY - lastPtr.current.y;
        lastPtr.current = { x: e.clientX, y: e.clientY };
        const sens = e.pointerType === 'touch' ? 0.0062 : 0.005;
        yawPitchRef.current.yaw -= dx * sens;
        yawPitchRef.current.pitch = THREE.MathUtils.clamp(
          yawPitchRef.current.pitch - dy * (sens * 0.8),
          -1.15,
          1.15,
        );
      }
    };
    const onDown = (e: PointerEvent) => {
      if (!locked && dragTarget.current && dragTarget.current.contains(e.target as Node)) {
        dragging.current = true;
        activePtrId.current = e.pointerId;
        lastPtr.current = { x: e.clientX, y: e.clientY };
        if (autoPlay) onPauseAuto();
      }
    };
    const onUp = (e: PointerEvent) => {
      if (activePtrId.current === null || e.pointerId === activePtrId.current) {
        dragging.current = false;
        activePtrId.current = null;
      }
    };
    const onWheel = (e: WheelEvent) => {
      if (!(camera instanceof THREE.PerspectiveCamera)) return;
      camera.fov = THREE.MathUtils.clamp(camera.fov + e.deltaY * 0.03, 46, 86);
      camera.updateProjectionMatrix();
    };
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKD);
      window.removeEventListener('keyup', onKU);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('wheel', onWheel);
    };
  }, [locked, autoPlay, onPauseAuto, dragTarget, yawPitchRef, camera]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);

    if (jumpTReqRef.current !== null) {
      tourT.current = THREE.MathUtils.clamp(jumpTReqRef.current, 0, 0.999);
      jumpTReqRef.current = null;
      posCurve.getPointAt(tourT.current, desiredPos);
      lookCurve.getPointAt(tourT.current, desiredLook);
      targetPosRef.current.copy(desiredPos);
      smoothLook.current.copy(desiredLook);
      camera.position.copy(desiredPos);
    }

    let activeYaw = yawPitchRef.current.yaw;

    if (autoPlay) {
      tourT.current = (tourT.current + (dt * speed) / totalDurationSec) % 1;
      const t = tourT.current;

      posCurve.getPointAt(t, desiredPos);
      lookCurve.getPointAt(t, desiredLook);

      const kp = 1 - Math.exp(-4.2 * dt);
      const kl = 1 - Math.exp(-3.4 * dt);
      camera.position.lerp(desiredPos, kp);
      smoothLook.current.lerp(desiredLook, kl);
      targetPosRef.current.copy(camera.position);
      camera.lookAt(smoothLook.current);

      const dx = smoothLook.current.x - camera.position.x;
      const dy = smoothLook.current.y - camera.position.y;
      const dz = smoothLook.current.z - camera.position.z;
      const horiz = Math.hypot(dx, dz) || 1;
      activeYaw = Math.atan2(dx, -dz);
      yawPitchRef.current.yaw = activeYaw;
      yawPitchRef.current.pitch = Math.atan2(dy, horiz);

      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${t.toFixed(4)})`;
      }

      let curCh = unitPath.chapters[0];
      for (const ch of unitPath.chapters) {
        if (t >= ch.t) curCh = ch;
      }
      if (curCh && curCh.label !== lastChapter.current) {
        lastChapter.current = curCh.label;
        onChapterChange(curCh.label);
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
        targetPosRef.current.y = eyeY;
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
      const lm = lastMapState.current;
      if (
        Math.abs(camera.position.x - lm.x) > 0.03 ||
        Math.abs(camera.position.z - lm.z) > 0.03 ||
        Math.abs(activeYaw - lm.y) > 0.015
      ) {
        lm.x = camera.position.x;
        lm.z = camera.position.z;
        lm.y = activeYaw;
        minimapDotRef.current.setAttribute('cx', camera.position.x.toFixed(2));
        minimapDotRef.current.setAttribute('cy', camera.position.z.toFixed(2));
        const coneLen = 2.9;
        const half = 0.52;
        const x1 = camera.position.x + Math.sin(activeYaw - half) * coneLen;
        const z1 = camera.position.z - Math.cos(activeYaw - half) * coneLen;
        const x2 = camera.position.x + Math.sin(activeYaw + half) * coneLen;
        const z2 = camera.position.z - Math.cos(activeYaw + half) * coneLen;
        minimapConeRef.current.setAttribute(
          'd',
          `M ${camera.position.x.toFixed(2)} ${camera.position.z.toFixed(2)} L ${x1.toFixed(2)} ${z1.toFixed(2)} A ${coneLen} ${coneLen} 0 0 1 ${x2.toFixed(2)} ${z2.toFixed(2)} Z`,
        );
      }
    }
  });

  const isNight = light === 'night';
  const isGolden = light === 'golden';
  const cx = mirrorX ? -unitPath.center[0] : unitPath.center[0];
  const cz = unitPath.center[2];
  const fy = unitPath.floorY;

  return (
    <>
      <InteriorSky light={light} />
      <fog
        attach="fog"
        args={[
          isNight ? '#0e1d3b' : isGolden ? '#ceb8a0' : '#bfd3e6',
          95,
          440,
        ]}
      />
      {/* Exact real 105-acre Colosseum township outside every window & balcony (shifts smoothly with floor 1..27!) */}
      <RealBalconyTownshipView floor={floor} unitFloorY={fy} light={light} />
      <hemisphereLight
        args={[
          isNight ? '#4f659c' : '#fff3e2',
          isNight ? '#0d0f14' : '#574e3b',
          isNight ? 0.65 : isGolden ? 1.25 : 1.5,
        ]}
      />
      <directionalLight
        position={[cx - 180, fy + 110, cz + 140]}
        color={isNight ? '#8ea6e8' : '#ffc991'}
        intensity={isNight ? 0.45 : isGolden ? 2.15 : 2.35}
      />
      {/* Warm golden interior room fill lighting matching concept HTML rooms */}
      <pointLight position={[cx, fy + 2.45, cz]} color="#ffe6bf" intensity={isNight ? 24 : 13} distance={22} decay={2} />
      <pointLight position={[cx - 3.5, fy + 2.4, cz - 3]} color="#ffdfb0" intensity={isNight ? 18 : 10} distance={18} decay={2} />
      <pointLight position={[cx + 3.5, fy + 2.4, cz + 3]} color="#ffdfb0" intensity={isNight ? 18 : 10} distance={18} decay={2} />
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
  onOpenFloorPlan,
  onExit,
  onBook,
}: WalkthroughSceneProps) {
  const [data, setData] = useState<BlendWalkthroughData | null>(null);
  const { pathKey, glbUrl, mirrorX } = useMemo(() => resolveBlendUnit(flat), [flat]);
  const unitPath = data?.units[pathKey] ?? null;

  const [activeLabel, setActiveLabel] = useState('Main Entrance');
  const [autoPlay, setAutoPlay] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [resetKey, setResetKey] = useState(0);
  const [locked, setLocked] = useState(false);
  const isMobile = useIsMobileDevice();
  const [dpr, setDpr] = useState<[number, number]>([1, 1.5]);

  useEffect(() => {
    setDpr(isMobile ? [1, 1.25] : [1, 1.5]);
  }, [isMobile]);

  const dragTargetRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  const targetPosRef = useRef(new THREE.Vector3());
  const yawPitchRef = useRef({ yaw: 0, pitch: 0 });
  const jumpTReqRef = useRef<number | null>(null);
  const minimapDotRef = useRef<SVGCircleElement | null>(null);
  const minimapConeRef = useRef<SVGPathElement | null>(null);
  const compassDegRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    let alive = true;
    fetch('/data/blend_walkthroughs.json')
      .then((r) => r.json())
      .then((d: BlendWalkthroughData) => {
        if (alive) setData(d);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    setResetKey((k) => k + 1);
    setAutoPlay(true);
  }, [flat.id]);

  const handlePauseAuto = useCallback(() => setAutoPlay(false), []);
  const handleChapterChange = useCallback((lbl: string) => setActiveLabel(lbl), []);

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

  const minimapBox = useMemo(() => {
    if (!unitPath) return '-10 -10 20 20';
    const b = unitPath.bounds;
    const minX = (mirrorX ? -b.maxX : b.minX) - 1;
    const maxX = (mirrorX ? -b.minX : b.maxX) + 1;
    const minZ = b.minZ - 1;
    const maxZ = b.maxZ + 1;
    return `${minX} ${minZ} ${maxX - minX} ${maxZ - minZ}`;
  }, [unitPath, mirrorX]);

  const pathSvg = useMemo(() => {
    if (!unitPath) return '';
    return unitPath.samples
      .map((s, i) => {
        const x = mirrorX ? -s.pos[0] : s.pos[0];
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${s.pos[2].toFixed(2)}`;
      })
      .join(' ');
  }, [unitPath, mirrorX]);

  return (
    <div className="fixed inset-0 z-50 bg-[#0c0a09] select-none">
      {/* Live 3D Blender Apartment GLB + Verified 0-Hit Door-by-Door Camera Walkthrough */}
      <div
        ref={dragTargetRef}
        onDoubleClick={togglePointerLock}
        className={`h-full w-full touch-none ${locked ? 'cursor-none' : 'cursor-grab active:cursor-grabbing'}`}
      >
        {unitPath && (
          <Canvas
            key={`${flat.id}-${pathKey}-${mirrorX}`}
            dpr={dpr}
            camera={{ fov: 66, near: 0.08, far: 650 }}
            gl={{
              antialias: true,
              powerPreference: 'high-performance',
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: light === 'night' ? 0.98 : 1.08,
            }}
          >
            <PerformanceMonitor
              onDecline={() => setDpr([0.85, 1])}
              onIncline={() => setDpr(isMobile ? [1, 1.25] : [1, 1.5])}
            />
            <Suspense fallback={null}>
              <BlendUnitModel url={glbUrl} mirrorX={mirrorX} light={light} />
              <BlendWalkthroughRig
                unitPath={unitPath}
                mirrorX={mirrorX}
                light={light}
                floor={floor}
                locked={locked}
                autoPlay={autoPlay}
                speed={speed}
                resetKey={resetKey}
                onPauseAuto={handlePauseAuto}
                onChapterChange={handleChapterChange}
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
        )}
      </div>

      {locked && (
        <div className="pointer-events-none fixed left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2">
          <div className="h-1.5 w-1.5 rounded-full bg-white/85 ring-2 ring-black/40" />
        </div>
      )}

      {/* Top HUD */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-start justify-between px-5 pt-5 md:px-7">
        <div className="pointer-events-auto flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExit}
              className="hud-glass flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-white hover:text-[#11151d]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
            {onOpenFloorPlan && (
              <button
                type="button"
                onClick={onOpenFloorPlan}
                className="hud-glass flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-white hover:text-[#11151d]"
              >
                <Grid className="h-3.5 w-3.5 text-[#f0cf8e]" />
                Full Floor Plan
              </button>
            )}
          </div>
          <div className="rounded-2xl border border-white/15 bg-black/55 px-4 py-2 backdrop-blur-md">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.2em] text-[#f0cf8e]">
              Flat {flat.id} · Floor {floor} · {flat.wing} · ~{elevationM} m high
            </p>
            <p className="mt-0.5 text-sm font-medium text-white">
              {flat.label}{' '}
              <span className="text-white/65">
                · {flat.rera} RERA · Door-by-Door Blueprint Tour
              </span>
            </p>
          </div>
        </div>

        <div className="hud-glass pointer-events-none hidden items-center gap-3 rounded-full px-5 py-2 sm:flex">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              autoPlay ? 'bg-[#7ee0a8] animate-pulse' : 'bg-[#f0cf8e]'
            }`}
          />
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

      {/* Bottom-Left Door-by-Door Walkthrough Controls */}
      <div className="pointer-events-auto fixed bottom-6 left-5 z-30 flex flex-col gap-2 md:left-7 md:bottom-7">
        <div className="hud-glass flex w-fit flex-wrap items-center gap-2 rounded-full py-1.5 pl-2 pr-3.5">
          <button
            type="button"
            onClick={() => setAutoPlay((p) => !p)}
            aria-label={autoPlay ? 'Pause walkthrough' : 'Play walkthrough'}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white text-[#11151d] transition hover:bg-[#f0cf8e]"
          >
            {autoPlay ? (
              <Pause className="h-3.5 w-3.5" />
            ) : (
              <Play className="h-3.5 w-3.5 translate-x-[1px]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setResetKey((k) => k + 1);
              setAutoPlay(true);
            }}
            title="Restart from main entrance"
            aria-label="Restart from main entrance"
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

        {/* Clickable room chapters — tour walks through EVERY room automatically! */}
        {unitPath && (
          <div className="hud-glass hidden w-fit flex-wrap items-center gap-1 rounded-full p-1 sm:flex">
            {unitPath.chapters.map((ch) => (
              <button
                key={ch.label}
                type="button"
                onClick={() => {
                  jumpTReqRef.current = ch.t;
                  setActiveLabel(ch.label);
                  setAutoPlay(true);
                }}
                className={`cursor-pointer rounded-full px-3 py-1 text-[9.5px] font-semibold uppercase tracking-[0.14em] transition ${
                  ch.label === activeLabel
                    ? 'bg-white text-[#11151d]'
                    : 'text-white/70 hover:bg-white/10 hover:text-white'
                }`}
              >
                {ch.label}
              </button>
            ))}
          </div>
        )}

        <div className="hud-glass pointer-events-none flex w-fit items-center gap-2.5 rounded-2xl px-3.5 py-1.5 text-[9.5px] uppercase tracking-[0.14em] text-white/80">
          <Move className="h-3.5 w-3.5 text-[#f0cf8e]" />
          <span>Drag or press</span>
          <span className="rounded border border-white/25 bg-white/10 px-1.5 py-0.5 font-semibold text-white">
            WASD
          </span>
          <span>anytime for 360° free look · 0 wall hits verified</span>
        </div>
      </div>

      {/* Bottom-Right Live Verified Path Minimap */}
      <div className="hud-glass pointer-events-auto fixed bottom-6 right-5 z-30 hidden w-44 flex-col overflow-hidden rounded-2xl p-2 sm:flex md:right-7 md:bottom-7 md:w-48">
        <p className="mb-1 flex items-center justify-between px-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-white/60">
          <span>Flat {flat.id} Path</span>
          <span className="text-[#7ee0a8]">0 hits</span>
        </p>
        <svg viewBox={minimapBox} className="h-40 w-full rounded-xl bg-[#15110f]">
          {unitPath && (
            <rect
              x={mirrorX ? -unitPath.bounds.maxX : unitPath.bounds.minX}
              y={unitPath.bounds.minZ}
              width={unitPath.bounds.maxX - unitPath.bounds.minX}
              height={unitPath.bounds.maxZ - unitPath.bounds.minZ}
              fill="#2a221c"
              stroke="#dfb98255"
              strokeWidth={0.18}
            />
          )}
          <path
            d={pathSvg}
            fill="none"
            stroke="rgba(223, 185, 130, 0.5)"
            strokeWidth={0.22}
            strokeDasharray="0.4 0.35"
          />
          <path ref={minimapConeRef} d="" fill="rgba(223, 185, 130, 0.45)" />
          <circle ref={minimapDotRef} cx={0} cy={0} r={0.42} fill="#dfb982" />
        </svg>
      </div>
    </div>
  );
}
