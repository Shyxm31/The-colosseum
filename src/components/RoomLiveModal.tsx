'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  INTERIORS,
  type InteriorLayout,
  type InteriorRoom,
  type LightingMode,
  type UnitKey,
} from '@/data/interiors';
import { LightCtx, ZoneView } from '@/components/interior/Furniture';
import { Shell } from '@/components/interior/Shell';

interface RoomLiveModalProps {
  unitKey: UnitKey;
  unitLabel: string;
  unitRera: string;
  floor: number;
  tierName: string;
  room: InteriorRoom;
  roomIndex: number;
  rooms: InteriorRoom[];
  lighting: LightingMode;
  onSelectRoom: (roomId: string) => void;
  onClose: () => void;
  onBook: () => void;
}

/** Map each room type to its real ray-traced Blender Cycles equirectangular panorama */
function panoramaUrlForRoom(room: InteriorRoom): string | null {
  if (room.id === 'living' || room.kind === 'living') return '/renders/pano_living.jpg';
  if (room.kind === 'balcony') return '/renders/pano_balcony.jpg';
  if (room.kind === 'dining') return '/renders/pano_dining.jpg';
  if (room.kind === 'kitchen') return '/renders/pano_kitchen.jpg';
  if (room.id === 'master') return '/renders/pano_master.jpg';
  if (room.kind === 'bedroom') return '/renders/pano_bedroom2.jpg';
  return null;
}

/** Single-draw-call equirectangular Blender Cycles panorama sphere — locked 60 FPS! */
function PanoramaSphere({
  url,
  yawTargetRef,
  pitchTargetRef,
}: {
  url: string;
  yawTargetRef: React.MutableRefObject<number>;
  pitchTargetRef: React.MutableRefObject<number>;
}) {
  const tex = useLoader(THREE.TextureLoader, url);
  const { camera } = useThree();
  const smoothYaw = useRef(0);
  const smoothPitch = useRef(0);

  useEffect(() => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.needsUpdate = true;
    camera.position.set(0, 0, 0);
    yawTargetRef.current = 0;
    pitchTargetRef.current = 0;
    smoothYaw.current = 0;
    smoothPitch.current = 0;
  }, [tex, camera, yawTargetRef, pitchTargetRef]);

  useFrame((_, dt) => {
    const k = 1 - Math.exp(-9 * Math.min(dt, 0.05));
    smoothYaw.current = THREE.MathUtils.lerp(smoothYaw.current, yawTargetRef.current, k);
    smoothPitch.current = THREE.MathUtils.lerp(smoothPitch.current, pitchTargetRef.current, k);
    const yaw = smoothYaw.current;
    const pitch = smoothPitch.current;
    camera.lookAt(
      Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      -Math.cos(yaw) * Math.cos(pitch),
    );
  });

  return (
    <mesh scale={[-1, 1, 1]}>
      <sphereGeometry args={[12, 48, 32]} />
      <meshBasicMaterial map={tex} side={THREE.BackSide} />
    </mesh>
  );
}

const PRESETS: Record<
  LightingMode,
  {
    bg: string;
    sun: string;
    sunI: number;
    sunPos: [number, number, number];
    hemiSky: string;
    hemiGround: string;
    hemiI: number;
    lamps: number;
    env: number;
  }
> = {
  day: { bg: '#c9dceb', sun: '#fff6e8', sunI: 2.5, sunPos: [10, 14, 10], hemiSky: '#f2f7ff', hemiGround: '#a8967c', hemiI: 1.0, lamps: 0.15, env: 0.95 },
  golden: { bg: '#dfae80', sun: '#ffc27e', sunI: 2.75, sunPos: [18, 9, 12], hemiSky: '#ffdfbe', hemiGround: '#7a5d42', hemiI: 0.72, lamps: 0.55, env: 0.85 },
  night: { bg: '#0c1220', sun: '#8ca5e6', sunI: 0.5, sunPos: [-8, 18, 10], hemiSky: '#43537d', hemiGround: '#1a1815', hemiI: 0.35, lamps: 1.15, env: 0.25 },
};

/** Fallback live 3D camera inside rooms without a dedicated panorama render */
function FallbackRoomCamera({
  layout,
  room,
  yawTargetRef,
  pitchTargetRef,
}: {
  layout: InteriorLayout;
  room: InteriorRoom;
  yawTargetRef: React.MutableRefObject<number>;
  pitchTargetRef: React.MutableRefObject<number>;
}) {
  const { camera } = useThree();
  const smoothYaw = useRef(0);
  const smoothPitch = useRef(-0.04);

  const basePose = useMemo(() => {
    const cx = room.x + room.w / 2;
    const cz = room.z + room.d / 2;
    const rx = Math.max(0.45, Math.min(room.w * 0.34, 1.35));
    const rz = Math.max(0.45, Math.min(room.d * 0.34, 1.35));
    const px = cx - rx * 0.65;
    const pz = cz + rz * 0.72;
    const baseYaw = Math.atan2(cx - px, cz - pz);
    return { pos: new THREE.Vector3(px, 1.46, pz), baseYaw };
  }, [room]);

  useEffect(() => {
    camera.position.copy(basePose.pos);
    yawTargetRef.current = 0;
    pitchTargetRef.current = -0.03;
    smoothYaw.current = 0;
    smoothPitch.current = -0.03;
  }, [basePose, camera, layout.key, yawTargetRef, pitchTargetRef]);

  useFrame((_, dt) => {
    const k = 1 - Math.exp(-8 * Math.min(dt, 0.05));
    smoothYaw.current = THREE.MathUtils.lerp(smoothYaw.current, yawTargetRef.current, k);
    smoothPitch.current = THREE.MathUtils.lerp(smoothPitch.current, pitchTargetRef.current, k);
    const yaw = basePose.baseYaw + smoothYaw.current;
    const pitch = smoothPitch.current;
    camera.lookAt(
      camera.position.x + Math.sin(yaw) * Math.cos(pitch),
      camera.position.y + Math.sin(pitch),
      camera.position.z + Math.cos(yaw) * Math.cos(pitch),
    );
  });

  return null;
}

function RadarGauge({ angleDeg }: { angleDeg: number }) {
  const clamped = Math.max(0, Math.min(180, Math.round(angleDeg)));
  const rad = ((clamped - 90) * Math.PI) / 180;
  const cx = 26;
  const cy = 26;
  const r = 18;
  const fovHalf = (28 * Math.PI) / 180;
  const x1 = cx + Math.sin(rad - fovHalf) * r;
  const y1 = cy - Math.cos(rad - fovHalf) * r;
  const x2 = cx + Math.sin(rad + fovHalf) * r;
  const y2 = cy - Math.cos(rad + fovHalf) * r;
  const dotX = cx + Math.sin(rad) * 8;
  const dotY = cy - Math.cos(rad) * 8;

  return (
    <div className="flex items-center gap-3">
      <div className="flex h-14 w-14 items-center justify-center rounded-full border border-white/25 bg-black/45 backdrop-blur-md">
        <svg viewBox="0 0 52 52" className="h-12 w-12" aria-hidden="true">
          <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
          <path
            d={`M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`}
            fill="rgba(255,255,255,0.88)"
          />
          <circle cx={dotX} cy={dotY} r="1.8" fill="#11151d" />
          <circle cx={cx} cy={cy} r="2.2" fill="#11151d" stroke="#ffffff" strokeWidth="1" />
        </svg>
      </div>
      <div className="rounded-xl border border-white/15 bg-black/45 px-2.5 py-1.5 backdrop-blur-md">
        <div className="text-2xl font-light tracking-tight text-white tabular-nums leading-none">
          {clamped}°
        </div>
        <div className="mt-1 text-[9px] font-medium uppercase tracking-[0.2em] text-white/75">
          OF 180° · LIVE VIEW
        </div>
      </div>
    </div>
  );
}

export default function RoomLiveModal({
  unitKey,
  unitLabel,
  unitRera,
  floor,
  tierName,
  room,
  roomIndex,
  rooms,
  lighting,
  onSelectRoom,
  onClose,
  onBook,
}: RoomLiveModalProps) {
  const layout = INTERIORS[unitKey];
  const P = PRESETS[lighting];
  const panoUrl = panoramaUrlForRoom(room);
  const yawTargetRef = useRef(0);
  const pitchTargetRef = useRef(0);
  const draggingRef = useRef(false);
  const lastPtr = useRef({ x: 0, y: 0 });
  const [angleDeg, setAngleDeg] = useState(90);

  useEffect(() => {
    setAngleDeg(90);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') stepRoom(1);
      if (e.key === 'ArrowLeft') stepRoom(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.id]);

  const stepRoom = (delta: number) => {
    const idx = rooms.findIndex((r) => r.id === room.id);
    if (idx === -1) return;
    const next = rooms[(idx + delta + rooms.length) % rooms.length];
    onSelectRoom(next.id);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    lastPtr.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const dx = e.clientX - lastPtr.current.x;
    const dy = e.clientY - lastPtr.current.y;
    lastPtr.current = { x: e.clientX, y: e.clientY };

    yawTargetRef.current = THREE.MathUtils.clamp(
      yawTargetRef.current + (panoUrl ? -dx : dx) * 0.006,
      -Math.PI / 2,
      Math.PI / 2,
    );
    pitchTargetRef.current = THREE.MathUtils.clamp(
      pitchTargetRef.current - dy * 0.0035,
      -0.38,
      0.32,
    );

    const deg = 90 + (yawTargetRef.current / (Math.PI / 2)) * 90 * (panoUrl ? 1 : -1);
    setAngleDeg(deg);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  const padNum = String(roomIndex).padStart(2, '0');
  const cx = layout.w / 2;
  const cz = layout.d / 2;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090c11]/75 p-4 backdrop-blur-2xl md:p-8"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${room.label} live 180 degree view`}
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in relative flex w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#12161d] shadow-[0_40px_100px_rgba(0,0,0,0.65)]"
      >
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#12161d]">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="h-full w-full cursor-grab select-none active:cursor-grabbing"
          >
            <Canvas
              dpr={[1, 1.5]}
              style={{ width: '100%', height: '100%', display: 'block' }}
              camera={{ fov: panoUrl ? 72 : 66, near: 0.06, far: 200 }}
              gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: panoUrl ? 1.0 : 1.08 }}
            >
              {panoUrl ? (
                <Suspense fallback={null}>
                  <PanoramaSphere
                    key={panoUrl}
                    url={panoUrl}
                    yawTargetRef={yawTargetRef}
                    pitchTargetRef={pitchTargetRef}
                  />
                </Suspense>
              ) : (
                <>
                  <color attach="background" args={[P.bg]} />
                  <fog attach="fog" args={[P.bg, 22, 90]} />
                  <hemisphereLight args={[P.hemiSky, P.hemiGround, P.hemiI]} />
                  <directionalLight
                    color={P.sun}
                    intensity={P.sunI}
                    position={[cx + P.sunPos[0], P.sunPos[1], cz + P.sunPos[2]]}
                  />
                  <pointLight
                    position={[room.x + room.w / 2, 2.35, room.z + room.d / 2]}
                    color="#ffe2b3"
                    intensity={1.6 + P.lamps * 2.2}
                    distance={9}
                  />
                  <Environment key={lighting} frames={1} resolution={64}>
                    <Lightformer form="rect" intensity={P.env * 2.2} position={[0, 6, -12]} scale={[22, 8, 1]} color={P.sun} />
                    <Lightformer form="rect" intensity={P.env * 1.1} position={[0, 8, 6]} rotation-x={Math.PI / 2} scale={[18, 18, 1]} color="#ffffff" />
                  </Environment>
                  <LightCtx.Provider value={P.lamps}>
                    <Shell layout={layout} mode={lighting} ceilingVisible showRoomLights={false} />
                    {layout.zones.map((z, i) => (
                      <ZoneView key={i} z={z} />
                    ))}
                  </LightCtx.Provider>
                  <FallbackRoomCamera
                    layout={layout}
                    room={room}
                    yawTargetRef={yawTargetRef}
                    pitchTargetRef={pitchTargetRef}
                  />
                </>
              )}
            </Canvas>
          </div>

          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/28" />

          <div className="pointer-events-none absolute left-5 top-5 z-10">
            <RadarGauge angleDeg={angleDeg} />
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close room view"
            className="absolute right-5 top-5 z-20 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/55 text-white backdrop-blur-md transition hover:bg-white hover:text-[#11151d]"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="pointer-events-none absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/15 bg-black/45 px-3 py-1 text-[10px] uppercase tracking-[0.2em] text-white/80 backdrop-blur-md">
            {panoUrl && <span className="h-1.5 w-1.5 rounded-full bg-[#7ee0a8]" />}
            <span>{panoUrl ? 'Cycles Ray-Traced · Drag to pan 180°' : 'Drag left or right to pan 180°'}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 bg-[#141820] px-6 py-5">
          <div className="min-w-0">
            <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-white/55">
              {tierName.toUpperCase()} · FLOOR {floor} · ROOM {padNum}
            </p>
            <div className="mt-1 flex flex-wrap items-baseline gap-3">
              <h2 className="text-2xl font-medium tracking-tight text-white">
                {room.label}
              </h2>
              <span className="text-xs text-white/60">
                {room.dim ? `${room.dim} · ` : ''}
                {unitLabel} ({unitRera} RERA)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => stepRoom(-1)}
              aria-label="Previous room"
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/18 bg-white/5 text-white/80 transition hover:bg-white/15 hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              onClick={() => stepRoom(1)}
              aria-label="Next room"
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/18 bg-white/5 text-white/80 transition hover:bg-white/15 hover:text-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              onClick={onBook}
              className="hud-pill-white ml-1 cursor-pointer rounded-full px-6 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em]"
            >
              Book a viewing
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
