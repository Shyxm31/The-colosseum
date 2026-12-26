'use client';

import { ComponentRef, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, PerformanceMonitor, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import {
  ArrowLeft,
  Compass,
  Eye,
  EyeOff,
  Footprints,
  Grid,
  Layers,
  X,
} from 'lucide-react';
import {
  REFUGE_FLOORS,
  TOTAL_FLOORS,
  getTowerFloorPlan,
  type FloorFlat,
} from '@/data/project';
import type { LightingMode } from '@/data/interiors';
import { applyRealisticBlendMaterials } from '@/lib/blendMaterials';
import { disposeMergedGroup, mergeSceneByMaterial } from '@/lib/mergeSceneByMaterial';
import { ShadowBakeTrigger, useIsMobileDevice } from '@/lib/devicePerf';

export interface FullFloorPlanViewProps {
  floor: number;
  light: LightingMode;
  onChangeFloor: (floor: number) => void;
  onChangeLight: (light: LightingMode) => void;
  onEnterWalkthrough: (flat: FloorFlat) => void;
  onClose: () => void;
  onBook: () => void;
}

/** Determine which Blender floor GLB + elevation matches any Tower E floor (1–27) */
function floorGlbSpec(floor: number): {
  url: string;
  overlayUrl?: string;
  floorY: number;
  hideUnit203?: boolean;
  label: string;
  badge: string;
} {
  if (floor === 1) {
    return {
      url: '/models/blend/floor_01_garden.glb',
      floorY: 10.72,
      label: 'Floor 1 · Garden Residences',
      badge: '2 × 4 BHK Garden',
    };
  }
  if (floor === 16 || floor === 17) {
    return {
      url: '/models/blend/floor_02_typical.glb',
      overlayUrl: '/models/blend/floor_16_firetank.glb',
      floorY: 13.87,
      hideUnit203: true,
      label: `Floor ${floor} · Fire Tank Level`,
      badge: '2 × 4 BHK · 1 × 3 BHK L T3 · Fire Tank',
    };
  }
  if (REFUGE_FLOORS.has(floor)) {
    return {
      url: '/models/blend/floor_03_refuge.glb',
      floorY: 16.86,
      label: `Floor ${floor} · Refuge Floor`,
      badge: '3 BHK L T4 · Refuge Deck · 4 BHK · 2 × 3 BHK L T3',
    };
  }
  return {
    url: '/models/blend/floor_02_typical.glb',
    floorY: 13.87,
    label: floor === 27 ? 'Floor 27 · Crown Residence' : `Floor ${floor} · Typical Floor`,
    badge: '2 × 4 BHK · 2 × 3 BHK L T3',
  };
}

/** World-space apartment focus centers in colosseum_tower_e.blend (Three.js Y-up: X, floorY, -Y_blend) */
function focusCenterForFlat(flat: FloorFlat, floorY: number): [number, number, number] {
  if (flat.unitNo === '01') return [-16.2, floorY + 0.8, -1.5];
  if (flat.unitNo === '02') return [16.2, floorY + 0.8, -1.5];
  if (flat.unitNo === '03') return [-7.4, floorY + 0.8, 11.8];
  return [7.4, floorY + 0.8, 11.8];
}

function floorPlateBucket(obj: THREE.Mesh): string {
  const nm = `${obj.name} ${obj.parent?.name ?? ''}`;
  if (nm.includes('Ceiling_') || nm.includes('LED_Panels_')) return 'ceiling';
  if (nm.includes('F02_203')) return 'f203';
  return 'main';
}

function FloorPlateScene({
  url,
  overlayUrl,
  hideUnit203,
  showCeilings,
  light,
}: {
  url: string;
  overlayUrl?: string;
  hideUnit203?: boolean;
  showCeilings: boolean;
  light: LightingMode;
}) {
  const main = useGLTF(url);
  const overlay = useGLTF(overlayUrl ?? '/models/blend/floor_16_firetank.glb');

  const mainClone = useMemo(
    () =>
      mergeSceneByMaterial(main.scene, {
        getBucket: floorPlateBucket,
        getCastShadow: (obj) => floorPlateBucket(obj) !== 'ceiling',
        getReceiveShadow: () => true,
      }),
    [main.scene],
  );

  const overlayClone = useMemo(
    () =>
      mergeSceneByMaterial(overlay.scene, {
        getBucket: () => 'overlay',
        getCastShadow: () => true,
        getReceiveShadow: () => true,
      }),
    [overlay.scene],
  );

  useEffect(() => {
    return () => {
      disposeMergedGroup(mainClone);
      disposeMergedGroup(overlayClone);
    };
  }, [mainClone, overlayClone]);

  useEffect(() => {
    applyRealisticBlendMaterials(mainClone, light, null);
    if (overlayUrl) applyRealisticBlendMaterials(overlayClone, light, null);
  }, [mainClone, overlayClone, overlayUrl, light]);

  useEffect(() => {
    mainClone.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const b = obj.userData.bucket;
      if (b === 'ceiling') {
        obj.visible = showCeilings;
      } else if (b === 'f203') {
        obj.visible = !hideUnit203;
      } else {
        obj.visible = true;
      }
    });
  }, [mainClone, showCeilings, hideUnit203]);

  return (
    <group>
      <primitive object={mainClone} />
      {overlayUrl && <primitive object={overlayClone} />}
    </group>
  );
}

function FloorPlanCamera({
  floorY,
  viewMode,
  focusTarget,
  focusKey,
}: {
  floorY: number;
  viewMode: 'top' | 'iso';
  focusTarget: [number, number, number] | null;
  focusKey: number;
}) {
  const { camera } = useThree();
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const droneT = useRef(0);
  const droneActive = useRef(true);
  const posCurveRef = useRef<THREE.CatmullRomCurve3 | null>(null);
  const tgtCurveRef = useRef<THREE.CatmullRomCurve3 | null>(null);
  const mountedRef = useRef(false);
  const tmpPos = useMemo(() => new THREE.Vector3(), []);
  const tmpTgt = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const endTgt = new THREE.Vector3();
    const endPos = new THREE.Vector3();

    if (focusTarget) {
      const [fx, fy, fz] = focusTarget;
      endTgt.set(fx, fy, fz);
      if (viewMode === 'top') {
        endPos.set(fx, fy + 22, fz + 0.01);
      } else {
        endPos.set(fx + 10.5, fy + 16.5, fz + 15.5);
      }
    } else if (viewMode === 'top') {
      endTgt.set(0, floorY, 2.8);
      endPos.set(0, floorY + 52, 2.81);
    } else {
      endTgt.set(0, floorY + 0.5, 2.8);
      endPos.set(-22, floorY + 29, 34);
    }

    // Start from dramatic building-elevation drone establishing shot on initial open!
    const startPos = mountedRef.current
      ? camera.position.clone()
      : new THREE.Vector3(-42, floorY + 28, 62);
    const startTgt = mountedRef.current && controls.current
      ? controls.current.target.clone()
      : new THREE.Vector3(0, floorY - 3.5, 0);

    if (!mountedRef.current) {
      camera.position.copy(startPos);
      mountedRef.current = true;
    }

    // Arc gracefully UP & OVER like an architectural drone shot before settling on the floor plan
    const midPos = startPos.clone().lerp(endPos, 0.45);
    midPos.y = Math.max(startPos.y, endPos.y) + (focusTarget ? 4.5 : 8.5);
    const midTgt = startTgt.clone().lerp(endTgt, 0.55);

    posCurveRef.current = new THREE.CatmullRomCurve3(
      [startPos, midPos, endPos],
      false,
      'centripetal',
      0.5,
    );
    tgtCurveRef.current = new THREE.CatmullRomCurve3(
      [startTgt, midTgt, endTgt],
      false,
      'centripetal',
      0.5,
    );
    droneT.current = 0;
    droneActive.current = true;
  }, [floorY, viewMode, focusTarget, focusKey, camera]);

  useFrame((_, rawDt) => {
    const c = controls.current;
    if (!c || !droneActive.current || !posCurveRef.current || !tgtCurveRef.current) return;
    const dt = Math.min(rawDt, 0.05);
    const dur = 1.65;
    droneT.current = Math.min(1, droneT.current + dt / dur);
    // Silky cubic ease-in-out drone curve
    const t = droneT.current;
    const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    posCurveRef.current.getPointAt(eased, tmpPos);
    tgtCurveRef.current.getPointAt(eased, tmpTgt);
    camera.position.copy(tmpPos);
    c.target.copy(tmpTgt);
    c.update();
    if (droneT.current >= 1) droneActive.current = false;
  });

  return (
    <OrbitControls
      ref={controls}
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI / 2.02}
      minDistance={9}
      maxDistance={120}
      onStart={() => {
        droneActive.current = false;
      }}
    />
  );
}

export default function FullFloorPlanView({
  floor,
  light,
  onChangeFloor,
  onChangeLight,
  onEnterWalkthrough,
  onClose,
  onBook,
}: FullFloorPlanViewProps) {
  const [viewMode, setViewMode] = useState<'top' | 'iso'>('top');
  const [showCeilings, setShowCeilings] = useState(false);
  const [focusedFlatId, setFocusedFlatId] = useState<string | null>(null);
  const [focusKey, setFocusKey] = useState(0);
  const [mobileFloorsOpen, setMobileFloorsOpen] = useState(false);
  const isMobile = useIsMobileDevice();
  const [dpr, setDpr] = useState<[number, number]>([1, 1.5]);

  useEffect(() => {
    setDpr(isMobile ? [1, 1.25] : [1, 1.5]);
  }, [isMobile]);

  const spec = useMemo(() => floorGlbSpec(floor), [floor]);
  const plan = useMemo(() => getTowerFloorPlan(floor), [floor]);
  const focusedFlat = useMemo(
    () => (focusedFlatId ? plan.flats.find((f) => f.id === focusedFlatId) ?? null : null),
    [plan.flats, focusedFlatId],
  );
  const focusTarget = useMemo(
    () => (focusedFlat ? focusCenterForFlat(focusedFlat, spec.floorY) : null),
    [focusedFlat, spec.floorY],
  );

  useEffect(() => {
    setFocusedFlatId(null);
    setFocusKey((k) => k + 1);
  }, [floor]);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [onClose]);

  const isNight = light === 'night';
  const isGolden = light === 'golden';

  return (
    <div className="fixed inset-0 z-50 touch-none bg-[#0d1015] select-none">
      {/* Live Full-Scale Blender Floor Plan 3D Canvas */}
      <Canvas
        shadows
        dpr={dpr}
        camera={{ fov: 44, near: 0.25, far: 250, position: [0, spec.floorY + 52, 2.81] }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: isNight ? 0.96 : 1.1,
        }}
      >
        <PerformanceMonitor
          onDecline={() => setDpr([0.85, 1])}
          onIncline={() => setDpr(isMobile ? [1, 1.25] : [1, 1.5])}
        />
        <ShadowBakeTrigger triggerKey={`${light}-${floor}-${showCeilings}`} />
        <color attach="background" args={[isNight ? '#0a1324' : isGolden ? '#1a1510' : '#262b30']} />
        <ambientLight intensity={isNight ? 0.35 : 0.65} />
        <hemisphereLight
          args={[
            isNight ? '#5c72ad' : '#fff5e6',
            isNight ? '#151820' : '#4a433a',
            isNight ? 0.65 : 1.05,
          ]}
        />
        <directionalLight
          position={[-24, spec.floorY + 42, 24]}
          color={isGolden ? '#ffd19c' : isNight ? '#8ca8eb' : '#ffffff'}
          intensity={isNight ? 0.7 : 1.9}
          castShadow
          shadow-mapSize={[1024, 1024]}
        />
        <Suspense fallback={null}>
          <FloorPlateScene
            url={spec.url}
            overlayUrl={spec.overlayUrl}
            hideUnit203={spec.hideUnit203}
            showCeilings={showCeilings}
            light={light}
          />
          <FloorPlanCamera
            floorY={spec.floorY}
            viewMode={viewMode}
            focusTarget={focusTarget}
            focusKey={focusKey}
          />
        </Suspense>
      </Canvas>

      {/* Top Header */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-wrap items-start justify-between gap-3 px-5 pt-5 md:px-7">
        <div className="pointer-events-auto flex flex-col gap-2">
          <button
            type="button"
            onClick={onClose}
            className="hud-glass flex w-fit cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-white hover:text-[#11151d]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Tower E
          </button>
          <div className="rounded-2xl border border-white/15 bg-black/55 px-4 py-2 backdrop-blur-md">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.22em] text-[#f0cf8e]">
              Full Floor Plan · Blender Blueprint
            </p>
            <h2 className="serif mt-0.5 text-2xl font-medium leading-tight text-white">
              {spec.label}
            </h2>
            <p className="text-[11px] text-white/65">{spec.badge}</p>
          </div>
        </div>

        {/* Center View Mode Switcher */}
        <div className="hud-glass pointer-events-auto flex items-center gap-1 rounded-full p-1">
          <button
            type="button"
            onClick={() => {
              setViewMode('top');
              setFocusedFlatId(null);
              setFocusKey((k) => k + 1);
            }}
            className={`flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] transition ${
              viewMode === 'top' && !focusedFlat
                ? 'bg-white text-[#11151d]'
                : 'text-white/75 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Grid className="h-3.5 w-3.5" />
            Top-Down Plan
          </button>
          <button
            type="button"
            onClick={() => {
              setViewMode('iso');
              setFocusKey((k) => k + 1);
            }}
            className={`flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] transition ${
              viewMode === 'iso'
                ? 'bg-white text-[#11151d]'
                : 'text-white/75 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            3D Cutaway
          </button>
          <button
            type="button"
            onClick={() => setShowCeilings((s) => !s)}
            className={`flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] transition ${
              showCeilings ? 'bg-[#f0cf8e] text-[#11151d]' : 'text-white/75 hover:bg-white/10'
            }`}
          >
            {showCeilings ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            Ceiling
          </button>
        </div>

        {/* Right Controls */}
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
            onClick={onBook}
            className="hud-pill-white cursor-pointer rounded-full px-5 py-2 text-[10.5px] font-semibold uppercase tracking-[0.16em]"
          >
            Book a viewing
          </button>
        </div>
      </header>

      {/* Mobile Floor Picker Toggle Button */}
      <button
        type="button"
        onClick={() => setMobileFloorsOpen(true)}
        className="hud-glass pointer-events-auto fixed right-4 top-20 z-30 flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#f0cf8e] md:hidden"
      >
        <Layers className="h-3.5 w-3.5" />
        Floor {floor}
      </button>

      {/* Right-Hand Floor Picker (ALL 27 floors!) */}
      <aside
        className={`hud-glass hud-scroll pointer-events-auto fixed right-5 top-28 z-40 flex max-h-[calc(100dvh-160px)] w-52 flex-col overflow-y-auto rounded-2xl p-2.5 md:right-7 md:z-30 md:flex ${
          mobileFloorsOpen ? 'flex' : 'hidden'
        }`}
      >
        <div className="flex items-center justify-between px-2 pb-1.5">
          <p className="text-[9.5px] font-semibold uppercase tracking-[0.2em] text-[#f0cf8e]">
            Choose Floor (1–27)
          </p>
          <button
            type="button"
            onClick={() => setMobileFloorsOpen(false)}
            aria-label="Close floor picker"
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-white/70 hover:bg-white/15 md:hidden"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="flex flex-col gap-0.5">
          {Array.from({ length: TOTAL_FLOORS }, (_, idx) => TOTAL_FLOORS - idx).map((fl) => {
            const isSel = fl === floor;
            const tag =
              fl === 1
                ? 'Garden'
                : fl === 16 || fl === 17
                  ? 'Fire Tank'
                  : REFUGE_FLOORS.has(fl)
                    ? 'Refuge'
                    : fl === 27
                      ? 'Crown'
                      : 'Typical';
            return (
              <button
                key={fl}
                type="button"
                onClick={() => {
                  onChangeFloor(fl);
                  setMobileFloorsOpen(false);
                }}
                className={`flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                  isSel
                    ? 'bg-white font-semibold text-[#11151d]'
                    : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span>Floor {fl}</span>
                <span
                  className={`text-[9.5px] uppercase tracking-[0.1em] ${
                    isSel ? 'text-[#11151d]/65' : 'text-white/45'
                  }`}
                >
                  {tag}
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Bottom Apartment Cards — Focus Plan OR Enter Door-by-Door Walkthrough! */}
      <div className="pointer-events-auto fixed bottom-4 left-4 right-4 z-30 flex flex-col gap-2 md:bottom-7 md:left-7 md:right-auto md:max-w-[calc(100vw-16rem)]">
        <div className="flex items-stretch gap-2 overflow-x-auto pb-1 md:flex-wrap md:gap-2.5 md:overflow-visible md:pb-0">
          {plan.flats.map((flat) => {
            const isSel = focusedFlatId === flat.id;
            return (
              <div
                key={flat.id}
                className={`hud-glass flex min-w-[180px] shrink-0 flex-col gap-2 rounded-2xl p-3 transition md:min-w-[205px] ${
                  isSel ? 'border-[#f0cf8e] ring-1 ring-[#f0cf8e]/50' : ''
                }`}
              >
                <div>
                  <p className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-[#f0cf8e]">
                    {flat.wing}
                  </p>
                  <p className="text-sm font-semibold text-white">
                    Flat {flat.id} · {flat.label}
                  </p>
                  <p className="text-[10.5px] text-white/60">{flat.rera} RERA</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setFocusedFlatId(flat.id);
                      setFocusKey((k) => k + 1);
                    }}
                    className="flex-1 cursor-pointer rounded-full border border-white/22 bg-white/8 px-3 py-1.5 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-white/20"
                  >
                    Zoom Plan
                  </button>
                  <button
                    type="button"
                    onClick={() => onEnterWalkthrough(flat)}
                    className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-full bg-white px-3 py-1.5 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#11151d] transition hover:bg-[#f0cf8e]"
                  >
                    <Footprints className="h-3 w-3" />
                    Walk In
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="pointer-events-none hidden w-fit items-center gap-2 rounded-full border border-white/14 bg-black/45 px-3.5 py-1 text-[9.5px] uppercase tracking-[0.16em] text-white/75 backdrop-blur-md sm:flex">
          <Compass className="h-3.5 w-3.5 text-[#f0cf8e]" />
          <span>Drag to orbit · Scroll to zoom · Click Walk In for verified door-by-door tour</span>
        </div>
      </div>
    </div>
  );
}
