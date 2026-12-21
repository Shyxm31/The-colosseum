'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import {
  INTERIORS,
  type InteriorLayout,
  type InteriorRoom,
  type LightingMode,
  type UnitKey,
} from '@/data/interiors';
import { LightCtx, ZoneView } from '@/components/interior/Furniture';
import { Shell } from '@/components/interior/Shell';
import { MiniPlanThumb } from '@/components/MiniPlanThumb';

interface CutawaySceneProps {
  unitKey: UnitKey;
  floor: number;
  light: LightingMode;
  onSelectRoom: (room: InteriorRoom, index: number, rooms: InteriorRoom[]) => void;
  onHeadingChange?: (deg: number) => void;
}

const CUT_PRESET: Record<
  LightingMode,
  { bg: string; fog: string; sun: string; sunI: number; hemiSky: string; hemiGround: string; hemiI: number; lamps: number; env: number }
> = {
  day: {
    bg: '#8fa9be',
    fog: '#8fa9be',
    sun: '#fff5e6',
    sunI: 2.55,
    hemiSky: '#eef5ff',
    hemiGround: '#596b52',
    hemiI: 0.9,
    lamps: 0.1,
    env: 0.95,
  },
  golden: {
    bg: '#3f3d37',
    fog: '#49423a',
    sun: '#ffc37d',
    sunI: 2.7,
    hemiSky: '#e8c9a2',
    hemiGround: '#2f3427',
    hemiI: 0.65,
    lamps: 0.55,
    env: 0.85,
  },
  night: {
    bg: '#111824',
    fog: '#111824',
    sun: '#90a9e0',
    sunI: 0.75,
    hemiSky: '#3b4e70',
    hemiGround: '#14191e',
    hemiI: 0.32,
    lamps: 1.2,
    env: 0.3,
  },
};

/** Soft atmospheric misty forest canopy beneath the elevated cutaway floor (reference frame_03 / 07) */
function MistyCanopyBelow({ layout, night }: { layout: InteriorLayout; night: boolean }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const cx = layout.w / 2;
  const cz = layout.d / 2;

  const canopies = useMemo(() => {
    const out: { x: number; y: number; z: number; s: number; c: THREE.Color }[] = [];
    const cols = night
      ? ['#152019', '#1c2a1f', '#213022']
      : ['#394a30', '#485a39', '#5a6840', '#2f3f28'];
    for (let i = 0; i < 95; i++) {
      const a = ((i * 137.5) * Math.PI) / 180;
      const dist = 10 + ((i * 7.3) % 28);
      const x = cx + Math.cos(a) * dist * 1.15;
      const z = cz + Math.sin(a) * dist;
      const y = -8.5 - ((i * 3.1) % 3.2);
      const s = 2.6 + ((i * 1.7) % 2.4);
      out.push({ x, y, z, s, c: new THREE.Color(cols[i % cols.length]) });
    }
    return out;
  }, [cx, cz, night]);

  useEffect(() => {
    const d = new THREE.Object3D();
    canopies.forEach((t, i) => {
      d.position.set(t.x, t.y, t.z);
      d.scale.set(t.s, t.s * 0.65, t.s);
      d.updateMatrix();
      meshRef.current?.setMatrixAt(i, d.matrix);
      meshRef.current?.setColorAt(i, t.c);
    });
    if (meshRef.current) {
      meshRef.current.instanceMatrix.needsUpdate = true;
      if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true;
    }
  }, [canopies]);

  return (
    <group>
      {/* Forest floor shadow plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, -11.5, cz]}>
        <circleGeometry args={[70, 48]} />
        <meshStandardMaterial color={night ? '#0d1412' : '#263321'} roughness={1} />
      </mesh>
      <instancedMesh ref={meshRef} args={[undefined, undefined, canopies.length]}>
        <dodecahedronGeometry args={[1, 1]} />
        <meshStandardMaterial roughness={0.95} />
      </instancedMesh>
      {/* Soft warm floating mist band */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, -4.8, cz]}>
        <planeGeometry args={[95, 95]} />
        <meshBasicMaterial
          color={night ? '#202b3d' : '#c9b498'}
          transparent
          opacity={night ? 0.14 : 0.12}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

/** Sculpted architectural tower shaft plinth directly under the open-top cutaway floor */
function TowerShaftUnder({ layout, night }: { layout: InteriorLayout; night: boolean }) {
  const cx = layout.w / 2;
  const cz = layout.d / 2;
  const stone = night ? '#595249' : '#d8cbb7';
  const darkBand = night ? '#2c2f36' : '#857867';

  return (
    <group>
      {/* Thick limestone cutaway slab edge */}
      <mesh position={[cx, -0.36, cz]} castShadow receiveShadow>
        <boxGeometry args={[layout.w + 0.65, 0.56, layout.d + 0.65]} />
        <meshStandardMaterial color={stone} roughness={0.72} />
      </mesh>
      {/* Lower tower floor tiers dropping into the misty canopy */}
      {[1, 2, 3, 4].map((lvl) => (
        <group key={lvl} position={[cx, -0.7 - lvl * 2.1, cz]}>
          <mesh>
            <boxGeometry args={[layout.w + 0.2, 1.9, layout.d + 0.2]} />
            <meshStandardMaterial color={stone} roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.96, 0]}>
            <boxGeometry args={[layout.w + 0.5, 0.14, layout.d + 0.5]} />
            <meshStandardMaterial color={darkBand} roughness={0.7} />
          </mesh>
          {/* Warm window glow strips */}
          <mesh position={[0, 0, layout.d / 2 + 0.12]}>
            <boxGeometry args={[layout.w - 1.2, 1.1, 0.04]} />
            <meshStandardMaterial
              color="#2b3847"
              emissive="#ffca7d"
              emissiveIntensity={night ? 0.9 : 0.35}
              roughness={0.2}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function CutawayCameraRig({
  layout,
  onHeadingChange,
}: {
  layout: InteriorLayout;
  onHeadingChange?: (deg: number) => void;
}) {
  const { camera } = useThree();
  const controlsRef = useRef<React.ComponentRef<typeof OrbitControls>>(null);
  const lastH = useRef(-999);
  const flying = useRef(true);
  const goalPos = useRef(new THREE.Vector3());
  const goalTgt = useRef(new THREE.Vector3());

  useEffect(() => {
    const span = Math.max(layout.w, layout.d);
    // Centered cleanly with breathing room above top bar, right panel, and bottom unit bar
    goalPos.current.set(layout.w * 0.56, span * 1.18, layout.d * 1.38);
    goalTgt.current.set(layout.w * 0.56, -0.4, layout.d * 0.49);
    flying.current = true;
  }, [layout]);

  useFrame((_, dt) => {
    const c = controlsRef.current;
    if (!c) return;
    if (flying.current) {
      const k = 1 - Math.exp(-3.4 * Math.min(dt, 0.05));
      camera.position.lerp(goalPos.current, k);
      c.target.lerp(goalTgt.current, k);
      c.update();
      if (camera.position.distanceTo(goalPos.current) < 0.08) {
        flying.current = false;
      }
    }
    if (onHeadingChange) {
      const dx = camera.position.x - c.target.x;
      const dz = camera.position.z - c.target.z;
      const deg = Math.round((Math.atan2(dx, dz) * 180) / Math.PI);
      if (Math.abs(deg - lastH.current) >= 1) {
        lastH.current = deg;
        onHeadingChange(deg);
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.07}
      minDistance={7}
      maxDistance={38}
      minPolarAngle={0.18}
      maxPolarAngle={1.25}
      onStart={() => {
        flying.current = false;
      }}
    />
  );
}

/** Curate up to 6 key rooms for crisp numbered pins 01..06 matching reference frame_03 / frame_09 */
function pickHotspotRooms(layout: InteriorLayout): InteriorRoom[] {
  const nav = layout.rooms.filter((r) => r.nav !== false);
  // Prioritize primary showcase spaces so pins never crowd
  const preferredOrder = ['living', 'balcony', 'dining', 'kitchen', 'bedroom', 'puja', 'dresser', 'bath'];
  const sorted = [...nav].sort((a, b) => {
    const ai = preferredOrder.indexOf(a.kind);
    const bi = preferredOrder.indexOf(b.kind);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });
  return sorted.slice(0, 6);
}

interface ProjectedRoomPin {
  id: string;
  x: number;
  y: number;
  visible: boolean;
}

/** Projects 3D room hotspot positions to 2D screen coordinates — zero React 19 portal bugs! */
function RoomPinProjector({
  rooms,
  onUpdate,
}: {
  rooms: InteriorRoom[];
  onUpdate: (pins: ProjectedRoomPin[]) => void;
}) {
  const { camera, size } = useThree();
  const vec = useMemo(() => new THREE.Vector3(), []);
  const frameSkip = useRef(0);

  useFrame(() => {
    frameSkip.current += 1;
    if (frameSkip.current % 2 !== 0) return;

    const next: ProjectedRoomPin[] = rooms.map((r) => {
      vec.set(r.x + r.w / 2, 1.55, r.z + r.d / 2);
      vec.project(camera);
      return {
        id: r.id,
        x: (vec.x * 0.5 + 0.5) * size.width,
        y: (-vec.y * 0.5 + 0.5) * size.height,
        visible: vec.z >= -1 && vec.z <= 1,
      };
    });
    onUpdate(next);
  });

  return null;
}

export default function CutawayScene({
  unitKey,
  floor,
  light,
  onSelectRoom,
  onHeadingChange,
}: CutawaySceneProps) {
  const layout = INTERIORS[unitKey];
  const P = CUT_PRESET[light];
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [projectedPins, setProjectedPins] = useState<ProjectedRoomPin[]>([]);

  const hotspotRooms = useMemo(() => pickHotspotRooms(layout), [layout]);
  const span = Math.max(layout.w, layout.d);

  return (
    <div className="relative h-full w-full">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{
          position: [layout.w * 0.56, span * 1.18, layout.d * 1.38],
          fov: 42,
          near: 0.2,
          far: 180,
        }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.06 }}
      >
        <color attach="background" args={[P.bg]} />
        <fog attach="fog" args={[P.fog, 28, 86]} />

        <hemisphereLight args={[P.hemiSky, P.hemiGround, P.hemiI]} />
        <directionalLight
          color={P.sun}
          intensity={P.sunI}
          position={[layout.w / 2 + 12, 22, layout.d / 2 + 10]}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-18}
          shadow-camera-right={18}
          shadow-camera-top={18}
          shadow-camera-bottom={-18}
          shadow-bias={-0.0004}
        />
        <Environment key={light} frames={1} resolution={64}>
          <Lightformer
            form="rect"
            intensity={P.env * 2.2}
            position={[0, 10, -8]}
            scale={[24, 10, 1]}
            color={P.sun}
          />
          <Lightformer
            form="rect"
            intensity={P.env}
            position={[0, 12, 8]}
            rotation-x={Math.PI / 2}
            scale={[22, 22, 1]}
            color="#ffffff"
          />
        </Environment>

        {/* Misty canopy & tower shaft beneath the floating open-top residence */}
        <MistyCanopyBelow layout={layout} night={light === 'night'} />
        <TowerShaftUnder layout={layout} night={light === 'night'} />

        {/* Full architectural cutaway interior */}
        <LightCtx.Provider value={P.lamps}>
          <Shell layout={layout} mode={light} ceilingVisible={false} />
          {layout.zones.map((z, i) => (
            <ZoneView key={i} z={z} />
          ))}
        </LightCtx.Provider>

        <CutawayCameraRig layout={layout} onHeadingChange={onHeadingChange} />
        <RoomPinProjector rooms={hotspotRooms} onUpdate={setProjectedPins} />
      </Canvas>

      {/* Pure React screen-space numbered room hotspots (01..06) with hover popover (frame_03 & frame_09!) */}
      <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
        {hotspotRooms.map((r, i) => {
          const num = String(i + 1).padStart(2, '0');
          const pin = projectedPins.find((p) => p.id === r.id);
          if (!pin || !pin.visible) return null;
          const isHov = hoveredId === r.id;

          return (
            <div
              key={`${unitKey}-${r.id}`}
              style={{ left: `${pin.x}px`, top: `${pin.y}px` }}
              onMouseEnter={() => setHoveredId(r.id)}
              onMouseLeave={() => setHoveredId(null)}
              className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2"
            >
              {isHov && (
                <div className="animate-fade-up pointer-events-none absolute bottom-11 left-1/2 z-30 w-56 -translate-x-1/2 overflow-hidden rounded-2xl border border-white/22 bg-[#13171f]/86 shadow-[0_24px_60px_rgba(0,0,0,0.58)] backdrop-blur-xl">
                  <div className="h-28 w-full overflow-hidden border-b border-white/10 bg-[#1a1f28]">
                    <MiniPlanThumb
                      unitKey={unitKey}
                      highlightRoomId={r.id}
                      className="h-full w-full"
                    />
                  </div>
                  <div className="p-3">
                    <p className="text-[13px] font-medium text-white leading-tight">
                      {num} · {r.label}
                    </p>
                    <p className="mt-0.5 text-[11px] text-white/60">
                      {r.dim ? r.dim : `Floor ${floor} · ${layout.name}`}
                    </p>
                    <p className="mt-2 flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.18em] text-[#f0cf8e]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#7ee0a8]" />
                      Click to open · 180° view
                    </p>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectRoom(r, i + 1, hotspotRooms);
                }}
                aria-label={`${num} ${r.label}`}
                className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border text-[11px] font-semibold tracking-wider transition-all duration-150 ${
                  isHov
                    ? 'scale-115 border-white bg-white text-[#11151d] shadow-[0_0_24px_rgba(255,255,255,0.65)]'
                    : 'border-white/60 bg-[#12161d]/80 text-white backdrop-blur-md hover:scale-105 hover:bg-white hover:text-[#11151d]'
                }`}
              >
                {num}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
