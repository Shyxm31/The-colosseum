'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { CEIL, INTERIORS, type InteriorLayout, type InteriorRoom, type LightingMode, type UnitKey } from '@/data/interiors';
import { LightCtx, ZoneView } from '@/components/interior/Furniture';
import { Shell } from '@/components/interior/Shell';

export interface InteriorSceneProps {
  unit: UnitKey;
  /** Reuse the exterior's active lighting mode. */
  lighting: LightingMode;
  onExit: () => void;
  initialRoom?: string;
}

/* ---------------------------------------------------------------- lighting presets */
interface Preset {
  bg: string; sun: string; sunI: number; sunPos: [number, number, number];
  hemiI: number; hemiSky: string; hemiGround: string; lamps: number; env: number;
}
const PRESET: Record<LightingMode, Preset> = {
  day: { bg: '#d4e2ee', sun: '#fff7ea', sunI: 2.8, sunPos: [10, 26, 16], hemiI: 0.95, hemiSky: '#eef5ff', hemiGround: '#b9a890', lamps: 0, env: 1.0 },
  golden: { bg: '#e8b688', sun: '#ffc17c', sunI: 2.6, sunPos: [16, 16, 14], hemiI: 0.65, hemiSky: '#ffe3c2', hemiGround: '#8a6a4c', lamps: 0.35, env: 0.78 },
  night: { bg: '#070b1c', sun: '#9db4ff', sunI: 0.4, sunPos: [-10, 30, 12], hemiI: 0.2, hemiSky: '#4a5a8a', hemiGround: '#15151c', lamps: 1, env: 0.18 },
};

function Lighting({ layout, mode }: { layout: InteriorLayout; mode: LightingMode }) {
  const p = PRESET[mode];
  const sun = useRef<THREE.DirectionalLight>(null);
  const cx = layout.w / 2;
  const cz = layout.d / 2;
  useLayoutEffect(() => {
    const l = sun.current;
    if (!l) return;
    l.target.position.set(cx, 0, cz);
    l.target.updateMatrixWorld();
  }, [cx, cz, mode]);
  return (
    <>
      <color attach="background" args={[p.bg]} />
      <fog attach="fog" args={[p.bg, 90, 420]} />
      <hemisphereLight args={[p.hemiSky, p.hemiGround, p.hemiI]} />
      <directionalLight
        ref={sun}
        color={p.sun}
        intensity={p.sunI}
        position={[cx + p.sunPos[0], p.sunPos[1], cz + p.sunPos[2]]}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-layout.w * 0.7}
        shadow-camera-right={layout.w * 0.7}
        shadow-camera-top={layout.d * 1.2}
        shadow-camera-bottom={-layout.d * 1.2}
        shadow-camera-near={1}
        shadow-camera-far={120}
        shadow-bias={-0.0004}
      />
      <Environment key={mode} frames={1} resolution={64}>
        <Lightformer form="rect" intensity={p.env * 2.5} position={[0, 6, -12]} scale={[24, 8, 1]} color={p.sun} />
        <Lightformer form="rect" intensity={p.env} position={[0, 8, 8]} rotation-x={Math.PI / 2} scale={[20, 20, 1]} color="#ffffff" />
      </Environment>
    </>
  );
}

/* ---------------------------------------------------------------- camera views */
interface View { pos: THREE.Vector3; tgt: THREE.Vector3; max: number; min: number }

function viewFor(layout: InteriorLayout, room: InteriorRoom | undefined, dollhouse: boolean): View {
  const mx = (x: number) => (layout.mirror ? layout.w - x : x);
  if (dollhouse || !room) {
    const span = Math.max(layout.w, layout.d);
    return {
      // North (-z) stays UP so dollhouse orientation matches the brochure floor plan exactly
      pos: new THREE.Vector3(mx(layout.w / 2), span * 1.18, layout.d / 2 + layout.d * 0.28),
      tgt: new THREE.Vector3(mx(layout.w / 2), 0, layout.d / 2),
      max: span * 2.6, min: 4.5,
    };
  }
  if (room.cam) {
    const pos = new THREE.Vector3(mx(room.cam.from[0]), room.cam.from[1], room.cam.from[2]);
    const tgt = new THREE.Vector3(mx(room.cam.to[0]), room.cam.to[1], room.cam.to[2]);
    return { pos, tgt, max: pos.distanceTo(tgt) * 1.15, min: 0.6 };
  }
  const cx = room.x + room.w / 2;
  const cz = room.z + room.d / 2;
  const small = Math.min(room.w, room.d);
  const r = THREE.MathUtils.clamp(small * 0.36, 0.9, 2.0);
  const tgt = new THREE.Vector3(mx(cx), 1.0, cz);
  const pos = new THREE.Vector3(mx(cx + r * 0.75), 1.55, cz + r * 0.65);
  return { pos, tgt, max: THREE.MathUtils.clamp(small * 0.45 - 0.15, 1.1, 2.3), min: 0.5 };
}

type Evt = { addEventListener: (t: string, f: () => void) => void; removeEventListener: (t: string, f: () => void) => void };

function Rig({ layout, room, dollhouse }: { layout: InteriorLayout; room: InteriorRoom | undefined; dollhouse: boolean }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as (THREE.EventDispatcher & { target: THREE.Vector3; update: () => void }) | null;
  const goal = useRef({ pos: new THREE.Vector3(), tgt: new THREE.Vector3(), active: false });

  useEffect(() => {
    const v = viewFor(layout, room, dollhouse);
    goal.current.pos.copy(v.pos);
    goal.current.tgt.copy(v.tgt);
    goal.current.active = true;
  }, [layout, room, dollhouse]);

  useEffect(() => {
    if (!controls) return;
    const c = controls as unknown as Evt;
    const stop = () => { goal.current.active = false; };
    c.addEventListener('start', stop);
    return () => c.removeEventListener('start', stop);
  }, [controls]);

  useFrame((_, dt) => {
    const g = goal.current;
    if (g.active) {
      const k = 1 - Math.pow(0.002, dt);
      camera.position.lerp(g.pos, k);
      if (controls) {
        controls.target.lerp(g.tgt, k);
        controls.update();
      } else {
        camera.lookAt(g.tgt);
      }
      const done = camera.position.distanceTo(g.pos) < 0.03 && (!controls || controls.target.distanceTo(g.tgt) < 0.03);
      if (done) g.active = false;
    } else if (!dollhouse) {
      // keep the camera inside the flat so it never clips through the outer walls or ceiling
      const p = camera.position;
      p.x = THREE.MathUtils.clamp(p.x, 0.22, layout.w - 0.22);
      p.z = THREE.MathUtils.clamp(p.z, 0.22, layout.d - 0.22);
      p.y = THREE.MathUtils.clamp(p.y, 0.35, CEIL - 0.15);
    }
  });
  return null;
}

/* ---------------------------------------------------------------- scene */
function World({ layout, mode, dollhouse }: { layout: InteriorLayout; mode: LightingMode; dollhouse: boolean }) {
  const lamps = PRESET[mode].lamps;
  return (
    <LightCtx.Provider value={lamps}>
      <Lighting layout={layout} mode={mode} />
      <group position={[layout.mirror ? layout.w : 0, 0, 0]} scale={[layout.mirror ? -1 : 1, 1, 1]}>
        <Shell layout={layout} mode={mode} ceilingVisible={!dollhouse} />
        {layout.zones.map((z, i) => (
          <ZoneView key={i} z={z} />
        ))}
      </group>
    </LightCtx.Provider>
  );
}

/* ---------------------------------------------------------------- UI */
const glass: CSSProperties = {
  background: 'rgba(14,22,27,0.58)',
  backdropFilter: 'blur(16px) saturate(1.3)',
  WebkitBackdropFilter: 'blur(16px) saturate(1.3)',
  border: '1px solid rgba(235,228,214,0.18)',
  color: '#ebe4d6',
  fontFamily: 'system-ui, -apple-system, Segoe UI, sans-serif',
};
const pill = (on: boolean): CSSProperties => ({
  border: 0, cursor: 'pointer', borderRadius: 999, padding: '9px 16px', fontSize: 14, fontWeight: 500, whiteSpace: 'nowrap',
  background: on ? '#ebe4d6' : 'transparent', color: on ? '#0c1a1f' : '#ebe4d6', transition: 'background .25s, color .25s',
});

export default function InteriorScene({ unit, lighting, onExit, initialRoom }: InteriorSceneProps) {
  const layout = INTERIORS[unit];
  const navRooms = useMemo(() => layout.rooms.filter((r) => r.nav !== false), [layout]);
  const [roomId, setRoomId] = useState<string>(initialRoom ?? navRooms[0].id);
  const [dollhouse, setDollhouse] = useState(!initialRoom);
  const [veil, setVeil] = useState(true);
  const room = layout.rooms.find((r) => r.id === roomId);

  const view = useMemo(() => viewFor(layout, room, dollhouse), [layout, room, dollhouse]);
  // start overhead matching the exact north-up brochure floor plan orientation
  const startPos = useMemo<[number, number, number]>(
    () => [layout.w / 2, Math.max(layout.w, layout.d) * 1.18, layout.d / 2 + layout.d * 0.28],
    [layout.w, layout.d],
  );

  useEffect(() => {
    const id = requestAnimationFrame(() => setVeil(false));
    return () => cancelAnimationFrame(id);
  }, []);

  const leave = () => {
    setVeil(true);
    window.setTimeout(onExit, 450);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') leave(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pick = (id: string) => {
    setDollhouse(false);
    setRoomId(id);
  };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: '#05070a' }}>
      <Canvas shadows dpr={[1, 2]} camera={{ position: startPos, fov: 62, near: 0.05, far: 700 }} gl={{ antialias: true }}>
        <World layout={layout} mode={lighting} dollhouse={dollhouse} />
        <OrbitControls
          makeDefault
          enableDamping
          dampingFactor={0.08}
          rotateSpeed={0.55}
          zoomSpeed={0.7}
          enablePan={dollhouse}
          minDistance={view.min}
          maxDistance={view.max}
          minPolarAngle={dollhouse ? 0.05 : 0.55}
          maxPolarAngle={dollhouse ? 1.35 : 2.0}
        />
        <Rig layout={layout} room={dollhouse ? undefined : room} dollhouse={dollhouse} />
      </Canvas>

      {/* top bar */}
      <button onClick={leave} style={{ ...glass, position: 'absolute', top: 20, left: 20, borderRadius: 999, padding: '10px 18px', fontSize: 14, cursor: 'pointer' }} aria-label="Back to Building">
        ← Back to Building
      </button>
      <div style={{ ...glass, position: 'absolute', top: 20, left: '50%', transform: 'translateX(-50%)', borderRadius: 14, padding: '8px 16px', fontSize: 13, textAlign: 'center' }}>
        <strong style={{ fontWeight: 600 }}>{layout.name}</strong> · RERA Carpet: {layout.reraCarpet}
        {!dollhouse && room ? ` · ${room.label}${room.dim ? ` (${room.dim})` : ''}` : ' · Floor Plan View'}
      </div>
      <button
        onClick={() => setDollhouse((d) => !d)}
        style={{ ...glass, position: 'absolute', top: 20, right: 20, borderRadius: 999, padding: '10px 18px', fontSize: 14, cursor: 'pointer', background: dollhouse ? '#ebe4d6' : glass.background, color: dollhouse ? '#0c1a1f' : '#ebe4d6' }}
        aria-pressed={dollhouse}
      >
        Top-Down Dollhouse View
      </button>

      {/* room bar */}
      <nav style={{ ...glass, position: 'absolute', left: '50%', bottom: 22, transform: 'translateX(-50%)', display: 'flex', gap: 4, padding: 6, borderRadius: 999, maxWidth: 'calc(100vw - 24px)', overflowX: 'auto' }} aria-label="Rooms">
        {navRooms.map((r) => (
          <button key={r.id} onClick={() => pick(r.id)} style={pill(!dollhouse && r.id === roomId)}>
            {r.label}
          </button>
        ))}
      </nav>

      <div style={{ position: 'absolute', inset: 0, background: '#05070a', opacity: veil ? 1 : 0, transition: 'opacity 0.9s ease', pointerEvents: 'none' }} />
    </div>
  );
}
