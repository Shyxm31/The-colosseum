'use client';

import { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls, Stars } from '@react-three/drei';
import * as THREE from 'three';
import Tower, { floorCenterY } from './Tower';
import { ARRIVAL_STOPS } from '@/data/project';
import type { Light } from '@/data/units';

interface ProjectedPin {
  id: string;
  x: number;
  y: number;
  visible: boolean;
}

interface SceneProps {
  light: Light;
  active: boolean;
  selectedFloor: number | null;
  hoveredFloor: number | null;
  onHoverFloor: (floor: number | null) => void;
  onSelectFloor: (floor: number) => void;
  arrivalMode: boolean;
  activeStopId: string;
  onPickStop: (id: string) => void;
  focusKey: number;
  onHeadingChange?: (deg: number) => void;
}

const SKY_GRADIENTS: Record<Light, [string, string, string]> = {
  day: ['#5d8cc2', '#a8cbe6', '#e9eef2'],
  golden: ['#2c3e5e', '#d68a5c', '#f4c58a'],
  night: ['#070d1a', '#101b32', '#26334a'],
};

const LIGHTS = {
  day: {
    bg: '#b7cde0',
    fog: '#c4d8e8',
    amb: 0.42,
    sun: '#fff5e6',
    sunInt: 2.5,
    sunPos: [28, 38, 22] as [number, number, number],
    hemiSky: '#dfeeff',
    hemiGround: '#5f6956',
    env: 0.9,
  },
  golden: {
    bg: '#b8856c',
    fog: '#c88d6b',
    amb: 0.36,
    sun: '#ffb973',
    sunInt: 2.65,
    sunPos: [-34, 15, 18] as [number, number, number],
    hemiSky: '#98a6c4',
    hemiGround: '#3d332a',
    env: 0.72,
  },
  night: {
    bg: '#0c1322',
    fog: '#101829',
    amb: 0.24,
    sun: '#9db4e6',
    sunInt: 0.8,
    sunPos: [-20, 26, 16] as [number, number, number],
    hemiSky: '#3b4e73',
    hemiGround: '#161b24',
    env: 0.26,
  },
} as const;

/** Smooth atmospheric gradient sky dome matching the golden-hour reference video */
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

/** Cinematic camera controller with smooth glides for floors & arrival stops */
function CameraRig({
  selectedFloor,
  arrivalMode,
  activeStopId,
  focusKey,
  onHeadingChange,
}: {
  selectedFloor: number | null;
  arrivalMode: boolean;
  activeStopId: string;
  focusKey: number;
  onHeadingChange?: (deg: number) => void;
}) {
  const camera = useThree((s) => s.camera);
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const flying = useRef(true);
  const lastHeading = useRef(-999);
  const goalPos = useRef(new THREE.Vector3(6, 17, 48));
  const goalTgt = useRef(new THREE.Vector3(0, 15.2, 0));

  useEffect(() => {
    flying.current = true;
    if (arrivalMode) {
      const stop = ARRIVAL_STOPS.find((s) => s.id === activeStopId) ?? ARRIVAL_STOPS[0];
      goalPos.current.set(...stop.camPos);
      goalTgt.current.set(...stop.camTarget);
    } else if (selectedFloor !== null) {
      const fy = floorCenterY(selectedFloor);
      goalPos.current.set(12.5, fy + 2.2, 24.5);
      goalTgt.current.set(0, fy, 0);
    } else {
      // Hero full-tower composition showing all 27 floors + twin rotundas with sky breathing room below top nav
      goalPos.current.set(5.0, 17.5, 56);
      goalTgt.current.set(0, 16.2, 0);
    }
  }, [selectedFloor, arrivalMode, activeStopId, focusKey]);

  useFrame((_, dt) => {
    const c = controls.current;
    if (!c) return;

    if (flying.current) {
      const k = 1 - Math.exp(-3.2 * Math.min(dt, 0.05));
      camera.position.lerp(goalPos.current, k);
      c.target.lerp(goalTgt.current, k);
      c.update();
      if (
        camera.position.distanceTo(goalPos.current) < 0.08 &&
        c.target.distanceTo(goalTgt.current) < 0.08
      ) {
        flying.current = false;
      }
    }

    if (onHeadingChange) {
      const dx = camera.position.x - c.target.x;
      const dz = camera.position.z - c.target.z;
      const deg = Math.round((Math.atan2(dx, dz) * 180) / Math.PI);
      if (Math.abs(deg - lastHeading.current) >= 1) {
        lastHeading.current = deg;
        onHeadingChange(deg);
      }
    }
  });

  return (
    <OrbitControls
      ref={controls}
      enableDamping
      dampingFactor={0.07}
      rotateSpeed={0.55}
      minDistance={13}
      maxDistance={78}
      maxPolarAngle={Math.PI / 2.04}
      minPolarAngle={0.22}
      onStart={() => {
        flying.current = false;
      }}
    />
  );
}

/** Projects 3D world-space arrival marker pins to 2D screen coordinates with zero React 19 portal bugs */
function ArrivalPinProjector({
  active,
  onUpdate,
}: {
  active: boolean;
  onUpdate: (pins: ProjectedPin[]) => void;
}) {
  const { camera, size } = useThree();
  const vec = useMemo(() => new THREE.Vector3(), []);
  const frameSkip = useRef(0);

  useFrame(() => {
    if (!active) return;
    frameSkip.current += 1;
    if (frameSkip.current % 2 !== 0) return;

    const next: ProjectedPin[] = ARRIVAL_STOPS.map((stop) => {
      vec.set(stop.marker[0], stop.marker[1], stop.marker[2]);
      vec.project(camera);
      const visible = vec.z >= -1 && vec.z <= 1;
      return {
        id: stop.id,
        x: (vec.x * 0.5 + 0.5) * size.width,
        y: (-vec.y * 0.5 + 0.5) * size.height,
        visible,
      };
    });
    onUpdate(next);
  });

  return null;
}

export default function Scene({
  light,
  active,
  selectedFloor,
  hoveredFloor,
  onHoverFloor,
  onSelectFloor,
  arrivalMode,
  activeStopId,
  onPickStop,
  focusKey,
  onHeadingChange,
}: SceneProps) {
  const L = LIGHTS[light];
  const [pins, setPins] = useState<ProjectedPin[]>([]);

  return (
    <div className="relative h-full w-full">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [5.0, 17.5, 56], fov: 40, near: 0.4, far: 300 }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08 }}
        frameloop={active ? 'always' : 'never'}
      >
        <color attach="background" args={[L.bg]} />
        <fog attach="fog" args={[L.fog, 42, 132]} />

        <GradientSky light={light} />
        {light === 'night' && <Stars radius={125} count={1800} factor={3.2} fade />}

        {/* Golden-hour sun disc glow low on the horizon (reference video mood!) */}
        {light === 'golden' && (
          <mesh position={[-68, 12, -88]}>
            <sphereGeometry args={[8.5, 24, 24]} />
            <meshBasicMaterial color="#ffe2b3" transparent opacity={0.92} fog={false} />
          </mesh>
        )}

        <Environment key={light} resolution={128} frames={1}>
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
        <hemisphereLight args={[L.hemiSky, L.hemiGround, light === 'night' ? 0.25 : 0.65]} />
        <directionalLight
          position={L.sunPos}
          color={L.sun}
          intensity={L.sunInt}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-30}
          shadow-camera-right={30}
          shadow-camera-top={36}
          shadow-camera-bottom={-10}
          shadow-bias={-0.0003}
        />
        {/* Gentle cool rim light separating Tower E from sunset hills */}
        <directionalLight
          position={[24, 18, -24]}
          color={light === 'night' ? '#6380b8' : '#b7d0f0'}
          intensity={light === 'night' ? 0.55 : 0.52}
        />

        <Tower
          light={light}
          selectedFloor={selectedFloor}
          hoveredFloor={hoveredFloor}
          onHoverFloor={onHoverFloor}
          onSelectFloor={onSelectFloor}
          arrivalMode={arrivalMode}
        />

        <CameraRig
          selectedFloor={selectedFloor}
          arrivalMode={arrivalMode}
          activeStopId={activeStopId}
          focusKey={focusKey}
          onHeadingChange={onHeadingChange}
        />

        <ArrivalPinProjector active={arrivalMode && active} onUpdate={setPins} />
      </Canvas>

      {/* Pure React screen-space Arrival pins (zero drei <Html> removeChild errors!) */}
      {arrivalMode && (
        <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
          {ARRIVAL_STOPS.map((stop) => {
            const p = pins.find((pin) => pin.id === stop.id);
            if (!p || !p.visible) return null;
            const isActive = activeStopId === stop.id;
            return (
              <button
                key={stop.id}
                type="button"
                onClick={() => onPickStop(stop.id)}
                aria-label={`${stop.number} ${stop.title}`}
                style={{
                  left: `${p.x}px`,
                  top: `${p.y}px`,
                }}
                className={`pointer-events-auto absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border text-xs font-semibold transition-transform duration-150 ${
                  isActive
                    ? 'scale-110 border-white bg-white text-[#11151d] shadow-[0_0_24px_rgba(255,255,255,0.65)] animate-pin-pulse'
                    : 'border-white/55 bg-[#141820]/82 text-white backdrop-blur-md hover:scale-105 hover:bg-white hover:text-[#11151d]'
                }`}
              >
                {stop.number}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
