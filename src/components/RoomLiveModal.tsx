'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import * as THREE from 'three';
import { X } from 'lucide-react';
import type { InteriorRoom, LightingMode, UnitKey } from '@/data/interiors';
import { useIsMobileDevice } from '@/lib/devicePerf';
import {
  CONCEPT_INTERIOR_ROOMS,
  ExactResidenceGLB,
  type ConceptInteriorRoom,
} from './WalkthroughScene';

export interface RoomLiveModalProps {
  unitKey: UnitKey;
  unitLabel: string;
  unitRera: string;
  floor: number;
  tierName: string;
  room: InteriorRoom;
  roomIndex: number;
  rooms: InteriorRoom[];
  lighting: LightingMode;
  onSelectRoom: (id: string) => void;
  onClose: () => void;
  onBook: () => void;
}

function mapRoomToConceptView(room: InteriorRoom): ConceptInteriorRoom {
  if (room.kind === 'balcony') return CONCEPT_INTERIOR_ROOMS[1];
  if (room.kind === 'dining' || room.kind === 'kitchen') return CONCEPT_INTERIOR_ROOMS[2];
  if (room.id === 'master') return CONCEPT_INTERIOR_ROOMS[3];
  if (room.id === 'bedroom_nw' || room.id === 'bedroom_2') return CONCEPT_INTERIOR_ROOMS[4];
  if (room.kind === 'bedroom') return CONCEPT_INTERIOR_ROOMS[5];
  return CONCEPT_INTERIOR_ROOMS[0];
}

function RoomLookRig({
  targetRoom,
  yawPitchRef,
  onHeadingChange,
}: {
  targetRoom: ConceptInteriorRoom;
  yawPitchRef: React.MutableRefObject<{ yaw: number; pitch: number }>;
  onHeadingChange: (deg: number) => void;
}) {
  const { camera } = useThree();
  const lastDeg = useRef(-1);
  const smoothYaw = useRef(THREE.MathUtils.degToRad(targetRoom.yawDeg));
  const smoothPitch = useRef(0);

  useEffect(() => {
    camera.position.set(targetRoom.x, 1.62, targetRoom.z);
    yawPitchRef.current.yaw = THREE.MathUtils.degToRad(targetRoom.yawDeg);
    yawPitchRef.current.pitch = 0;
    smoothYaw.current = yawPitchRef.current.yaw;
    smoothPitch.current = 0;
  }, [targetRoom, camera, yawPitchRef]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const k = 1 - Math.exp(-10 * dt);
    smoothYaw.current = THREE.MathUtils.lerp(smoothYaw.current, yawPitchRef.current.yaw, k);
    smoothPitch.current = THREE.MathUtils.lerp(smoothPitch.current, yawPitchRef.current.pitch, k);

    camera.lookAt(
      camera.position.x + Math.sin(smoothYaw.current) * Math.cos(smoothPitch.current),
      camera.position.y + Math.sin(smoothPitch.current),
      camera.position.z - Math.cos(smoothYaw.current) * Math.cos(smoothPitch.current),
    );

    const deg = (((Math.round((smoothYaw.current * 180) / Math.PI) % 360) + 360) % 360);
    if (deg !== lastDeg.current) {
      lastDeg.current = deg;
      onHeadingChange(deg);
    }
  });

  return null;
}

export default function RoomLiveModal({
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
  const conceptTarget = useMemo(() => mapRoomToConceptView(room), [room]);
  const isMobile = useIsMobileDevice();
  const [dpr, setDpr] = useState<[number, number]>([1, 1.5]);
  const [heading, setHeading] = useState(Math.round(conceptTarget.yawDeg));
  useEffect(() => {
    setDpr(isMobile ? [1, 1.25] : [1, 1.5]);
  }, [isMobile]);
  const yawPitchRef = useRef({
    yaw: THREE.MathUtils.degToRad(conceptTarget.yawDeg),
    pitch: 0,
  });
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0,
    y: 0,
  });

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [onClose]);

  const isNight = lighting === 'night';
  const isGolden = lighting === 'golden';
  const normDeg = ((heading % 360) + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const cardinal = dirs[Math.round(normDeg / 45) % 8];

  const wedgePath = useMemo(() => {
    const cx = 24;
    const cy = 24;
    const r = 20;
    const half = 34;
    const pt = (d: number) => {
      const rad = (d * Math.PI) / 180;
      return `${(cx + r * Math.sin(rad)).toFixed(1)},${(cy - r * Math.cos(rad)).toFixed(1)}`;
    };
    return `M${cx},${cy}L${pt(normDeg - half)}A${r},${r} 0 0 1 ${pt(normDeg + half)}Z`;
  }, [normDeg]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-md md:p-6"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in hud-glass relative flex w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-white/18 bg-[#12100e]"
      >
        {/* Top Interactive 360° Canvas using exact residence.glb interior */}
        <div className="relative h-[54vh] w-full bg-[#0c0a09] md:h-[62vh]">
          <div
            onPointerDown={(e) => {
              dragRef.current = { active: true, x: e.clientX, y: e.clientY };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!dragRef.current.active) return;
              const dx = e.clientX - dragRef.current.x;
              const dy = e.clientY - dragRef.current.y;
              dragRef.current.x = e.clientX;
              dragRef.current.y = e.clientY;
              yawPitchRef.current.yaw -= dx * 0.0052;
              yawPitchRef.current.pitch = THREE.MathUtils.clamp(
                yawPitchRef.current.pitch - dy * 0.004,
                -1.15,
                1.15,
              );
            }}
            onPointerUp={(e) => {
              dragRef.current.active = false;
              e.currentTarget.releasePointerCapture(e.pointerId);
            }}
            className="h-full w-full touch-none cursor-grab active:cursor-grabbing"
          >
            <Canvas
              dpr={dpr}
              camera={{ fov: 72, near: 0.08, far: 120 }}
              gl={{
                antialias: true,
                powerPreference: 'high-performance',
                toneMapping: THREE.ACESFilmicToneMapping,
                toneMappingExposure: isNight ? 0.96 : 1.08,
              }}
            >
              <PerformanceMonitor
                onDecline={() => setDpr([0.85, 1])}
                onIncline={() => setDpr(isMobile ? [1, 1.25] : [1, 1.5])}
              />
              <color attach="background" args={[isNight ? '#0a1426' : isGolden ? '#d9b595' : '#a8cbe6']} />
              <hemisphereLight
                args={[
                  isNight ? '#55679c' : '#fff1dd',
                  isNight ? '#141019' : '#6b5540',
                  isNight ? 0.72 : isGolden ? 1.35 : 1.55,
                ]}
              />
              <directionalLight
                position={[-20, 24, 18]}
                color={isNight ? '#8ea6e8' : '#ffc891'}
                intensity={isNight ? 0.55 : isGolden ? 2.1 : 2.3}
              />
              <pointLight position={[1.8, 2.5, -1.0]} color="#ffe2b5" intensity={isNight ? 18 : 9} distance={14} decay={2} />
              <pointLight position={[-1.4, 2.5, 0.8]} color="#ffdfb0" intensity={isNight ? 16 : 8} distance={12} decay={2} />
              <pointLight position={[-2.0, 2.4, 2.3]} color="#ffdbad" intensity={isNight ? 12 : 6} distance={10} decay={2} />
              <pointLight position={[-1.9, 2.4, -3.7]} color="#ffdbad" intensity={isNight ? 12 : 6} distance={10} decay={2} />
              <pointLight position={[2.7, 2.4, -1.5]} color="#ffdbad" intensity={isNight ? 12 : 6} distance={10} decay={2} />
              <Suspense fallback={null}>
                <ExactResidenceGLB light={lighting} showRoof />
                <RoomLookRig
                  targetRoom={conceptTarget}
                  yawPitchRef={yawPitchRef}
                  onHeadingChange={setHeading}
                />
              </Suspense>
            </Canvas>
          </div>

          {/* 360° Compass Radar Gauge (outside pointer-capture div!) */}
          <div className="pointer-events-none absolute left-4 top-4 flex items-center gap-2.5 rounded-full border border-white/18 bg-black/55 py-1.5 pl-1.5 pr-4 backdrop-blur-md">
            <svg viewBox="0 0 48 48" className="h-9 w-9">
              <circle cx={24} cy={24} r={21} fill="none" stroke="rgba(223,185,130,0.35)" strokeWidth={2} />
              <path d={wedgePath} fill="rgba(223,185,130,0.58)" />
              <circle cx={24} cy={24} r={2.2} fill="#ffffff" />
            </svg>
            <div>
              <p className="text-sm font-semibold leading-none text-[#dfb982] tabular-nums">
                {normDeg}° {cardinal}
              </p>
              <p className="mt-0.5 text-[9.5px] uppercase tracking-[0.16em] text-white/60">
                Full 360° view
              </p>
            </div>
          </div>

          {/* Close button (outside pointer-capture div so clicks always fire!) */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close room view"
            className="absolute right-4 top-4 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/55 text-white backdrop-blur-md transition hover:bg-white hover:text-[#11151d]"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-white/15 bg-black/50 px-3.5 py-1 text-[9.5px] uppercase tracking-[0.18em] text-white/75 backdrop-blur-md">
            Drag to look 360° around {room.label}
          </div>
        </div>

        {/* Footer Info & Room Switcher */}
        <div className="flex flex-col gap-3 p-4 md:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#dfb982]">
                Floor {floor} · {tierName} · {unitLabel} · {unitRera} RERA
              </p>
              <h2 className="serif mt-0.5 text-2xl font-medium text-white md:text-3xl">
                {String(roomIndex).padStart(2, '0')} · {room.label}
              </h2>
              {room.dim && <p className="text-xs text-white/60">{room.dim}</p>}
            </div>

            <button
              type="button"
              onClick={onBook}
              className="hud-pill-white cursor-pointer rounded-full px-5 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.16em]"
            >
              Book a viewing
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {rooms.map((r) => {
              const active = r.id === room.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onSelectRoom(r.id)}
                  className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-[10.5px] font-medium transition ${
                    active
                      ? 'border-[#dfb982] bg-[#dfb982] text-[#0c0a09]'
                      : 'border-white/18 bg-white/5 text-white/75 hover:bg-white/12 hover:text-white'
                  }`}
                >
                  {r.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
