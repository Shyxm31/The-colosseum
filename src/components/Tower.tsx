'use client';

import { useMemo, useRef, useEffect } from 'react';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { ARRIVAL_STOPS, REFUGE_FLOORS, TOTAL_FLOORS } from '@/data/project';
import type { Light } from '@/data/units';

export const PODIUM_H = 3.2;
export const FLOOR_H = 0.86;
export const TOWER_W = 10.6;
export const TOWER_D = 5.4;
// Actual outer extent of the sculpted corner wings
export const WING_HALF_W = TOWER_W / 2 - 1.35 + 1.7; // 5.65
export const WING_HALF_D = (TOWER_D + 0.85) / 2; // 3.125

export function floorCenterY(floor: number): number {
  return PODIUM_H + (floor - 0.5) * FLOOR_H;
}

export interface TowerProps {
  light: Light;
  selectedFloor: number | null;
  hoveredFloor: number | null;
  onHoverFloor: (floor: number | null) => void;
  onSelectFloor: (floor: number) => void;
  arrivalMode?: boolean;
  activeStopId?: string;
  onPickStop?: (id: string) => void;
}

function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/** Layered, organic instanced trees surrounding the township & podium deck */
function TownshipTrees({ night }: { night: boolean }) {
  const lowerRef = useRef<THREE.InstancedMesh>(null);
  const upperRef = useRef<THREE.InstancedMesh>(null);
  const trunkRef = useRef<THREE.InstancedMesh>(null);

  const trees = useMemo(() => {
    const out: { x: number; y: number; z: number; s: number; c: THREE.Color; c2: THREE.Color }[] = [];
    const palette = night
      ? ['#142018', '#1a281d', '#1d2d20', '#233424']
      : ['#2b3f28', '#334a2d', '#3e5633', '#495f36', '#253723'];

    for (let i = 0; i < 165; i++) {
      const a = hash(i * 3.1) * Math.PI * 2;
      const dist = 16.5 + hash(i * 7.3) * 34;
      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist;
      // Keep ceremonial front arrival road & reflecting lawn unobstructed
      if (z > 6 && Math.abs(x) < 11.5 && dist < 24) continue;
      if (z > 8 && Math.abs(x) < 7.0) continue;
      const hillY = Math.max(0, (dist - 22) * 0.14 + Math.sin(a * 3) * 0.7);
      const s = 0.85 + hash(i * 11.7) * 1.25;
      const base = new THREE.Color(palette[Math.floor(hash(i * 5.9) * palette.length)]);
      const top = base.clone().offsetHSL(0.01, 0.04, 0.05);
      out.push({ x, y: hillY, z, s, c: base, c2: top });
    }

    // Curated manicured podium terrace trees (in stone planters, PDF p. 15)
    const podiumSpots = [
      [-9.6, -2.8], [-8.8, 4.1], [-5.2, 4.2], [5.2, 4.2], [8.8, 4.1], [9.6, -2.8],
    ];
    podiumSpots.forEach(([x, z], i) => {
      const base = new THREE.Color(night ? '#1c2f20' : '#3d572f');
      const top = base.clone().offsetHSL(0.01, 0.03, 0.06);
      out.push({
        x,
        y: PODIUM_H + 0.35,
        z,
        s: 0.42 + hash(i * 19.3) * 0.16,
        c: base,
        c2: top,
      });
    });

    return out;
  }, [night]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    trees.forEach((t, i) => {
      // Trunk
      dummy.position.set(t.x, t.y + t.s * 0.42, t.z);
      dummy.scale.set(t.s * 0.11, t.s * 0.85, t.s * 0.11);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      trunkRef.current?.setMatrixAt(i, dummy.matrix);

      // Lower lush crown cluster
      dummy.position.set(t.x, t.y + t.s * 0.98, t.z);
      dummy.scale.set(t.s * 0.98, t.s * 0.62, t.s * 0.98);
      dummy.rotation.set(0, hash(i * 2.3) * Math.PI, 0);
      dummy.updateMatrix();
      lowerRef.current?.setMatrixAt(i, dummy.matrix);
      lowerRef.current?.setColorAt(i, t.c);

      // Upper slightly offset canopy crown for natural silhouette
      dummy.position.set(t.x + t.s * 0.14, t.y + t.s * 1.48, t.z - t.s * 0.08);
      dummy.scale.set(t.s * 0.72, t.s * 0.52, t.s * 0.72);
      dummy.rotation.set(0, hash(i * 4.1) * Math.PI, 0);
      dummy.updateMatrix();
      upperRef.current?.setMatrixAt(i, dummy.matrix);
      upperRef.current?.setColorAt(i, t.c2);
    });
    if (trunkRef.current) trunkRef.current.instanceMatrix.needsUpdate = true;
    if (lowerRef.current) {
      lowerRef.current.instanceMatrix.needsUpdate = true;
      if (lowerRef.current.instanceColor) lowerRef.current.instanceColor.needsUpdate = true;
    }
    if (upperRef.current) {
      upperRef.current.instanceMatrix.needsUpdate = true;
      if (upperRef.current.instanceColor) upperRef.current.instanceColor.needsUpdate = true;
    }
  }, [trees]);

  return (
    <group>
      <instancedMesh ref={lowerRef} args={[undefined, undefined, trees.length]} castShadow receiveShadow>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial roughness={0.94} metalness={0} />
      </instancedMesh>
      <instancedMesh ref={upperRef} args={[undefined, undefined, trees.length]} castShadow receiveShadow>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial roughness={0.92} metalness={0} />
      </instancedMesh>
      <instancedMesh ref={trunkRef} args={[undefined, undefined, trees.length]}>
        <cylinderGeometry args={[0.65, 1, 1, 6]} />
        <meshStandardMaterial color="#3c2f23" roughness={0.95} />
      </instancedMesh>
    </group>
  );
}

/** Rolling misty North Hinjawadi hills */
function HorizonHills({ light }: { light: Light }) {
  const color =
    light === 'night' ? '#111926' : light === 'golden' ? '#3d453b' : '#586e56';
  const farColor =
    light === 'night' ? '#182133' : light === 'golden' ? '#6c6864' : '#859bab';

  const nearHills = useMemo(
    () => [
      { pos: [-44, 3.2, -38] as [number, number, number], scale: [34, 9.5, 22] as [number, number, number] },
      { pos: [42, 2.8, -42] as [number, number, number], scale: [38, 10.5, 24] as [number, number, number] },
      { pos: [0, 3.0, -56] as [number, number, number], scale: [48, 8.8, 22] as [number, number, number] },
      { pos: [-56, 2.2, 6] as [number, number, number], scale: [26, 6.5, 32] as [number, number, number] },
      { pos: [58, 2.4, 10] as [number, number, number], scale: [28, 7.0, 34] as [number, number, number] },
    ],
    [],
  );

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]} receiveShadow>
        <circleGeometry args={[145, 64]} />
        <meshStandardMaterial
          color={light === 'night' ? '#131d19' : light === 'golden' ? '#2c3727' : '#4a6042'}
          roughness={0.98}
        />
      </mesh>
      {nearHills.map((h, i) => (
        <mesh key={i} position={h.pos} scale={h.scale}>
          <sphereGeometry args={[1, 24, 16]} />
          <meshStandardMaterial color={color} roughness={0.98} />
        </mesh>
      ))}
      {[
        { pos: [-68, 7, -76] as [number, number, number], scale: [55, 16, 25] as [number, number, number] },
        { pos: [18, 8, -86] as [number, number, number], scale: [64, 18, 26] as [number, number, number] },
        { pos: [78, 6, -72] as [number, number, number], scale: [50, 14, 24] as [number, number, number] },
      ].map((h, i) => (
        <mesh key={`far-${i}`} position={h.pos} scale={h.scale}>
          <sphereGeometry args={[1, 20, 14]} />
          <meshStandardMaterial color={farColor} roughness={1} />
        </mesh>
      ))}
      {light !== 'day' && (
        <>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 1.35, -18]}>
            <ringGeometry args={[18, 68, 48]} />
            <meshBasicMaterial
              color={light === 'night' ? '#33415c' : '#e6cbb0'}
              transparent
              opacity={light === 'night' ? 0.1 : 0.14}
              depthWrite={false}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 2.8, -32]}>
            <ringGeometry args={[28, 86, 48]} />
            <meshBasicMaterial
              color={light === 'night' ? '#2c3954' : '#f2c89b'}
              transparent
              opacity={light === 'night' ? 0.08 : 0.1}
              depthWrite={false}
            />
          </mesh>
        </>
      )}
    </group>
  );
}

/** Instanced recessed warm-lit apartment windows accurately placed OUTSIDE all 4 sculpted wing facades */
function TowerWindows({
  halfW,
  halfD,
  floors,
  floorH,
  baseY,
  glowBoost,
  seed = 1,
}: {
  halfW: number;
  halfD: number;
  floors: number;
  floorH: number;
  baseY: number;
  glowBoost: number;
  seed?: number;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const mullionRef = useRef<THREE.InstancedMesh>(null);

  const windows = useMemo(() => {
    const out: { pos: [number, number, number]; rotY: number; sx: number; sy: number; lit: number }[] = [];
    const totalW = halfW * 2;
    const totalD = halfD * 2;
    const colsFront = Math.max(4, Math.floor(totalW / 1.18));
    const colsSide = Math.max(3, Math.floor(totalD / 1.18));

    for (let f = 0; f < floors; f++) {
      const y = baseY + (f + 0.52) * floorH;
      for (let c = 0; c < colsFront; c++) {
        const x = -halfW + 0.8 + (c * (totalW - 1.6)) / Math.max(1, colsFront - 1);
        out.push({ pos: [x, y, halfD + 0.03], rotY: 0, sx: 0.72, sy: floorH * 0.62, lit: hash(f * 31 + c * 7 + seed * 101) });
        out.push({ pos: [x, y, -halfD - 0.03], rotY: Math.PI, sx: 0.72, sy: floorH * 0.62, lit: hash(f * 37 + c * 11 + seed * 131) });
      }
      for (let c = 0; c < colsSide; c++) {
        const z = -halfD + 0.75 + (c * (totalD - 1.5)) / Math.max(1, colsSide - 1);
        out.push({ pos: [halfW + 0.03, y, z], rotY: Math.PI / 2, sx: 0.68, sy: floorH * 0.62, lit: hash(f * 41 + c * 13 + seed * 151) });
        out.push({ pos: [-halfW - 0.03, y, z], rotY: -Math.PI / 2, sx: 0.68, sy: floorH * 0.62, lit: hash(f * 43 + c * 17 + seed * 173) });
      }
    }
    return out;
  }, [halfW, halfD, floors, floorH, baseY, seed]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const darkGlass = new THREE.Color('#233242');
    const warmLit = new THREE.Color('#ffd38d');
    const softLit = new THREE.Color('#d2a266');

    windows.forEach((w, i) => {
      dummy.position.set(...w.pos);
      dummy.rotation.set(0, w.rotY, 0);
      dummy.scale.set(w.sx, w.sy, 1);
      dummy.updateMatrix();
      meshRef.current?.setMatrixAt(i, dummy.matrix);

      // Subtle dark outer frame behind window for crisp architectural depth
      dummy.position.set(
        w.pos[0] + (Math.abs(w.rotY) === Math.PI / 2 ? -Math.sign(w.pos[0]) * 0.01 : 0),
        w.pos[1],
        w.pos[2] + (Math.abs(w.rotY) !== Math.PI / 2 ? -Math.sign(w.pos[2]) * 0.01 : 0),
      );
      dummy.scale.set(w.sx + 0.14, w.sy + 0.1, 1);
      dummy.updateMatrix();
      mullionRef.current?.setMatrixAt(i, dummy.matrix);

      const isBright = w.lit > 0.56 - glowBoost * 0.22;
      const isSoft = w.lit > 0.34 - glowBoost * 0.14;
      meshRef.current?.setColorAt(i, isBright ? warmLit : isSoft ? softLit : darkGlass);
    });
    if (meshRef.current) {
      meshRef.current.instanceMatrix.needsUpdate = true;
      if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true;
    }
    if (mullionRef.current) mullionRef.current.instanceMatrix.needsUpdate = true;
  }, [windows, glowBoost]);

  return (
    <group>
      <instancedMesh ref={mullionRef} args={[undefined, undefined, windows.length]}>
        <planeGeometry args={[1, 1]} />
        <meshStandardMaterial color="#1f242b" roughness={0.7} />
      </instancedMesh>
      <instancedMesh ref={meshRef} args={[undefined, undefined, windows.length]}>
        <planeGeometry args={[1, 1]} />
        <meshStandardMaterial
          roughness={0.2}
          metalness={0.5}
          emissive="#ffbd68"
          emissiveIntensity={0.28 + glowBoost * 0.58}
        />
      </instancedMesh>
    </group>
  );
}

/** Iconic twin circular colonnaded rotunda crown (PDF pages 14 & 16) */
function RotundaCrown({
  x,
  y,
  z,
  stoneColor,
  stoneTrim,
  glow,
  scale = 1,
}: {
  x: number;
  y: number;
  z: number;
  stoneColor: string;
  stoneTrim: string;
  glow: number;
  scale?: number;
}) {
  return (
    <group position={[x, y, z]} scale={scale}>
      <mesh position={[0, 0.28, 0]} castShadow>
        <cylinderGeometry args={[2.05, 2.15, 0.56, 28]} />
        <meshStandardMaterial color={stoneTrim} roughness={0.68} />
      </mesh>
      <mesh position={[0, 1.32, 0]}>
        <cylinderGeometry args={[1.46, 1.46, 1.62, 24]} />
        <meshStandardMaterial
          color="#2c3a48"
          emissive="#ffca7a"
          emissiveIntensity={0.35 + glow * 1.45}
          roughness={0.22}
        />
      </mesh>
      {Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2;
        return (
          <mesh
            key={i}
            position={[Math.cos(a) * 1.82, 1.48, Math.sin(a) * 1.82]}
            castShadow
          >
            <cylinderGeometry args={[0.075, 0.09, 1.95, 10]} />
            <meshStandardMaterial color={stoneColor} roughness={0.62} />
          </mesh>
        );
      })}
      <mesh position={[0, 2.5, 0]} castShadow>
        <cylinderGeometry args={[2.12, 2.02, 0.26, 28]} />
        <meshStandardMaterial
          color={stoneTrim}
          emissive="#ffc978"
          emissiveIntensity={0.14 + glow * 0.6}
          roughness={0.62}
        />
      </mesh>
      <mesh position={[0, 2.68, 0]}>
        <cylinderGeometry args={[1.92, 1.92, 0.14, 28, 1, true]} />
        <meshStandardMaterial color={stoneColor} side={THREE.DoubleSide} roughness={0.65} />
      </mesh>
    </group>
  );
}

/** Crisp glowing white floor highlight band matching reference video frame_02 */
function FloorOutlineBand({ y, width, depth, height, strong }: { y: number; width: number; depth: number; height: number; strong: boolean }) {
  const w = width + 0.55;
  const d = depth + 0.72;
  const h = height * 1.08;
  const t = strong ? 0.11 : 0.07;

  return (
    <group position={[0, y, 0]}>
      <mesh>
        <boxGeometry args={[w - 0.04, h - 0.04, d - 0.04]} />
        <meshBasicMaterial
          color="#ffe3b0"
          transparent
          opacity={strong ? 0.22 : 0.12}
          depthWrite={false}
        />
      </mesh>
      {[h / 2, -h / 2].map((oy, idx) => (
        <group key={idx} position={[0, oy, 0]}>
          <mesh position={[0, 0, d / 2]}>
            <boxGeometry args={[w, t, t]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={strong ? 0.96 : 0.78} />
          </mesh>
          <mesh position={[0, 0, -d / 2]}>
            <boxGeometry args={[w, t, t]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={strong ? 0.96 : 0.78} />
          </mesh>
          <mesh position={[w / 2, 0, 0]}>
            <boxGeometry args={[t, t, d]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={strong ? 0.96 : 0.78} />
          </mesh>
          <mesh position={[-w / 2, 0, 0]}>
            <boxGeometry args={[t, t, d]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={strong ? 0.96 : 0.78} />
          </mesh>
        </group>
      ))}
      {[
        [w / 2, d / 2],
        [-w / 2, d / 2],
        [w / 2, -d / 2],
        [-w / 2, -d / 2],
      ].map(([cx, cz], idx) => (
        <mesh key={idx} position={[cx, 0, cz]}>
          <boxGeometry args={[t, h, t]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={strong ? 0.96 : 0.78} />
        </mesh>
      ))}
    </group>
  );
}

/** Companion Tower (Tower C & D flanking Tower E in the township background) */
function CompanionTower({
  position,
  floors,
  width,
  depth,
  light,
  seed,
}: {
  position: [number, number, number];
  floors: number;
  width: number;
  depth: number;
  light: Light;
  seed: number;
}) {
  const h = floors * 0.78;
  const stone = light === 'night' ? '#6c655c' : '#cfc0a9';
  const trim = light === 'night' ? '#5a534b' : '#b7a68e';
  const glow = light === 'night' ? 0.85 : light === 'golden' ? 0.42 : 0.08;

  return (
    <group position={position}>
      <mesh position={[0, h / 2 + PODIUM_H * 0.8, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, h, depth]} />
        <meshStandardMaterial color={stone} roughness={0.82} />
      </mesh>
      <mesh position={[0, h + PODIUM_H * 0.8 + 0.18, 0]}>
        <boxGeometry args={[width + 0.45, 0.36, depth + 0.45]} />
        <meshStandardMaterial color={trim} roughness={0.75} />
      </mesh>
      <TowerWindows
        halfW={width / 2}
        halfD={depth / 2}
        floors={floors}
        floorH={0.78}
        baseY={PODIUM_H * 0.8}
        glowBoost={glow}
        seed={seed}
      />
      <RotundaCrown
        x={0}
        y={h + PODIUM_H * 0.8 + 0.36}
        z={0}
        stoneColor={stone}
        stoneTrim={trim}
        glow={glow}
        scale={0.72}
      />
    </group>
  );
}

export default function Tower({
  light,
  selectedFloor,
  hoveredFloor,
  onHoverFloor,
  onSelectFloor,
  arrivalMode = false,
  activeStopId = 'entrance',
  onPickStop,
}: TowerProps) {
  const isNight = light === 'night';
  const isGolden = light === 'golden';
  const stone = isNight ? '#877b6d' : isGolden ? '#dfcfb8' : '#e5dac8';
  const stoneTrim = isNight ? '#695f53' : isGolden ? '#c6b193' : '#cbbca6';
  const stoneDeep = isNight ? '#4f4840' : '#a9977f';
  const glow = isNight ? 1.0 : isGolden ? 0.55 : 0.12;
  const totalResH = TOTAL_FLOORS * FLOOR_H;

  const activeHighlight = hoveredFloor ?? selectedFloor;

  return (
    <group>
      <HorizonHills light={light} />
      <TownshipTrees night={isNight} />

      {/* Ceremonial arrival boulevard road & drop-off court */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 16]} receiveShadow>
        <planeGeometry args={[10.5, 22]} />
        <meshStandardMaterial color={isNight ? '#1b2029' : '#33363b'} roughness={0.92} />
      </mesh>
      <mesh position={[0, 0.05, 8.6]} receiveShadow>
        <cylinderGeometry args={[6.2, 6.4, 0.1, 32]} />
        <meshStandardMaterial color={isNight ? '#46423d' : '#c9c0b2'} roughness={0.8} />
      </mesh>

      {/* Podium-front reflecting pool & resort water court */}
      <group position={[-10.2, 0.08, 7.6]}>
        <mesh receiveShadow>
          <boxGeometry args={[7.2, 0.16, 4.4]} />
          <meshStandardMaterial color={stoneTrim} roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.09, 0]}>
          <boxGeometry args={[6.6, 0.05, 3.8]} />
          <meshStandardMaterial
            color={isNight ? '#183747' : '#3e7b8f'}
            emissive={isNight ? '#214d63' : '#5aa6b8'}
            emissiveIntensity={isNight ? 0.35 : 0.15}
            roughness={0.08}
            metalness={0.65}
          />
        </mesh>
      </group>

      {/* Double-height classical retail boulevard podium (PDF p. 15) */}
      <group position={[0, PODIUM_H / 2, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[24, PODIUM_H, 11.4]} />
          <meshStandardMaterial color={stone} roughness={0.76} />
        </mesh>
        {/* Warm illuminated retail storefront glazing — Front AND Sides */}
        <mesh position={[0, -0.25, 5.74]}>
          <boxGeometry args={[22.4, 2.15, 0.08]} />
          <meshStandardMaterial
            color="#26313d"
            emissive="#ffca7d"
            emissiveIntensity={isNight ? 1.55 : isGolden ? 0.88 : 0.25}
            roughness={0.18}
            metalness={0.5}
          />
        </mesh>
        {/* Retail mullion dividers across front facade for rich storefront rhythm */}
        {[-9.8, -7.0, -4.2, -1.4, 1.4, 4.2, 7.0, 9.8].map((mx) => (
          <mesh key={`mul-${mx}`} position={[mx, -0.25, 5.79]}>
            <boxGeometry args={[0.12, 2.18, 0.1]} />
            <meshStandardMaterial color="#1f2228" roughness={0.6} />
          </mesh>
        ))}
        {/* Side illuminated bays */}
        {[-12.04, 12.04].map((sx, idx) => (
          <mesh key={`side-glz-${idx}`} position={[sx, -0.25, 0]} rotation={[0, Math.PI / 2, 0]}>
            <boxGeometry args={[9.2, 2.05, 0.06]} />
            <meshStandardMaterial
              color="#26313d"
              emissive="#ffca7d"
              emissiveIntensity={isNight ? 1.15 : isGolden ? 0.62 : 0.18}
              roughness={0.2}
              metalness={0.45}
            />
          </mesh>
        ))}
        {/* Dark architectural signage frieze */}
        <mesh position={[0, 0.92, 5.78]}>
          <boxGeometry args={[23.4, 0.24, 0.16]} />
          <meshStandardMaterial color="#202226" roughness={0.5} />
        </mesh>
        {/* Classical stone colonnade pilasters */}
        {[-11.2, -8.4, -5.6, -2.8, 0, 2.8, 5.6, 8.4, 11.2].map((px) => (
          <mesh key={px} position={[px, -0.1, 5.84]} castShadow>
            <boxGeometry args={[0.48, PODIUM_H - 0.1, 0.42]} />
            <meshStandardMaterial color={stoneTrim} roughness={0.72} />
          </mesh>
        ))}
        {/* Stone planters under podium terrace trees */}
        {[
          [-9.6, -2.8], [-8.8, 4.1], [-5.2, 4.2], [5.2, 4.2], [8.8, 4.1], [9.6, -2.8],
        ].map(([px, pz], i) => (
          <mesh key={`pl-${i}`} position={[px, PODIUM_H / 2 + 0.36, pz]} castShadow>
            <cylinderGeometry args={[0.55, 0.5, 0.36, 12]} />
            <meshStandardMaterial color={stoneDeep} roughness={0.8} />
          </mesh>
        ))}
        {/* Grand arrival canopy / entrance portico */}
        <mesh position={[0, -0.35, 7.15]} castShadow>
          <boxGeometry args={[6.4, 0.28, 2.8]} />
          <meshStandardMaterial
            color={stoneTrim}
            emissive="#ffd28a"
            emissiveIntensity={isNight ? 0.5 : 0.15}
            roughness={0.62}
          />
        </mesh>
        {[-2.6, 2.6].map((cx) => (
          <mesh key={cx} position={[cx, -0.95, 8.2]} castShadow>
            <cylinderGeometry args={[0.2, 0.24, 1.35, 14]} />
            <meshStandardMaterial color={stone} roughness={0.65} />
          </mesh>
        ))}
        {/* Podium rooftop balustrade slab & perimeter parapet */}
        <mesh position={[0, PODIUM_H / 2 + 0.12, 0]} castShadow receiveShadow>
          <boxGeometry args={[24.6, 0.26, 12.0]} />
          <meshStandardMaterial color={stoneTrim} roughness={0.72} />
        </mesh>
        <mesh position={[0, PODIUM_H / 2 + 0.46, 5.85]}>
          <boxGeometry args={[24.4, 0.42, 0.22]} />
          <meshStandardMaterial color={stone} roughness={0.7} />
        </mesh>
        {/* Podium lap pool on East terrace */}
        <mesh position={[9.2, PODIUM_H / 2 + 0.28, 2.4]}>
          <boxGeometry args={[4.4, 0.08, 3.2]} />
          <meshStandardMaterial
            color="#3f9cb0"
            emissive="#4ec5d9"
            emissiveIntensity={isNight ? 0.55 : 0.22}
            roughness={0.08}
            metalness={0.5}
          />
        </mesh>
      </group>

      {/* Main 27-Floor Tower E Shaft */}
      <group position={[0, 0, 0]}>
        {/* Solid sculpted main shaft matching exact wing outer bounds so NO windows get hidden */}
        <mesh position={[0, PODIUM_H + totalResH / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[WING_HALF_W * 2, totalResH, WING_HALF_D * 2]} />
          <meshStandardMaterial color={stone} roughness={0.78} />
        </mesh>

        {/* Classical vertical pilasters framing bays on Front & Sides */}
        {[-5.55, -3.55, -1.65, 1.65, 3.55, 5.55].map((px, i) => (
          <mesh
            key={`fp-${i}`}
            position={[px, PODIUM_H + totalResH / 2, WING_HALF_D + 0.16]}
            castShadow
          >
            <boxGeometry args={[0.32, totalResH + 0.35, 0.32]} />
            <meshStandardMaterial color={stoneTrim} roughness={0.7} />
          </mesh>
        ))}
        {[-2.2, 0, 2.2].flatMap((pz, i) =>
          [-WING_HALF_W - 0.14, WING_HALF_W + 0.14].map((sx, j) => (
            <mesh
              key={`sp-${i}-${j}`}
              position={[sx, PODIUM_H + totalResH / 2, pz]}
              castShadow
            >
              <boxGeometry args={[0.28, totalResH + 0.35, 0.3]} />
              <meshStandardMaterial color={stoneTrim} roughness={0.72} />
            </mesh>
          )),
        )}

        {/* Instanced warm-lit recessed windows cleanly visible on ALL 4 faces */}
        <TowerWindows
          halfW={WING_HALF_W}
          halfD={WING_HALF_D}
          floors={TOTAL_FLOORS}
          floorH={FLOOR_H}
          baseY={PODIUM_H}
          glowBoost={glow}
          seed={7}
        />

        {/* Horizontal classical slab cornices on refuge, crown & every 3rd floor */}
        {Array.from({ length: TOTAL_FLOORS }, (_, idx) => {
          const fl = idx + 1;
          const isRefuge = REFUGE_FLOORS.has(fl);
          const isCrownBand = fl === 24 || fl === 27;
          const yTop = PODIUM_H + fl * FLOOR_H;
          if (!isRefuge && !isCrownBand && fl % 3 !== 0) return null;
          return (
            <mesh key={fl} position={[0, yTop, 0]} castShadow>
              <boxGeometry
                args={[
                  WING_HALF_W * 2 + (isCrownBand ? 0.65 : isRefuge ? 0.5 : 0.28),
                  isCrownBand ? 0.22 : isRefuge ? 0.18 : 0.09,
                  WING_HALF_D * 2 + (isCrownBand ? 0.68 : isRefuge ? 0.54 : 0.32),
                ]}
              />
              <meshStandardMaterial
                color={isCrownBand ? stone : stoneDeep}
                emissive={isCrownBand ? '#ffd38a' : '#000000'}
                emissiveIntensity={isCrownBand ? glow * 0.38 : 0}
                roughness={0.68}
              />
            </mesh>
          );
        })}

        {/* Classical arched crown parapet */}
        <mesh position={[0, PODIUM_H + totalResH + 0.38, 0]} castShadow>
          <boxGeometry args={[WING_HALF_W * 2 + 0.78, 0.58, WING_HALF_D * 2 + 0.82]} />
          <meshStandardMaterial
            color={stoneTrim}
            emissive="#ffca7a"
            emissiveIntensity={glow * 0.28}
            roughness={0.65}
          />
        </mesh>

        {/* Twin Iconic Colosseum Circular Colonnaded Rotunda Crowns (PDF p. 14 & 16) */}
        <RotundaCrown
          x={-3.55}
          y={PODIUM_H + totalResH + 0.62}
          z={0.05}
          stoneColor={stone}
          stoneTrim={stoneTrim}
          glow={glow}
        />
        <RotundaCrown
          x={3.55}
          y={PODIUM_H + totalResH + 0.62}
          z={0.05}
          stoneColor={stone}
          stoneTrim={stoneTrim}
          glow={glow}
        />

        {/* Interactive per-floor hitboxes */}
        {!arrivalMode &&
          Array.from({ length: TOTAL_FLOORS }, (_, idx) => {
            const fl = idx + 1;
            const cy = floorCenterY(fl);
            return (
              <mesh
                key={`hit-${fl}`}
                position={[0, cy, 0]}
                onPointerOver={(e) => {
                  e.stopPropagation();
                  onHoverFloor(fl);
                  document.body.style.cursor = 'pointer';
                }}
                onPointerOut={(e) => {
                  e.stopPropagation();
                  onHoverFloor(null);
                  document.body.style.cursor = 'default';
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  document.body.style.cursor = 'default';
                  onSelectFloor(fl);
                }}
              >
                <boxGeometry args={[WING_HALF_W * 2 + 0.6, FLOOR_H, WING_HALF_D * 2 + 0.6]} />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
              </mesh>
            );
          })}

        {!arrivalMode && activeHighlight !== null && (
          <FloorOutlineBand
            y={floorCenterY(activeHighlight)}
            width={WING_HALF_W * 2 + 0.2}
            depth={WING_HALF_D * 2 + 0.2}
            height={FLOOR_H}
            strong={hoveredFloor !== null}
          />
        )}
      </group>

      {/* Companion Towers C & D softly framing Tower E (PDF p. 14) */}
      <CompanionTower position={[-19, 0, -16]} floors={24} width={7.2} depth={4.8} light={light} seed={31} />
      <CompanionTower position={[20, 0, -19]} floors={22} width={7.0} depth={4.6} light={light} seed={53} />

      {/* Arrival mode numbered floating pins (stable uniform screen size — no giant scaling or removeChild bug!) */}
      <group visible={arrivalMode}>
        {arrivalMode &&
          ARRIVAL_STOPS.map((stop) => {
            const isActive = activeStopId === stop.id;
            return (
              <Html key={`pin-${stop.id}`} position={stop.marker} center zIndexRange={[20, 0]}>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onPickStop?.(stop.id);
                  }}
                  aria-label={`${stop.number} ${stop.title}`}
                  className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border text-xs font-semibold transition-all duration-200 ${
                    isActive
                      ? 'scale-110 border-white bg-white text-[#11151d] shadow-[0_0_24px_rgba(255,255,255,0.65)] animate-pin-pulse'
                      : 'border-white/55 bg-[#141820]/82 text-white backdrop-blur-md hover:scale-105 hover:bg-white hover:text-[#11151d]'
                  }`}
                >
                  {stop.number}
                </button>
              </Html>
            );
          })}
      </group>

      {/* Warm arrival avenue bollards */}
      {[9.5, 13, 16.5, 20].flatMap((z) =>
        [-4.8, 4.8].map((x) => (
          <group key={`${x}-${z}`} position={[x, 0, z]}>
            <mesh position={[0, 0.35, 0]}>
              <cylinderGeometry args={[0.08, 0.1, 0.7, 8]} />
              <meshStandardMaterial color="#2a2d33" roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.74, 0]}>
              <sphereGeometry args={[0.1, 10, 10]} />
              <meshStandardMaterial
                color="#ffe9c2"
                emissive="#ffbe66"
                emissiveIntensity={isNight ? 2.4 : isGolden ? 1.1 : 0.1}
              />
            </mesh>
          </group>
        )),
      )}
    </group>
  );
}
