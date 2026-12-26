'use client';

import {
  ComponentRef,
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls, PerformanceMonitor, Stars } from '@react-three/drei';
import * as THREE from 'three';
import { ShadowBakeTrigger, useIsMobileDevice } from '@/lib/devicePerf';
import Tower, {
  FLOOR_H,
  PODIUM_H,
  TOWER_FLOOR_CENTER_Z,
  floorBaseWorldY,
  floorCenterY,
} from './Tower';
import InBuildingFloorPlan, {
  flatCenterWorldPos,
  flatRoomWorldPos,
  pickHotspotRooms,
} from './InBuildingFloorPlan';
import { MiniPlanThumb } from './MiniPlanThumb';
import {
  ARRIVAL_STOPS,
  getTowerFloorPlan,
  type Availability,
  type FloorFlat,
} from '@/data/project';
import { INTERIORS, type InteriorRoom } from '@/data/interiors';
import type { Light } from '@/data/units';
import { buildFlatTourRig, buildFloorOverviewCurve } from '@/lib/tourPath';

interface SceneProps {
  light: Light;
  active: boolean;
  /** When set, slices Tower E below this floor and shows the real multi-flat cutaway on the building */
  sliceFloor: number | null;
  selectedFloor: number | null;
  hoveredFloor: number | null;
  onHoverFloor: (floor: number | null) => void;
  onSelectFloor: (floor: number) => void;
  /** Selected apartment ID inside the sliced floor (e.g. "2701") for in-building apartment tour */
  selectedFlatId: string | null;
  hoveredFlatId: string | null;
  onHoverFlat: (id: string | null) => void;
  onSelectFlat: (flat: FloorFlat) => void;
  onSelectRoom: (
    flat: FloorFlat,
    room: InteriorRoom,
    index: number,
    rooms: InteriorRoom[],
  ) => void;
  arrivalMode: boolean;
  activeStopId: string;
  onPickStop: (id: string) => void;
  focusKey: number;
  /** Direct DOM ref to compass SVG icon so camera dragging triggers zero React re-renders */
  compassRef?: React.RefObject<SVGSVGElement | null>;
  /** Smooth automatic cinematic camera walkthrough controls for floor plan & apartments */
  tourPlaying?: boolean;
  tourSpeed?: number;
  tourResetKey?: number;
  onTourPause?: () => void;
  onTourLabelChange?: (label: string) => void;
  tourProgressRef?: React.RefObject<HTMLDivElement | null>;
}

const SKY_GRADIENTS: Record<Light, [string, string, string]> = {
  day: ['#5d8cc2', '#a8cbe6', '#e9eef2'],
  golden: ['#a49f99', '#cbb7a3', '#e5c8ab'],
  night: ['#0a1a35', '#14284c', '#263c62'],
};

const LIGHTS = {
  day: {
    bg: '#b7cde0',
    fog: '#c4d8e8',
    amb: 0.48,
    sun: '#fff5e6',
    sunInt: 2.5,
    sunPos: [28, 38, 22] as [number, number, number],
    hemiSky: '#dfeeff',
    hemiGround: '#5f6956',
    env: 0.9,
  },
  golden: {
    bg: '#d9bfa5',
    fog: '#ccb39c',
    amb: 0.4,
    sun: '#ffcca0',
    sunInt: 2.65,
    sunPos: [-32, 22, 28] as [number, number, number],
    hemiSky: '#c9c2ba',
    hemiGround: '#3d3423',
    env: 0.72,
  },
  night: {
    bg: '#0c182f',
    fog: '#152544',
    amb: 0.22,
    sun: '#8ea6e8',
    sunInt: 0.72,
    sunPos: [-22, 28, 18] as [number, number, number],
    hemiSky: '#3f5785',
    hemiGround: '#0d0c0a',
    env: 0.24,
  },
} as const;

function dotColor(status: Availability) {
  if (status === 'Available') return 'bg-[#7ee0a8]';
  if (status === 'Reserved') return 'bg-[#f3c669]';
  return 'bg-[#e37d72]';
}

function GradientSky({ light }: { light: Light }) {
  const mat = useMemo(() => {
    const [top, mid, horizon] = SKY_GRADIENTS[light];
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color(top) },
        uMid: { value: new THREE.Color(mid) },
        uHorizon: { value: new THREE.Color(horizon) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;
          vec3 col = h < 0.16
            ? mix(uHorizon, uMid, clamp((h + 0.04) / 0.20, 0.0, 1.0))
            : mix(uMid, uTop, clamp((h - 0.16) / 0.56, 0.0, 1.0));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
  }, [light]);

  return (
    <mesh material={mat}>
      <sphereGeometry args={[180, 32, 24]} />
    </mesh>
  );
}

/** Unified cinematic camera rig with butter-smooth Catmull-Rom walkthroughs for every floor & apartment */
function CameraRig({
  sliceFloor,
  selectedFloor,
  selectedFlatId,
  arrivalMode,
  activeStopId,
  focusKey,
  compassRef,
  tourPlaying = false,
  tourSpeed = 1,
  tourResetKey = 0,
  onTourPause,
  onTourLabelChange,
  tourProgressRef,
}: {
  sliceFloor: number | null;
  selectedFloor: number | null;
  selectedFlatId: string | null;
  arrivalMode: boolean;
  activeStopId: string;
  focusKey: number;
  compassRef?: React.RefObject<SVGSVGElement | null>;
  tourPlaying?: boolean;
  tourSpeed?: number;
  tourResetKey?: number;
  onTourPause?: () => void;
  onTourLabelChange?: (label: string) => void;
  tourProgressRef?: React.RefObject<HTMLDivElement | null>;
}) {
  const camera = useThree((s) => s.camera);
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const flying = useRef(true);
  const lastHeading = useRef(-999);
  const goalPos = useRef(new THREE.Vector3(5.0, 17.5, 56));
  const goalTgt = useRef(new THREE.Vector3(0, 16.2, 0));
  const droneT = useRef(0);
  const dronePosCurve = useRef<THREE.CatmullRomCurve3 | null>(null);
  const droneTgtCurve = useRef<THREE.CatmullRomCurve3 | null>(null);
  const droneDuration = useRef(1.85);
  const tourT = useRef(0);
  const lastStopLabel = useRef('');
  const desiredPos = useMemo(() => new THREE.Vector3(), []);
  const desiredLook = useMemo(() => new THREE.Vector3(), []);

  // Build smooth spline curve whenever active floor or apartment changes
  const flatTour = useMemo(() => {
    if (sliceFloor === null || !selectedFlatId || arrivalMode) return null;
    const baseY = PODIUM_H + (sliceFloor - 1) * FLOOR_H;
    const plan = getTowerFloorPlan(sliceFloor);
    const flat = plan.flats.find((f) => f.id === selectedFlatId);
    if (!flat) return null;
    return buildFlatTourRig(flat, baseY);
  }, [sliceFloor, selectedFlatId, arrivalMode]);

  const floorTour = useMemo(() => {
    if (sliceFloor === null || selectedFlatId || arrivalMode) return null;
    const baseY = PODIUM_H + (sliceFloor - 1) * FLOOR_H;
    return buildFloorOverviewCurve(baseY);
  }, [sliceFloor, selectedFlatId, arrivalMode]);

  // Reset walkthrough progress cleanly when switching floor/flat or pressing Replay
  useEffect(() => {
    tourT.current = 0;
    lastStopLabel.current = '';
    if (tourProgressRef?.current) {
      tourProgressRef.current.style.transform = 'scaleX(0)';
    }
  }, [sliceFloor, selectedFlatId, tourResetKey, tourProgressRef]);

  useEffect(() => {
    const startPos = camera.position.clone();
    const startTgt = controls.current ? controls.current.target.clone() : new THREE.Vector3(0, 16, 0);

    if (arrivalMode) {
      const stop = ARRIVAL_STOPS.find((s) => s.id === activeStopId) ?? ARRIVAL_STOPS[0];
      goalPos.current.set(...stop.camPos);
      goalTgt.current.set(...stop.camTarget);
      droneDuration.current = 1.6;
    } else if (sliceFloor !== null) {
      const baseY = floorBaseWorldY(sliceFloor);
      const plan = getTowerFloorPlan(sliceFloor);
      const flat = selectedFlatId
        ? plan.flats.find((f) => f.id === selectedFlatId) ?? null
        : null;

      if (flat) {
        goalPos.current.set(flat.x + 1.1, baseY + 5.8, flat.z + TOWER_FLOOR_CENTER_Z + 3.2);
        goalTgt.current.set(flat.x, baseY + 0.25, flat.z + TOWER_FLOOR_CENTER_Z - 1.2);
        droneDuration.current = 1.35;
      } else {
        goalPos.current.set(1.2, baseY + 12.6, TOWER_FLOOR_CENTER_Z + 12.2);
        goalTgt.current.set(0, baseY + 0.25, TOWER_FLOOR_CENTER_Z);
        droneDuration.current = 1.85;
      }
    } else if (selectedFloor !== null) {
      const fy = floorCenterY(selectedFloor);
      goalPos.current.set(14.5, fy + 3.0, TOWER_FLOOR_CENTER_Z + 25.5);
      goalTgt.current.set(0, fy, TOWER_FLOOR_CENTER_Z);
      droneDuration.current = 1.35;
    } else {
      goalPos.current.set(5.0, 17.5, 56);
      goalTgt.current.set(0, 15.8, TOWER_FLOOR_CENTER_Z);
      droneDuration.current = 1.75;
    }

    // Build graceful sweeping DJI-style drone arc (sweeps outward & upward over building before gliding onto target!)
    const dist = startPos.distanceTo(goalPos.current);
    const arcLift = Math.min(14, Math.max(2.5, dist * 0.24));
    const sideSwing = sliceFloor !== null && !selectedFlatId ? 7.5 : 0;
    const midPos = startPos.clone().lerp(goalPos.current, 0.46);
    midPos.y = Math.max(startPos.y, goalPos.current.y) + arcLift;
    midPos.x += sideSwing;
    const midTgt = startTgt.clone().lerp(goalTgt.current, 0.55);

    dronePosCurve.current = new THREE.CatmullRomCurve3(
      [startPos, midPos, goalPos.current.clone()],
      false,
      'centripetal',
      0.5,
    );
    droneTgtCurve.current = new THREE.CatmullRomCurve3(
      [startTgt, midTgt, goalTgt.current.clone()],
      false,
      'centripetal',
      0.5,
    );
    droneT.current = 0;
    flying.current = true;
  }, [sliceFloor, selectedFloor, selectedFlatId, arrivalMode, activeStopId, focusKey, camera]);

  useFrame((_, rawDt) => {
    const c = controls.current;
    if (!c) return;
    const dt = Math.min(rawDt, 0.05);

    const activeSpline = flatTour ?? floorTour;
    if (flying.current && dronePosCurve.current && droneTgtCurve.current) {
      // Smooth architectural drone-shot flight curve FIRST (building elevation -> floor plan!)
      droneT.current = Math.min(1, droneT.current + dt / droneDuration.current);
      const t = droneT.current;
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      dronePosCurve.current.getPointAt(eased, desiredPos);
      droneTgtCurve.current.getPointAt(eased, desiredLook);
      camera.position.copy(desiredPos);
      c.target.copy(desiredLook);
      c.update();
      if (droneT.current >= 1) {
        flying.current = false;
      }
    } else if (tourPlaying && activeSpline) {
      flying.current = false;
      const dur = activeSpline.totalDurationSec;
      tourT.current = (tourT.current + (dt * tourSpeed) / dur) % 1;
      const t = tourT.current;

      // Smooth cosine ease inside apartment entry/exit, linear wrap on orbital floor sweep
      const easedT = flatTour ? t * t * (3 - 2 * t) * 0.15 + t * 0.85 : t;
      activeSpline.posCurve.getPointAt(easedT, desiredPos);
      activeSpline.lookCurve.getPointAt(easedT, desiredLook);

      // Steadicam exponential damping for silky zero-jerk turns
      const k = 1 - Math.exp(-3.2 * dt);
      camera.position.lerp(desiredPos, k);
      c.target.lerp(desiredLook, k);
      c.update();

      if (tourProgressRef?.current) {
        tourProgressRef.current.style.transform = `scaleX(${t.toFixed(4)})`;
      }

      if (onTourLabelChange) {
        let nextLabel = 'Floor Overview';
        if (flatTour) {
          let best = flatTour.stops[0];
          for (const st of flatTour.stops) {
            if (easedT >= st.t - 0.04) best = st;
          }
          nextLabel = best.label;
        }
        if (nextLabel !== lastStopLabel.current) {
          lastStopLabel.current = nextLabel;
          onTourLabelChange(nextLabel);
        }
      }
    } else if (flying.current) {
      const k = 1 - Math.exp(-3.4 * dt);
      camera.position.lerp(goalPos.current, k);
      c.target.lerp(goalTgt.current, k);
      c.update();
      if (
        camera.position.distanceTo(goalPos.current) < 0.05 &&
        c.target.distanceTo(goalTgt.current) < 0.05
      ) {
        flying.current = false;
      }
    }

    // Update compass needle directly via DOM — ZERO React re-renders!
    if (compassRef?.current) {
      const dx = camera.position.x - c.target.x;
      const dz = camera.position.z - c.target.z;
      const deg = Math.round((Math.atan2(dx, dz) * 180) / Math.PI);
      if (deg !== lastHeading.current) {
        lastHeading.current = deg;
        compassRef.current.style.transform = `rotate(${-deg}deg)`;
      }
    }
  });

  const minDist = sliceFloor !== null ? (selectedFlatId ? 1.8 : 5.5) : 13;

  return (
    <OrbitControls
      ref={controls}
      enableDamping
      dampingFactor={0.07}
      rotateSpeed={0.55}
      minDistance={minDist}
      maxDistance={78}
      maxPolarAngle={Math.PI / 2.04}
      minPolarAngle={0.14}
      onStart={() => {
        flying.current = false;
        if (tourPlaying) onTourPause?.();
      }}
    />
  );
}

/** Projects world-space markers directly into DOM element refs inside useFrame — ZERO React re-renders per frame! */
function OverlayProjector({
  mode,
  sliceFloor,
  selectedFlatId,
  pinElsRef,
}: {
  mode: 'arrival' | 'floor' | 'apartment' | 'none';
  sliceFloor: number | null;
  selectedFlatId: string | null;
  pinElsRef: React.MutableRefObject<Record<string, HTMLElement | null>>;
}) {
  const { camera, size } = useThree();
  const vec = useMemo(() => new THREE.Vector3(), []);
  const lastStateRef = useRef<Record<string, { x: number; y: number; v: boolean }>>({});

  useEffect(() => {
    lastStateRef.current = {};
  }, [mode, sliceFloor, selectedFlatId]);

  useFrame(() => {
    if (mode === 'none') return;

    const apply = (id: string, pos: [number, number, number]) => {
      const el = pinElsRef.current[id];
      if (!el) return;
      vec.set(pos[0], pos[1], pos[2]);
      vec.project(camera);
      const visible = vec.z >= -1 && vec.z <= 1;
      const prev = lastStateRef.current[id];
      if (!visible) {
        if (!prev || prev.v) {
          el.style.visibility = 'hidden';
          lastStateRef.current[id] = { x: 0, y: 0, v: false };
        }
        return;
      }
      const x = (vec.x * 0.5 + 0.5) * size.width;
      const y = (-vec.y * 0.5 + 0.5) * size.height;
      if (prev && prev.v && Math.abs(prev.x - x) < 0.25 && Math.abs(prev.y - y) < 0.25) {
        return;
      }
      el.style.visibility = 'visible';
      el.style.transform = `translate(-50%, -50%) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      lastStateRef.current[id] = { x, y, v: true };
    };

    if (mode === 'arrival') {
      for (const stop of ARRIVAL_STOPS) apply(stop.id, stop.marker);
      return;
    }

    if (sliceFloor === null) return;
    const baseY = PODIUM_H + (sliceFloor - 1) * FLOOR_H;
    const plan = getTowerFloorPlan(sliceFloor);

    if (mode === 'floor') {
      for (const f of plan.flats) apply(f.id, flatCenterWorldPos(f, baseY));
      if (plan.hasRefugeDeck) apply('__refuge__', [-2.62, baseY + 0.72, TOWER_FLOOR_CENTER_Z - 2.65]);
      if (plan.hasFireTank) apply('__firetank__', [-2.02, baseY + 0.85, TOWER_FLOOR_CENTER_Z + 1.92]);
      return;
    }

    if (mode === 'apartment' && selectedFlatId) {
      const flat = plan.flats.find((f) => f.id === selectedFlatId);
      if (!flat) return;
      const rooms = pickHotspotRooms(INTERIORS[flat.unitKey]);
      for (const r of rooms) apply(r.id, flatRoomWorldPos(flat, r, baseY, 1.8));
    }
  });

  return null;
}

const Scene = memo(function Scene({
  light,
  active,
  sliceFloor,
  selectedFloor,
  hoveredFloor,
  onHoverFloor,
  onSelectFloor,
  selectedFlatId,
  hoveredFlatId,
  onHoverFlat,
  onSelectFlat,
  onSelectRoom,
  arrivalMode,
  activeStopId,
  onPickStop,
  focusKey,
  compassRef,
  tourPlaying,
  tourSpeed,
  tourResetKey,
  onTourPause,
  onTourLabelChange,
  tourProgressRef,
}: SceneProps) {
  const L = LIGHTS[light];
  const isMobile = useIsMobileDevice();
  const [dpr, setDpr] = useState<[number, number]>([1, 1.5]);
  const pinElsRef = useRef<Record<string, HTMLElement | null>>({});
  const [hoveredRoomId, setHoveredRoomId] = useState<string | null>(null);

  useEffect(() => {
    setDpr(isMobile ? [1, 1.25] : [1, 1.5]);
  }, [isMobile]);

  const plan = useMemo(
    () => (sliceFloor !== null ? getTowerFloorPlan(sliceFloor) : null),
    [sliceFloor],
  );
  const activeFlat = useMemo(
    () =>
      plan && selectedFlatId
        ? plan.flats.find((f) => f.id === selectedFlatId) ?? null
        : null,
    [plan, selectedFlatId],
  );
  const activeRooms = useMemo(
    () => (activeFlat ? pickHotspotRooms(INTERIORS[activeFlat.unitKey]) : []),
    [activeFlat],
  );

  const overlayMode: 'arrival' | 'floor' | 'apartment' | 'none' = arrivalMode
    ? 'arrival'
    : sliceFloor !== null
      ? activeFlat
        ? 'apartment'
        : 'floor'
      : 'none';

  useEffect(() => {
    setHoveredRoomId(null);
    pinElsRef.current = {};
  }, [overlayMode, sliceFloor, selectedFlatId]);

  const floorBaseY =
    sliceFloor !== null ? PODIUM_H + (sliceFloor - 1) * FLOOR_H : 0;

  return (
    <div className="relative h-full w-full touch-none">
      <Canvas
        shadows
        dpr={dpr}
        camera={{ position: [5.0, 17.5, 56], fov: 40, near: 0.25, far: 300 }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
          localClippingEnabled: true,
        }}
        frameloop={active ? 'always' : 'never'}
      >
        <PerformanceMonitor
          onDecline={() => setDpr([0.85, 1])}
          onIncline={() => setDpr(isMobile ? [1, 1.25] : [1, 1.5])}
        />
        <ShadowBakeTrigger triggerKey={`${light}-${sliceFloor ?? 'full'}`} />
        <color attach="background" args={[L.bg]} />
        <fog attach="fog" args={[L.fog, 42, 132]} />

        <GradientSky light={light} />
        {light === 'night' && <Stars radius={125} count={1400} factor={3.2} fade />}

        {light === 'golden' && (
          <mesh position={[-68, 12, -88]}>
            <sphereGeometry args={[8.5, 24, 24]} />
            <meshBasicMaterial color="#ffe2b3" transparent opacity={0.92} fog={false} />
          </mesh>
        )}

        <Environment key={light} resolution={64} frames={1}>
          <Lightformer
            form="rect"
            intensity={L.env * 2.1}
            position={[-18, 10, 12]}
            scale={[24, 14, 1]}
            color={L.sun}
          />
          <Lightformer
            form="ring"
            intensity={L.env * 0.9}
            position={[0, 24, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={22}
            color={L.hemiSky}
          />
        </Environment>

        <ambientLight intensity={L.amb} />
        <hemisphereLight args={[L.hemiSky, L.hemiGround, light === 'night' ? 0.28 : 0.72]} />
        <directionalLight
          position={L.sunPos}
          color={L.sun}
          intensity={L.sunInt}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-26}
          shadow-camera-right={26}
          shadow-camera-top={34}
          shadow-camera-bottom={-8}
          shadow-bias={-0.0005}
        />
        <directionalLight
          position={[24, 18, -24]}
          color={light === 'night' ? '#6380b8' : '#b7d0f0'}
          intensity={light === 'night' ? 0.55 : 0.52}
        />

        {/* Real Tower E Building (slices cleanly below `sliceFloor` when viewing a floor plan!) */}
        <Tower
          light={light}
          selectedFloor={selectedFloor}
          hoveredFloor={hoveredFloor}
          onHoverFloor={onHoverFloor}
          onSelectFloor={onSelectFloor}
          arrivalMode={arrivalMode}
          sliceFloor={sliceFloor}
        />

        {/* Real Full Multi-Apartment Tower E Floor Plan RIGHT ON TOP OF the sliced building */}
        {sliceFloor !== null && (
          <InBuildingFloorPlan
            floor={sliceFloor}
            floorBaseY={floorBaseY}
            light={light}
            selectedFlatId={selectedFlatId}
            hoveredFlatId={hoveredFlatId}
            onHoverFlat={onHoverFlat}
            onSelectFlat={onSelectFlat}
          />
        )}

        <CameraRig
          sliceFloor={sliceFloor}
          selectedFloor={selectedFloor}
          selectedFlatId={selectedFlatId}
          arrivalMode={arrivalMode}
          activeStopId={activeStopId}
          focusKey={focusKey}
          compassRef={compassRef}
          tourPlaying={tourPlaying}
          tourSpeed={tourSpeed}
          tourResetKey={tourResetKey}
          onTourPause={onTourPause}
          onTourLabelChange={onTourLabelChange}
          tourProgressRef={tourProgressRef}
        />

        <OverlayProjector
          mode={active ? overlayMode : 'none'}
          sliceFloor={sliceFloor}
          selectedFlatId={selectedFlatId}
          pinElsRef={pinElsRef}
        />
      </Canvas>

      {/* Pure React screen-space overlays — updated directly via DOM refs at 60 FPS with ZERO re-renders! */}

      {/* A. Arrival pins (1, 2, 3) */}
      {overlayMode === 'arrival' && (
        <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
          {ARRIVAL_STOPS.map((stop) => {
            const isActive = activeStopId === stop.id;
            return (
              <button
                key={stop.id}
                ref={(el) => {
                  pinElsRef.current[stop.id] = el;
                }}
                type="button"
                onClick={() => onPickStop(stop.id)}
                aria-label={`${stop.number} ${stop.title}`}
                style={{ left: 0, top: 0, visibility: 'hidden' }}
                className={`pointer-events-auto absolute flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border text-xs font-semibold will-change-transform ${
                  isActive
                    ? 'border-white bg-white text-[#11151d] shadow-[0_0_24px_rgba(255,255,255,0.65)] animate-pin-pulse'
                    : 'border-white/55 bg-[#141820]/82 text-white backdrop-blur-md hover:bg-white hover:text-[#11151d]'
                }`}
              >
                {stop.number}
              </button>
            );
          })}
        </div>
      )}

      {/* B. Multi-Apartment Floor Plan flat badges (ALL 2 / 3 / 4 apartments right on the building!) */}
      {overlayMode === 'floor' && plan && (
        <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
          {plan.flats.map((flat) => {
            const isHov = hoveredFlatId === flat.id;
            return (
              <button
                key={flat.id}
                ref={(el) => {
                  pinElsRef.current[flat.id] = el;
                }}
                type="button"
                onMouseEnter={() => onHoverFlat(flat.id)}
                onMouseLeave={() => onHoverFlat(null)}
                onClick={() => onSelectFlat(flat)}
                style={{ left: 0, top: 0, visibility: 'hidden' }}
                className={`pointer-events-auto absolute cursor-pointer rounded-2xl border px-3 py-1.5 text-left backdrop-blur-xl will-change-transform ${
                  isHov
                    ? 'border-white bg-white text-[#11151d] shadow-[0_12px_32px_rgba(0,0,0,0.45)]'
                    : 'border-white/30 bg-[#12161d]/82 text-white shadow-lg hover:border-white/60 hover:bg-white hover:text-[#11151d]'
                }`}
              >
                <div className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className={`h-1.5 w-1.5 rounded-full ${dotColor(flat.status)}`} />
                  <span className="text-[11px] font-semibold tracking-wide">
                    {flat.id} · {flat.label}
                  </span>
                </div>
                <div
                  className={`mt-0.5 text-[9.5px] uppercase tracking-[0.12em] ${
                    isHov ? 'text-[#11151d]/65' : 'text-white/60'
                  }`}
                >
                  {flat.rera} · Enter tour →
                </div>
              </button>
            );
          })}

          {plan.hasRefugeDeck && (
            <div
              ref={(el) => {
                pinElsRef.current.__refuge__ = el;
              }}
              style={{ left: 0, top: 0, visibility: 'hidden' }}
              className="absolute rounded-full border border-[#7ee0a8]/55 bg-[#122019]/82 px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-[#7ee0a8] backdrop-blur-md will-change-transform"
            >
              Refuge Deck
            </div>
          )}

          {plan.hasFireTank && (
            <div
              ref={(el) => {
                pinElsRef.current.__firetank__ = el;
              }}
              style={{ left: 0, top: 0, visibility: 'hidden' }}
              className="absolute rounded-full border border-[#f3c669]/55 bg-[#231e14]/82 px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-[#f3c669] backdrop-blur-md will-change-transform"
            >
              Fire Tank
            </div>
          )}
        </div>
      )}

      {/* C. In-Building Per-Apartment Room Hotspot Pins (01..06) with Hover Preview Card */}
      {overlayMode === 'apartment' && activeFlat && (
        <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
          {activeRooms.map((r, i) => {
            const num = String(i + 1).padStart(2, '0');
            const isHov = hoveredRoomId === r.id;

            return (
              <div
                key={`${activeFlat.id}-${r.id}`}
                ref={(el) => {
                  pinElsRef.current[r.id] = el;
                }}
                style={{ left: 0, top: 0, visibility: 'hidden' }}
                onMouseEnter={() => setHoveredRoomId(r.id)}
                onMouseLeave={() => setHoveredRoomId(null)}
                className="pointer-events-auto absolute will-change-transform"
              >
                {isHov && (
                  <div className="animate-fade-up pointer-events-none absolute bottom-11 left-1/2 z-30 w-56 -translate-x-1/2 overflow-hidden rounded-2xl border border-white/22 bg-[#13171f]/88 shadow-[0_24px_60px_rgba(0,0,0,0.58)] backdrop-blur-xl">
                    <div className="h-28 w-full overflow-hidden border-b border-white/10 bg-[#1a1f28]">
                      <MiniPlanThumb
                        unitKey={activeFlat.unitKey}
                        highlightRoomId={r.id}
                        className="h-full w-full"
                      />
                    </div>
                    <div className="p-3">
                      <p className="text-[13px] font-medium text-white leading-tight">
                        {num} · {r.label}
                      </p>
                      <p className="mt-0.5 text-[11px] text-white/60">
                        {r.dim ? r.dim : `Flat ${activeFlat.id} · ${activeFlat.label}`}
                      </p>
                      <p className="mt-2 flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.18em] text-[#f0cf8e]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#7ee0a8]" />
                        Click to open · 360° view
                      </p>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectRoom(activeFlat, r, i + 1, activeRooms);
                  }}
                  aria-label={`${num} ${r.label}`}
                  className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border text-[11px] font-semibold tracking-wider transition-colors duration-150 ${
                    isHov
                      ? 'border-white bg-white text-[#11151d] shadow-[0_0_24px_rgba(255,255,255,0.65)]'
                      : 'border-white/60 bg-[#12161d]/82 text-white backdrop-blur-md hover:bg-white hover:text-[#11151d]'
                  }`}
                >
                  {num}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});

export default Scene;
