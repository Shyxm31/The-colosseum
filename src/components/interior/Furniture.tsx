'use client';

import * as THREE from 'three';
import { createContext, useContext } from 'react';
import type { ReactElement } from 'react';
import { CEIL, type Slot, type Zone, type ZoneOpts } from '@/data/interiors';
import { M } from './materials';

/** 0 (lights off) → 1 (night). Drives lamp, LED and pendant glow. */
export const LightCtx = createContext(0);

export type V3 = [number, number, number];
const rotProp = (r?: V3) => (r ? { rotation: r } : {});

/* ---------------------------------------------------------------- primitives */
export function B({ p, s, m, r, c = true }: { p: V3; s: V3; m: THREE.Material; r?: V3; c?: boolean }) {
  return (
    <mesh position={p} {...rotProp(r)} castShadow={c} receiveShadow material={m}>
      <boxGeometry args={s} />
    </mesh>
  );
}

function Cy({ p, r, h, m, rt, rot, seg = 20 }: { p: V3; r: number; h: number; m: THREE.Material; rt?: number; rot?: V3; seg?: number }) {
  return (
    <mesh position={p} {...rotProp(rot)} castShadow receiveShadow material={m}>
      <cylinderGeometry args={[rt ?? r, r, h, seg]} />
    </mesh>
  );
}

function Sp({ p, r, m, sc }: { p: V3; r: number; m: THREE.Material; sc?: V3 }) {
  return (
    <mesh position={p} {...(sc ? { scale: sc } : {})} castShadow material={m}>
      <sphereGeometry args={[r, 14, 10]} />
    </mesh>
  );
}

function Glow({ p, s, color = '#ffd9a0', k = 2.4, base = 0.04, r }: { p: V3; s: V3; color?: string; k?: number; base?: number; r?: V3 }) {
  const lv = useContext(LightCtx);
  return (
    <mesh position={p} {...rotProp(r)}>
      <boxGeometry args={s} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={base + lv * k} roughness={0.5} />
    </mesh>
  );
}

function GlowCy({ p, rt, rb, h, color = '#ffe2b0', k = 2.2 }: { p: V3; rt: number; rb: number; h: number; color?: string; k?: number }) {
  const lv = useContext(LightCtx);
  return (
    <mesh position={p}>
      <cylinderGeometry args={[rt, rb, h, 24, 1, true]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.08 + lv * k} side={THREE.DoubleSide} roughness={0.8} />
    </mesh>
  );
}

/* ---------------------------------------------------------------- small props */
function Plant({ p, s = 1 }: { p: V3; s?: number }) {
  return (
    <group position={p} scale={s}>
      <Cy p={[0, 0.2, 0]} r={0.15} rt={0.19} h={0.4} m={M.pot} />
      <Cy p={[0, 0.4, 0]} r={0.17} h={0.03} m={M.soil} />
      <Sp p={[0, 0.78, 0]} r={0.3} m={M.leaf} sc={[1, 1.15, 1]} />
      <Sp p={[0.14, 1.0, 0.08]} r={0.2} m={M.leaf2} />
      <Sp p={[-0.13, 1.06, -0.06]} r={0.19} m={M.leaf} />
      <Sp p={[0, 1.22, 0]} r={0.15} m={M.leaf2} />
    </group>
  );
}

function Art({ p, s, rot }: { p: V3; s: [number, number]; rot?: V3 }) {
  return (
    <group position={p} {...rotProp(rot)}>
      <B p={[0, 0, 0]} s={[s[0], s[1], 0.04]} m={M.frame} c={false} />
      <B p={[0, 0, 0.022]} s={[s[0] - 0.1, s[1] - 0.1, 0.01]} m={M.art3} c={false} />
      <B p={[-s[0] * 0.15, s[1] * 0.08, 0.03]} s={[s[0] * 0.38, s[1] * 0.5, 0.01]} m={M.art1} c={false} />
      <B p={[s[0] * 0.18, -s[1] * 0.1, 0.034]} s={[s[0] * 0.3, s[1] * 0.42, 0.01]} m={M.art2} c={false} />
    </group>
  );
}

function Lamp({ p, h = 0.22, k = 2.2 }: { p: V3; h?: number; k?: number }) {
  return (
    <group position={p}>
      <Cy p={[0, 0.03, 0]} r={0.07} h={0.06} m={M.brass} />
      <Cy p={[0, 0.13, 0]} r={0.012} h={0.2} m={M.brass} />
      <GlowCy p={[0, 0.2 + h / 2, 0]} rt={0.09} rb={0.14} h={h} k={k} />
    </group>
  );
}

/* ---------------------------------------------------------------- living */
function Sofa({ w, ell }: { w: number; ell: boolean }) {
  const n = 3;
  const cw = (w - 0.44) / n;
  return (
    <group>
      <B p={[0, 0.2, 0]} s={[w, 0.34, 0.95]} m={M.sofaBase} />
      <B p={[0, 0.62, -0.37]} s={[w, 0.56, 0.2]} m={M.sofa} />
      <B p={[-(w / 2 - 0.11), 0.46, 0]} s={[0.22, 0.56, 0.95]} m={M.sofa} />
      {!ell && <B p={[w / 2 - 0.11, 0.46, 0]} s={[0.22, 0.56, 0.95]} m={M.sofa} />}
      {Array.from({ length: n }, (_, i) => (
        <group key={i}>
          <B p={[-w / 2 + 0.22 + cw * (i + 0.5), 0.46, 0.08]} s={[cw - 0.02, 0.2, 0.72]} m={M.sofa} />
          <B p={[-w / 2 + 0.22 + cw * (i + 0.5), 0.7, -0.2]} s={[cw - 0.04, 0.4, 0.16]} r={[-0.18, 0, 0]} m={M.sofaLight} />
        </group>
      ))}
      <B p={[-w / 2 + 0.5, 0.66, 0]} s={[0.4, 0.38, 0.12]} r={[-0.25, 0.2, 0.12]} m={M.pillowA} />
      <B p={[w / 2 - 0.5, 0.66, 0]} s={[0.4, 0.38, 0.12]} r={[-0.25, -0.2, -0.12]} m={M.pillowB} />
      <B p={[w / 2 - 0.9, 0.64, 0.02]} s={[0.36, 0.34, 0.1]} r={[-0.25, 0.1, 0]} m={M.pillowC} />
      {ell && (
        <group>
          <B p={[w / 2 + 0.48, 0.2, 0.475]} s={[0.96, 0.34, 1.9]} m={M.sofaBase} />
          <B p={[w / 2 + 0.48, 0.44, 0.56]} s={[0.84, 0.18, 1.7]} m={M.sofa} />
          <B p={[w / 2 + 0.92, 0.46, 0.475]} s={[0.12, 0.56, 1.9]} m={M.sofa} />
          <B p={[w / 2 + 0.48, 0.65, 1.35]} s={[0.4, 0.36, 0.12]} r={[-0.5, 0, 0]} m={M.pillowC} />
        </group>
      )}
    </group>
  );
}

function CoffeeTable({ p }: { p: V3 }) {
  return (
    <group position={p}>
      <B p={[0, 0.4, 0]} s={[1.1, 0.05, 0.6]} m={M.wood} />
      <B p={[0, 0.2, 0]} s={[0.9, 0.04, 0.42]} m={M.woodDark} />
      {[-1, 1].flatMap((x) => [-1, 1].map((z) => <B key={`${x}${z}`} p={[x * 0.5, 0.2, z * 0.25]} s={[0.05, 0.4, 0.05]} m={M.woodDark} />))}
      <Cy p={[-0.25, 0.53, 0.05]} r={0.05} rt={0.035} h={0.2} m={M.ceramic} />
      <Sp p={[-0.25, 0.68, 0.05]} r={0.07} m={M.leaf2} />
      <B p={[0.2, 0.44, -0.05]} s={[0.32, 0.03, 0.24]} m={M.art2} r={[0, 0.2, 0]} />
      <B p={[0.2, 0.465, -0.05]} s={[0.28, 0.02, 0.2]} m={M.art1} r={[0, 0.3, 0]} />
      <Cy p={[0.36, 0.46, 0.14]} r={0.07} h={0.05} m={M.brass} />
    </group>
  );
}

function LivingSet({ w, d, o }: { w: number; d: number; o: ZoneOpts }) {
  const ell = !!o.ell;
  const sw = Math.min(ell ? 2.4 : 2.3, w - (ell ? 1.3 : 0.3));
  const tvW = Math.min(2.2, w * 0.7);
  const rugD = Math.min(2.3, d - 1.7);
  const rugW = Math.min(3.2, w - 0.2);
  const rugZ = -d / 2 + 0.7 + rugD / 2;
  return (
    <group>
      {/* TV wall */}
      <B p={[0, 1.15, -d / 2 + 0.015]} s={[tvW + 0.6, 2.3, 0.03]} m={M.oak} c={false} />
      <B p={[0, 0.5, -d / 2 + 0.22]} s={[tvW, 0.4, 0.38]} m={M.walnut} />
      <B p={[0, 1.25, -d / 2 + 0.06]} s={[1.5, 0.86, 0.05]} m={M.tvBlack} />
      <B p={[0, 1.25, -d / 2 + 0.09]} s={[1.44, 0.8, 0.01]} m={M.screen} c={false} />
      <B p={[0, 0.76, -d / 2 + 0.22]} s={[1.0, 0.07, 0.1]} m={M.black} />
      <Glow p={[0, 0.27, -d / 2 + 0.4]} s={[tvW, 0.02, 0.03]} color="#ffb36b" k={3.2} />
      <Glow p={[0, 2.3, -d / 2 + 0.05]} s={[tvW + 0.6, 0.02, 0.03]} color="#ffc98a" k={2.4} />
      {/* soft furnishings */}
      <B p={[0, 0.008, rugZ]} s={[rugW, 0.012, rugD]} m={M.rug} c={false} />
      <B p={[0, 0.011, rugZ]} s={[rugW - 0.5, 0.012, rugD - 0.5]} m={M.rugB} c={false} />
      <CoffeeTable p={[0, 0, rugZ]} />
      <group position={[ell ? 0.48 : 0, 0, d / 2 - 0.6]} rotation={[0, Math.PI, 0]}>
        <Sofa w={sw} ell={ell} />
      </group>
      <Cy p={[w / 2 - 0.28, 0.025, -d / 2 + 0.3]} r={0.14} h={0.05} m={M.brass} />
      <Cy p={[w / 2 - 0.28, 0.85, -d / 2 + 0.3]} r={0.012} h={1.5} m={M.brass} />
      <GlowCy p={[w / 2 - 0.28, 1.65, -d / 2 + 0.3]} rt={0.14} rb={0.2} h={0.3} />
      <Plant p={[-w / 2 + 0.3, 0, -d / 2 + 0.3]} />
      <Art p={[0, 1.6, d / 2 - 0.03]} s={[1.4, 0.9]} rot={[0, Math.PI, 0]} />
    </group>
  );
}

/* ---------------------------------------------------------------- dining */
function Chair({ p, rot }: { p: V3; rot: number }) {
  return (
    <group position={p} rotation={[0, rot, 0]}>
      <B p={[0, 0.46, 0]} s={[0.45, 0.05, 0.45]} m={M.chairSeat} />
      <B p={[0, 0.74, -0.21]} s={[0.45, 0.5, 0.04]} m={M.wood} r={[-0.08, 0, 0]} />
      {[-1, 1].flatMap((x) => [-1, 1].map((z) => <B key={`${x}${z}`} p={[x * 0.19, 0.22, z * 0.19]} s={[0.035, 0.44, 0.035]} m={M.woodDark} />))}
    </group>
  );
}

function DiningSet({ o }: { o: ZoneOpts }) {
  const seats = o.seats ?? 4;
  const len = seats >= 6 ? 2.0 : 1.5;
  const per = seats >= 6 ? 2 : seats / 2;
  const xs = Array.from({ length: per }, (_, i) => (i - (per - 1) / 2) * 0.72);
  return (
    <group>
      <B p={[0, 0.76, 0]} s={[len, 0.05, 0.95]} m={M.marble} />
      <B p={[-(len / 2 - 0.25), 0.37, 0]} s={[0.08, 0.72, 0.7]} m={M.woodDark} />
      <B p={[len / 2 - 0.25, 0.37, 0]} s={[0.08, 0.72, 0.7]} m={M.woodDark} />
      <B p={[0, 0.2, 0]} s={[len - 0.5, 0.05, 0.06]} m={M.woodDark} />
      {xs.map((x) => (
        <group key={x}>
          <Chair p={[x, 0, -0.78]} rot={0} />
          <Chair p={[x, 0, 0.78]} rot={Math.PI} />
          <Cy p={[x, 0.79, -0.3]} r={0.13} h={0.012} m={M.ceramic} />
          <Cy p={[x, 0.79, 0.3]} r={0.13} h={0.012} m={M.ceramic} />
        </group>
      ))}
      {seats >= 6 && (
        <>
          <Chair p={[-len / 2 - 0.3, 0, 0]} rot={Math.PI / 2} />
          <Chair p={[len / 2 + 0.3, 0, 0]} rot={-Math.PI / 2} />
        </>
      )}
      <Cy p={[0, 0.93, 0]} r={0.06} rt={0.04} h={0.3} m={M.ceramic} />
      <Sp p={[0, 1.12, 0]} r={0.1} m={M.pillowB} />
      <Sp p={[0.07, 1.18, 0.03]} r={0.07} m={M.pillowA} />
      <Cy p={[0.4, 0.79, 0]} r={0.12} rt={0.16} h={0.07} m={M.brass} />
      {/* pendant */}
      <Cy p={[-len * 0.25, (CEIL + 1.7) / 2, 0]} r={0.005} h={CEIL - 1.7} m={M.black} />
      <Cy p={[len * 0.25, (CEIL + 1.7) / 2, 0]} r={0.005} h={CEIL - 1.7} m={M.black} />
      <Glow p={[0, 1.66, 0]} s={[len * 0.7, 0.08, 0.16]} color="#ffe0ac" k={3.2} base={0.1} />
    </group>
  );
}

/* ---------------------------------------------------------------- bedroom */
function BedSet({ w, d, o }: { w: number; d: number; o: ZoneOpts }) {
  const bw = o.king ? 1.8 : 1.6;
  const z0 = -d / 2;
  return (
    <group>
      <B p={[0, 0.58, z0 + 0.05]} s={[bw + 0.24, 1.16, 0.1]} m={M.headboard} />
      <B p={[0, 0.18, z0 + 1.1]} s={[bw + 0.08, 0.28, 2.0]} m={M.woodDark} />
      <B p={[0, 0.45, z0 + 1.12]} s={[bw, 0.26, 1.94]} m={M.linen} />
      {[-1, 1].map((i) => (
        <B key={i} p={[i * (bw * 0.24), 0.64, z0 + 0.45]} s={[bw * 0.42, 0.14, 0.38]} r={[-0.18, 0, 0]} m={M.pillowC} />
      ))}
      <B p={[0, 0.62, z0 + 0.72]} s={[bw * 0.6, 0.12, 0.3]} r={[-0.3, 0, 0]} m={M.pillowA} />
      <B p={[0, 0.595, z0 + 1.62]} s={[bw + 0.02, 0.07, 0.55]} m={M.blanket} />
      <B p={[0, 0.008, z0 + 1.55]} s={[bw + 1.0, 0.012, 1.6]} m={M.rug} c={false} />
      {[-1, 1].map((i) => (
        <group key={i} position={[i * (bw / 2 + 0.38), 0, z0 + 0.25]}>
          <B p={[0, 0.27, 0]} s={[0.46, 0.54, 0.42]} m={M.wood} />
          <B p={[0, 0.34, 0.215]} s={[0.4, 0.2, 0.01]} m={M.woodDark} c={false} />
          <Lamp p={[0, 0.54, 0]} h={0.2} />
        </group>
      ))}
      <Glow p={[0, 0.08, z0 + 1.2]} s={[bw + 0.2, 0.015, 2.1]} color="#ffb36b" k={1.6} base={0.02} />
    </group>
  );
}

function WardrobeSet({ w, d }: { w: number; d: number }) {
  const n = Math.max(2, Math.round(w / 0.9));
  const pw = w / n;
  return (
    <group>
      <B p={[0, 1.22, 0]} s={[w, 2.44, d]} m={M.wardrobe} />
      {Array.from({ length: n }, (_, i) => (
        <group key={i}>
          <B p={[-w / 2 + pw * (i + 0.5), 1.2, d / 2 + 0.012]} s={[pw - 0.014, 2.3, 0.024]} m={i % 2 ? M.wardrobeB : M.wardrobe} />
          <B p={[-w / 2 + pw * (i + (i % 2 ? 0.1 : 0.9)), 1.15, d / 2 + 0.035]} s={[0.018, 0.6, 0.02]} m={M.brass} c={false} />
        </group>
      ))}
    </group>
  );
}

function DeskSet({ w, d }: { w: number; d: number }) {
  return (
    <group>
      <B p={[0, 0.74, 0]} s={[w, 0.04, d]} m={M.oak} />
      <B p={[-w / 2 + 0.03, 0.37, 0]} s={[0.04, 0.72, d - 0.06]} m={M.woodDark} />
      <B p={[w / 2 - 0.22, 0.37, 0]} s={[0.4, 0.72, d - 0.06]} m={M.woodDark} />
      <B p={[-0.1, 0.78, -0.05]} s={[0.34, 0.012, 0.23]} m={M.steelDark} />
      <B p={[-0.1, 0.86, -0.17]} s={[0.34, 0.2, 0.01]} r={[-0.15, 0, 0]} m={M.screen} />
      <Lamp p={[w / 2 - 0.2, 0.76, -0.1]} h={0.15} />
      <B p={[0.32, 0.8, -0.1]} s={[0.2, 0.06, 0.15]} m={M.art2} />
      <group position={[-0.15, 0, d / 2 + 0.3]} rotation={[0, Math.PI, 0]}>
        <Chair p={[0, 0, 0]} rot={0} />
      </group>
    </group>
  );
}

function DresserSet({ w, d }: { w: number; d: number }) {
  return (
    <group>
      <B p={[0, 0.74, 0]} s={[w, 0.04, d]} m={M.walnut} />
      <B p={[0, 0.37, 0]} s={[w - 0.04, 0.7, d - 0.04]} m={M.wood} />
      {[-1, 1].map((i) => (
        <B key={i} p={[i * (w / 4), 0.4, d / 2]} s={[w / 2 - 0.04, 0.55, 0.012]} m={M.woodDark} c={false} />
      ))}
      <Glow p={[0, 1.34, -d / 2 + 0.012]} s={[w * 0.8 + 0.06, 1.0, 0.01]} color="#fff0d6" k={1.4} base={0.05} />
      <B p={[0, 1.34, -d / 2 + 0.024]} s={[w * 0.8, 0.94, 0.012]} m={M.mirror} c={false} />
      <Cy p={[w / 2 - 0.12, 0.8, 0.02]} r={0.035} h={0.08} m={M.ceramic} />
      <group position={[0, 0, d / 2 + 0.25]}>
        <Cy p={[0, 0.2, 0]} r={0.17} h={0.4} m={M.sofaLight} />
      </group>
    </group>
  );
}

/* ---------------------------------------------------------------- kitchen */
function KSlot({ k, sw, fd }: { k: Slot['k']; sw: number; fd: number }) {
  const z0 = -fd / 2;
  if (k === 'fridge') {
    return (
      <group>
        <B p={[0, 0.92, z0 + 0.34]} s={[sw - 0.03, 1.84, 0.68]} m={M.steel} />
        <B p={[0, 1.3, z0 + 0.683]} s={[sw - 0.04, 0.012, 0.01]} m={M.steelDark} c={false} />
        <B p={[-sw / 2 + 0.1, 1.55, z0 + 0.7]} s={[0.02, 0.4, 0.03]} m={M.steelDark} c={false} />
        <B p={[-sw / 2 + 0.1, 0.95, z0 + 0.7]} s={[0.02, 0.5, 0.03]} m={M.steelDark} c={false} />
      </group>
    );
  }
  const upper = k !== 'hob';
  return (
    <group>
      <B p={[0, 0.43, 0]} s={[sw - 0.01, 0.86, fd - 0.02]} m={M.cabLow} />
      <B p={[0, 0.43, fd / 2]} s={[sw - 0.04, 0.78, 0.012]} m={M.cabLowFront} c={false} />
      <B p={[0, 0.76, fd / 2 + 0.012]} s={[Math.min(0.25, sw - 0.2), 0.014, 0.014]} m={M.brass} c={false} />
      <B p={[0, 0.88, 0.02]} s={[sw, 0.04, fd + 0.04]} m={M.granite} />
      <B p={[0, 1.2, z0 + 0.01]} s={[sw, 0.62, 0.02]} m={M.tileWall} c={false} />
      {upper && (
        <>
          <B p={[0, 1.95, z0 + 0.17]} s={[sw - 0.01, 0.72, 0.34]} m={M.cabUp} />
          <B p={[0, 1.95, z0 + 0.345]} s={[sw - 0.04, 0.66, 0.01]} m={M.cabLowFront} c={false} />
          <B p={[0, 1.65, z0 + 0.36]} s={[Math.min(0.25, sw - 0.2), 0.014, 0.014]} m={M.brass} c={false} />
        </>
      )}
      {k === 'sink' && (
        <>
          <B p={[0, 0.9, 0.0]} s={[sw - 0.2, 0.012, 0.4]} m={M.steelDark} c={false} />
          <B p={[0, 0.913, 0.0]} s={[sw - 0.28, 0.01, 0.32]} m={M.steel} c={false} />
          <Cy p={[0, 1.05, z0 + 0.1]} r={0.012} h={0.3} m={M.steel} />
          <B p={[0, 1.2, z0 + 0.17]} s={[0.02, 0.02, 0.16]} m={M.steel} />
          <Cy p={[sw / 2 - 0.12, 0.93, 0.02]} r={0.04} h={0.06} m={M.ceramic} />
        </>
      )}
      {k === 'hob' && (
        <>
          <B p={[0, 0.9, 0]} s={[Math.min(0.58, sw - 0.06), 0.012, 0.5]} m={M.black} c={false} />
          {[-1, 1].flatMap((x) => [-1, 1].map((z) => (
            <Cy key={`${x}${z}`} p={[x * 0.13, 0.915, z * 0.1]} r={0.06} h={0.018} m={M.steelDark} />
          )))}
          <Cy p={[-0.13, 0.96, 0.1]} r={0.1} h={0.07} m={M.steel} />
          <B p={[0.02, 0.975, 0.1]} s={[0.16, 0.02, 0.025]} m={M.black} c={false} />
          <B p={[0, 0.44, fd / 2 + 0.02]} s={[sw - 0.12, 0.46, 0.01]} m={M.screen} c={false} />
          <B p={[0, 1.7, z0 + 0.24]} s={[0.78, 0.14, 0.48]} m={M.steel} />
          <B p={[0, (1.77 + CEIL) / 2, z0 + 0.13]} s={[0.3, CEIL - 1.77, 0.26]} m={M.steel} />
          <Glow p={[0, 1.62, z0 + 0.26]} s={[0.5, 0.01, 0.3]} color="#fff2d2" k={2} base={0.4} />
        </>
      )}
      {k === 'micro' && (
        <>
          <B p={[0, 1.05, 0.02]} s={[0.52, 0.3, 0.4]} m={M.steelDark} />
          <B p={[-0.07, 1.05, 0.225]} s={[0.34, 0.22, 0.008]} m={M.screen} c={false} />
          <B p={[0.19, 1.05, 0.225]} s={[0.06, 0.22, 0.008]} m={M.black} c={false} />
        </>
      )}
      {k === 'prep' && (
        <>
          <B p={[-sw * 0.18, 0.915, 0.05]} s={[Math.min(0.4, sw * 0.5), 0.025, 0.28]} m={M.wood} r={[0, 0.15, 0]} />
          {[0, 1, 2, 3, 4].map((i) => <Cy key={i} p={[sw * 0.22, 0.91 + i * 0.02, 0.1]} r={0.11} h={0.018} m={M.ceramic} />)}
          {[0, 1].map((i) => <Cy key={i} p={[sw * 0.12 + i * 0.1, 0.945, -0.08]} r={0.04} h={0.09} m={i ? M.pillowB : M.art2} />)}
          <Cy p={[sw * 0.32, 0.98, -0.12]} r={0.05} h={0.16} m={M.steel} />
          {[0, 1, 2].map((i) => <Cy key={i} p={[sw * 0.32 + (i - 1) * 0.02, 1.1, -0.12]} r={0.006} h={0.22} m={M.woodDark} />)}
          <B p={[0, 1.42, z0 + 0.05]} s={[Math.min(0.9, sw - 0.1), 0.02, 0.09]} m={M.woodDark} />
          {[0, 1, 2, 3].map((i) => <Cy key={i} p={[(i - 1.5) * 0.13 * Math.min(1, sw), 1.47, z0 + 0.05]} r={0.03} h={0.08} m={i % 2 ? M.leaf2 : M.pillowA} />)}
        </>
      )}
      {k === 'cab' && (
        <>
          {[0, 1].map((i) => <Cy key={i} p={[(i - 0.5) * Math.min(0.2, sw * 0.5), 0.99, -0.05]} r={0.045} h={0.18} m={M.glass} />)}
        </>
      )}
    </group>
  );
}

function KitchenSet({ w, d, o }: { w: number; d: number; o: ZoneOpts }) {
  const slots = o.slots ?? [];
  let cur = -w / 2;
  return (
    <group>
      {slots.map((s, i) => {
        const x = cur + s.w / 2;
        cur += s.w;
        return (
          <group key={i} position={[x, 0, 0]}>
            <KSlot k={s.k} sw={s.w} fd={d} />
          </group>
        );
      })}
    </group>
  );
}

/* ---------------------------------------------------------------- bathroom */
function BathSet({ w, d }: { w: number; d: number }) {
  const z0 = -d / 2;
  const compact = w < 1.9;
  const wcX = compact ? -w * 0.25 : -w / 2 + 0.45;
  const vanX = compact ? w * 0.22 : Math.min(0.08, w / 2 - 1.25);
  const shX = compact ? 0 : w / 2 - 0.48;
  const shZ = compact ? z0 + d - 0.46 : z0;
  return (
    <group>
      {/* WC */}
      <group position={[wcX, 0, z0]}>
        <B p={[0, 0.4, 0.1]} s={[0.36, 0.8, 0.2]} m={M.ceramic} />
        <Cy p={[0, 0.2, 0.35]} r={0.15} rt={0.19} h={0.4} m={M.ceramic} />
        <B p={[0, 0.42, 0.36]} s={[0.34, 0.03, 0.45]} m={M.ceramic} />
        <Cy p={[0, 0.82, 0.1]} r={0.03} h={0.02} m={M.steel} />
      </group>
      {/* vanity */}
      <group position={[vanX, 0, z0]}>
        <B p={[0, 0.4, 0.24]} s={[compact ? 0.56 : 0.72, 0.8, 0.46]} m={M.wood} />
        <B p={[0, 0.82, 0.25]} s={[compact ? 0.6 : 0.76, 0.04, 0.48]} m={M.marble} />
        <B p={[0, 0.845, 0.27]} s={[compact ? 0.38 : 0.46, 0.03, 0.32]} m={M.ceramic} />
        <Cy p={[0, 0.94, 0.08]} r={0.012} h={0.2} m={M.steel} />
        <B p={[0, 1.04, 0.15]} s={[0.02, 0.02, 0.14]} m={M.steel} />
        <Glow p={[0, 1.5, 0.008]} s={[compact ? 0.54 : 0.7, 0.92, 0.01]} color="#fff0d6" k={1.6} base={0.06} />
        <B p={[0, 1.5, 0.02]} s={[compact ? 0.48 : 0.64, 0.86, 0.012]} m={M.mirror} c={false} />
      </group>
      {/* shower */}
      <group position={[shX, 0, shZ]}>
        <B p={[0, 0.03, compact ? 0 : 0.42]} s={[compact ? Math.min(0.85, w - 0.16) : 0.82, 0.06, 0.82]} m={M.marble} c={false} />
        <Cy p={[0, 0.062, compact ? 0 : 0.42]} r={0.045} h={0.006} m={M.steel} />
        {!compact && (
          <>
            <B p={[0, 1.0, 0.84]} s={[0.82, 1.95, 0.014]} m={M.showerGlass} c={false} />
            <B p={[-0.41, 1.0, 0.42]} s={[0.014, 1.95, 0.84]} m={M.showerGlass} c={false} />
            <B p={[0, 1.98, 0.84]} s={[0.84, 0.03, 0.03]} m={M.steel} c={false} />
          </>
        )}
        <Cy p={[0.16, 1.3, compact ? 0.35 : 0.03]} r={0.012} h={1.7} m={M.steel} />
        <Cy p={[0.16, 2.12, compact ? 0.2 : 0.25]} r={0.12} h={0.02} m={M.steel} />
      </group>
    </group>
  );
}

/* ---------------------------------------------------------------- balcony */
function BalconySet({ w, d }: { w: number; d: number }) {
  const lv = useContext(LightCtx);
  const narrow = Math.min(w, d) < 1.05;
  return (
    <group>
      <Cy p={[0, 0.5, 0]} r={narrow ? 0.2 : 0.26} h={0.03} m={M.steel} />
      <Cy p={[0, 0.25, 0]} r={0.022} h={0.5} m={M.steelDark} />
      <Cy p={[0, 0.02, 0]} r={0.14} h={0.03} m={M.steelDark} />
      {narrow ? (
        <group position={[Math.min(0.48, w * 0.28), 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <Chair p={[0, 0, 0]} rot={0} />
        </group>
      ) : (
        [-1, 1].map((i) => (
          <group key={i} position={[i * Math.min(0.62, w * 0.26), 0, 0]} rotation={[0, i * (-Math.PI / 2), 0]}>
            <Chair p={[0, 0, 0]} rot={0} />
          </group>
        ))
      )}
      {!narrow &&
        [-1, 1].map((i) => (
          <group key={i} position={[i * Math.max(0.25, w / 2 - 0.28), 0, -d / 2 + 0.28]}>
            <Cy p={[0, 0.2, 0]} r={0.16} rt={0.2} h={0.4} m={M.pot} />
            <Sp p={[0, 0.6, 0]} r={0.24} m={M.leaf} sc={[1, 1.15, 1]} />
          </group>
        ))}
      <mesh position={[0, 0.56, 0]}>
        <sphereGeometry args={[0.045, 12, 8]} />
        <meshStandardMaterial color="#ffd9a0" emissive="#ffb36b" emissiveIntensity={0.1 + lv * 2.5} />
      </mesh>
    </group>
  );
}

/* ---------------------------------------------------------------- utility */
function UtilitySet({ w, d }: { w: number; d: number }) {
  const z0 = -d / 2;
  const compact = w < 1.35 || d < 1.1;
  return (
    <group>
      {/* washing machine */}
      <group position={[compact ? -w * 0.25 : -w / 2 + 0.45, 0, z0 + Math.min(0.32, d * 0.42)]}>
        <B p={[0, 0.42, 0]} s={[Math.min(0.58, w * 0.42), 0.84, Math.min(0.56, d * 0.68)]} m={M.white} />
        <Cy
          p={[0, 0.44, Math.min(0.28, d * 0.34) + 0.01]}
          r={Math.min(0.18, w * 0.14)}
          h={0.03}
          m={M.glass}
          rot={[Math.PI / 2, 0, 0]}
        />
      </group>
      {/* utility sink */}
      <group position={[compact ? w * 0.24 : 0.15, 0, z0 + Math.min(0.26, d * 0.36)]}>
        <B p={[0, 0.4, 0]} s={[Math.min(0.52, w * 0.4), 0.8, Math.min(0.46, d * 0.56)]} m={M.cabLow} />
        <B p={[0, 0.82, 0]} s={[Math.min(0.48, w * 0.36), 0.05, Math.min(0.42, d * 0.5)]} m={M.steel} />
        <Cy p={[0, 0.98, -Math.min(0.14, d * 0.18)]} r={0.012} h={0.26} m={M.steel} />
      </group>
    </group>
  );
}

/* ---------------------------------------------------------------- puja */
function PujaSet({ w, d }: { w: number; d: number }) {
  const z0 = -d / 2;
  const mw = Math.min(1.05, w - 0.18);
  return (
    <group>
      <B p={[0, 0.42, z0 + 0.25]} s={[mw, 0.84, 0.48]} m={M.pujaWood} />
      <B p={[0, 0.86, z0 + 0.25]} s={[mw + 0.06, 0.04, 0.52]} m={M.marble} />
      <B p={[0, 1.48, z0 + 0.06]} s={[mw, 1.2, 0.04]} m={M.pujaWood} />
      <Glow p={[0, 1.45, z0 + 0.09]} s={[mw - 0.14, 0.95, 0.01]} color="#ffd58f" k={2.2} base={0.25} />
      <Cy p={[0, 1.0, z0 + 0.26]} r={0.09} rt={0.05} h={0.24} m={M.pujaGold} />
      <Cy p={[-0.26, 0.92, z0 + 0.32]} r={0.045} rt={0.06} h={0.07} m={M.brass} />
      <Cy p={[0.26, 0.92, z0 + 0.32]} r={0.045} rt={0.06} h={0.07} m={M.brass} />
      <B p={[0, 2.08, z0 + 0.22]} s={[mw + 0.08, 0.06, 0.4]} m={M.pujaWood} />
    </group>
  );
}

/* ---------------------------------------------------------------- powder room */
function PowderSet({ w, d }: { w: number; d: number }) {
  const z0 = -d / 2;
  return (
    <group>
      <group position={[-w * 0.22, 0, z0]}>
        <B p={[0, 0.4, 0.1]} s={[0.36, 0.8, 0.2]} m={M.ceramic} />
        <Cy p={[0, 0.2, 0.36]} r={0.15} rt={0.19} h={0.4} m={M.ceramic} />
        <B p={[0, 0.42, 0.37]} s={[0.34, 0.03, 0.46]} m={M.ceramic} />
      </group>
      <group position={[w * 0.22, 0, z0]}>
        <B p={[0, 0.4, 0.22]} s={[Math.min(0.55, w * 0.42), 0.8, 0.42]} m={M.wood} />
        <B p={[0, 0.82, 0.23]} s={[Math.min(0.58, w * 0.45), 0.04, 0.44]} m={M.marble} />
        <B p={[0, 0.85, 0.24]} s={[0.36, 0.03, 0.28]} m={M.ceramic} />
        <Glow p={[0, 1.45, 0.01]} s={[0.48, 0.8, 0.01]} color="#fff0d6" k={1.5} base={0.06} />
        <B p={[0, 1.45, 0.022]} s={[0.42, 0.72, 0.012]} m={M.mirror} c={false} />
      </group>
    </group>
  );
}

/* ---------------------------------------------------------------- ODU shaft */
function OduSet({ w, d }: { w: number; d: number }) {
  const uw = Math.min(0.75, w * 0.72);
  const ud = Math.min(0.45, d * 0.65);
  return (
    <group>
      <B p={[0, 0.35, 0]} s={[uw, 0.7, ud]} m={M.louvre} />
      <Cy p={[-uw * 0.12, 0.36, ud / 2 + 0.01]} r={Math.min(0.2, ud * 0.45)} h={0.02} m={M.steelDark} rot={[Math.PI / 2, 0, 0]} />
    </group>
  );
}

/* ---------------------------------------------------------------- landscape garden */
function GardenSet({ w, d }: { w: number; d: number }) {
  const count = Math.max(2, Math.floor(Math.max(w, d) / 1.9));
  const alongX = w >= d;
  return (
    <group>
      {/* crisp perimeter planter shrubs */}
      {Array.from({ length: count }, (_, i) => {
        const t = -0.38 + (0.76 * i) / Math.max(1, count - 1);
        const px = alongX ? t * w : -w * 0.22;
        const pz = alongX ? -d * 0.22 : t * d;
        return (
          <group key={i} position={[px, 0, pz]}>
            <Sp p={[0, 0.28, 0]} r={0.28} m={i % 2 ? M.leaf : M.leaf2} sc={[1.15, 0.85, 1.15]} />
          </group>
        );
      })}
      {/* subtle stepping stone pavers */}
      {Array.from({ length: Math.min(4, count) }, (_, i) => {
        const t = -0.34 + (0.68 * i) / Math.max(1, Math.min(4, count) - 1);
        const px = alongX ? t * w : w * 0.18;
        const pz = alongX ? d * 0.18 : t * d;
        return <B key={i} p={[px, 0.018, pz]} s={[0.5, 0.035, 0.38]} m={M.concrete} c={false} />;
      })}
    </group>
  );
}

/* ---------------------------------------------------------------- bedroom TV console */
function TvSet({ w, d }: { w: number; d: number }) {
  const tw = Math.min(1.15, w - 0.1);
  return (
    <group>
      <B p={[0, 0.35, -d / 2 + 0.14]} s={[tw, 0.32, 0.24]} m={M.walnut} />
      <B p={[0, 1.1, -d / 2 + 0.04]} s={[tw * 0.9, 0.6, 0.04]} m={M.tvBlack} />
      <B p={[0, 1.1, -d / 2 + 0.065]} s={[tw * 0.85, 0.54, 0.01]} m={M.screen} c={false} />
    </group>
  );
}

/* ---------------------------------------------------------------- zone wrapper */
export function ZoneView({ z }: { z: Zone }) {
  const horiz = z.side === 'n' || z.side === 's';
  const fw = horiz ? z.w : z.d;
  const fd = horiz ? z.d : z.w;
  const rot = { n: 0, w: Math.PI / 2, s: Math.PI, e: -Math.PI / 2 }[z.side];
  const o = z.opts ?? {};
  let inner: ReactElement;
  switch (z.set) {
    case 'living': inner = <LivingSet w={fw} d={fd} o={o} />; break;
    case 'dining': inner = <DiningSet o={o} />; break;
    case 'bed': inner = <BedSet w={fw} d={fd} o={o} />; break;
    case 'wardrobe': inner = <WardrobeSet w={fw} d={fd} />; break;
    case 'desk': inner = <DeskSet w={fw} d={fd} />; break;
    case 'dresser': inner = <DresserSet w={fw} d={fd} />; break;
    case 'tv': inner = <TvSet w={fw} d={fd} />; break;
    case 'kitchen': inner = <KitchenSet w={fw} d={fd} o={o} />; break;
    case 'bath': inner = <BathSet w={fw} d={fd} />; break;
    case 'powder': inner = <PowderSet w={fw} d={fd} />; break;
    case 'puja': inner = <PujaSet w={fw} d={fd} />; break;
    case 'balcony': inner = <BalconySet w={fw} d={fd} />; break;
    case 'utility': inner = <UtilitySet w={fw} d={fd} />; break;
    case 'garden': inner = <GardenSet w={fw} d={fd} />; break;
    case 'odu': inner = <OduSet w={fw} d={fd} />; break;
  }
  return (
    <group position={[z.x + z.w / 2, 0, z.z + z.d / 2]} rotation={[0, rot, 0]}>
      {inner}
    </group>
  );
}
