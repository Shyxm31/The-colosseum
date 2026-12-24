'use client';

import { memo, useMemo, useRef, useEffect } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { TOTAL_FLOORS } from '@/data/project';
import type { Light } from '@/data/units';

export const PODIUM_H = 3.2;
export const FLOOR_H = 0.86;
export const TOWER_W = 10.6;
export const TOWER_D = 5.4;
// Actual outer extent matching tower.glb scaled by GLB_SCALE
export const WING_HALF_W = 5.65;
export const WING_HALF_D = 3.125;

// Exact alignment constants computed from /public/models/tower.glb bounding box:
//   X: [-7.88, 29.28] (center = 10.70, width = 37.16)
//   Z: [-8.77, 8.36]  (center = -0.205, depth = 17.13)
//   Y: inst floor height = 3.10m, base Y = 4.00m (26 inst floors + Floor 27 penthouse + Crown)
const GLB_SCALE = FLOOR_H / 3.1; // 0.277419...
const GLB_OFFSET_X = -10.7 * GLB_SCALE;
const GLB_OFFSET_Y = PODIUM_H - 4.0 * GLB_SCALE;
const GLB_OFFSET_Z = 0.205 * GLB_SCALE;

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
  /** When set, slices Tower E cleanly below this floor so the real multi-flat cutaway sits right on top of the building */
  sliceFloor?: number | null;
}

const GLB_GLOW_MAP: Record<string, { color: string; day: number; golden: number; night: number }> = {
  winA: { color: '#ffc477', day: 0.0, golden: 0.06, night: 1.6 },
  winB: { color: '#ffe0b0', day: 0.0, golden: 0.04, night: 0.9 },
  uplight: { color: '#ffbf6e', day: 0.08, golden: 0.22, night: 2.0 },
  shop: { color: '#ffc070', day: 0.12, golden: 0.35, night: 1.6 },
  cove: { color: '#ffd29a', day: 0.15, golden: 0.38, night: 1.8 },
  head: { color: '#fff0c8', day: 0.1, golden: 0.24, night: 2.0 },
};

function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/** Shared ambientCG web textures loaded once cleanly from /public/textures/ */
let _extTex: {
  travertine: THREE.Texture | null;
  concrete: THREE.Texture | null;
  grass: THREE.Texture | null;
  pavers: THREE.Texture | null;
} | null = null;

function useExteriorTextures() {
  return useMemo(() => {
    if (typeof window === 'undefined') {
      return { travertine: null, concrete: null, grass: null, pavers: null };
    }
    if (!_extTex) {
      const loader = new THREE.TextureLoader();
      const load = (url: string, rx: number, ry: number) => {
        const t = loader.load(url);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(rx, ry);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        return t;
      };
      _extTex = {
        travertine: load('/textures/travertine.jpg', 2, 6),
        concrete: load('/textures/concrete.jpg', 2, 2),
        grass: load('/textures/grass.jpg', 18, 18),
        pavers: load('/textures/pavers.jpg', 6, 6),
      };
    }
    return _extTex;
  }, []);
}

/** Apply concept HTML exact PBR & emissive material styling to a cloned tower.glb scene */
function styleTowerMaterials(root: THREE.Object3D, light: Light, clipPlane: THREE.Plane | null) {
  const isNight = light === 'night';
  const seen = new Set<THREE.Material>();

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mat = obj.material as THREE.MeshStandardMaterial;
    if (!mat) return;
    if (!seen.has(mat)) {
      seen.add(mat);
      const baseName = (mat.name || '').split('.')[0];
      if (baseName === 'glass') {
        mat.color.set('#9fc4cc');
        mat.transparent = true;
        mat.opacity = 0.28;
        mat.depthWrite = false;
        mat.roughness = 0.05;
      } else if (baseName.startsWith('win')) {
        mat.metalness = isNight ? 0.18 : 0.22;
        mat.roughness = 0.22;
        mat.color.set(
          baseName === 'winC' ? '#253442' : isNight ? '#ffdca8' : '#3a4b5c',
        );
      }
      const glow = GLB_GLOW_MAP[baseName];
      if (glow) {
        mat.emissive.set(glow.color);
        mat.emissiveIntensity = glow[light];
      }
      if (clipPlane) {
        mat.clippingPlanes = [clipPlane];
        mat.needsUpdate = true;
      } else if (mat.clippingPlanes && mat.clippingPlanes.length > 0) {
        mat.clippingPlanes = null;
        mat.needsUpdate = true;
      }
    }
  });
}

function parseFloorIndexFromInst(name: string): number | null {
  if (name === 'inst') return 1;
  if (name.startsWith('inst.')) {
    const num = parseInt(name.slice(5), 10);
    if (!Number.isNaN(num)) return num + 2; // inst.001 => floor 2, ..., inst.025 => floor 26
  }
  return null;
}

/** Exact Colosseum Tower E GLB imported directly from concept HTML with real per-floor slicing */
function ConceptTowerModel({
  light,
  sliceFloor,
  scaleMult = 1,
}: {
  light: Light;
  sliceFloor: number | null;
  scaleMult?: number;
}) {
  const { scene } = useGLTF('/models/tower.glb');

  // Clone scene AND materials independently per instance so Tower E & companion towers slice independently
  const cloned = useMemo(() => {
    const copy = scene.clone(true);
    const matMap = new Map<THREE.Material, THREE.Material>();
    copy.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.Material) {
        let m = matMap.get(obj.material);
        if (!m) {
          m = obj.material.clone();
          matMap.set(obj.material, m);
        }
        obj.material = m;
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return copy;
  }, [scene]);

  const clipPlane = useMemo(() => {
    if (sliceFloor === null) return null;
    const sliceWorldY = PODIUM_H + (sliceFloor - 1) * FLOOR_H + 0.02;
    return new THREE.Plane(new THREE.Vector3(0, -1, 0), sliceWorldY);
  }, [sliceFloor]);

  // Apply lighting mode + clipping plane + real per-floor visibility slicing
  useEffect(() => {
    styleTowerMaterials(cloned, light, clipPlane);

    const isSliced = sliceFloor !== null;
    const crown = cloned.getObjectByName('Crown');
    if (crown) crown.visible = !isSliced;

    const towerNode = cloned.getObjectByName('Tower');
    if (towerNode) {
      towerNode.children.forEach((child) => {
        const flNum = parseFloorIndexFromInst(child.name);
        if (flNum !== null) {
          child.visible = !isSliced || flNum < sliceFloor;
        } else if (
          child.name !== 'o.1086' &&
          child.name !== 'o.1087' &&
          child.name !== 'o.1088' &&
          child.name !== 'o.1089'
        ) {
          // Floor 27 penthouse reveal children — hide when sliced below floor 28
          child.visible = !isSliced;
        } else {
          // Vertical corner LED uplight strips — clipped smoothly by clipPlane when sliced
          child.visible = !isSliced || sliceFloor > 1;
        }
      });
    }
  }, [cloned, light, sliceFloor, clipPlane]);

  return (
    <group
      position={[GLB_OFFSET_X * scaleMult, GLB_OFFSET_Y * scaleMult, GLB_OFFSET_Z * scaleMult]}
      scale={[GLB_SCALE * scaleMult, GLB_SCALE * scaleMult, GLB_SCALE * scaleMult]}
    >
      <primitive object={cloned} />
    </group>
  );
}

/** Layered multi-faceted olive trees matching the concept HTML landscape */
function TownshipTrees({ night }: { night: boolean }) {
  const lowerRef = useRef<THREE.InstancedMesh>(null);
  const upperRef = useRef<THREE.InstancedMesh>(null);
  const trunkRef = useRef<THREE.InstancedMesh>(null);

  const trees = useMemo(() => {
    const out: { x: number; y: number; z: number; s: number; c: THREE.Color; c2: THREE.Color }[] = [];
    const palette = night
      ? ['#101a11', '#142014', '#182518', '#1b2b1a']
      : ['#313f1c', '#3c4c21', '#485a27', '#55672c', '#2b3818'];

    for (let i = 0; i < 190; i++) {
      const a = hash(i * 3.1) * Math.PI * 2;
      const dist = 16.0 + hash(i * 7.3) * 38;
      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist;
      if (z > 6 && Math.abs(x) < 12.2 && dist < 26) continue;
      if (z > 8 && Math.abs(x) < 8.5) continue;
      const hillY = Math.max(0, (dist - 24) * 0.12 + Math.sin(a * 3) * 0.55);
      const s = 0.85 + hash(i * 11.7) * 1.4;
      const base = new THREE.Color(palette[Math.floor(hash(i * 5.9) * palette.length)]);
      out.push({
        x,
        y: hillY,
        z,
        s,
        c: base,
        c2: base.clone().offsetHSL(0.01, 0.05, 0.06),
      });
    }

    const portalClusters: [number, number, number][] = [
      [-12.5, 11.5, 1.5], [-14.2, 13.8, 1.75], [-10.8, 14.5, 1.35], [-16.2, 12.0, 1.65],
      [12.4, 11.8, 1.45], [14.8, 13.4, 1.8], [11.2, 14.8, 1.3], [16.5, 11.5, 1.55],
    ];
    portalClusters.forEach(([x, z, s], i) => {
      const base = new THREE.Color(palette[(i + 1) % palette.length]);
      out.push({
        x,
        y: 0,
        z,
        s,
        c: base,
        c2: base.clone().offsetHSL(0.01, 0.04, 0.06),
      });
    });

    return out;
  }, [night]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    trees.forEach((t, i) => {
      dummy.position.set(t.x, t.y + t.s * 0.45, t.z);
      dummy.scale.set(t.s * 0.1, t.s * 0.9, t.s * 0.1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      trunkRef.current?.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, t.y + t.s * 1.1, t.z);
      dummy.scale.set(t.s * 0.95, t.s * 0.72, t.s * 0.95);
      dummy.rotation.set(hash(i * 1.9) * 0.3, hash(i * 2.3) * Math.PI, 0);
      dummy.updateMatrix();
      lowerRef.current?.setMatrixAt(i, dummy.matrix);
      lowerRef.current?.setColorAt(i, t.c);

      dummy.position.set(t.x + t.s * 0.16, t.y + t.s * 1.56, t.z - t.s * 0.08);
      dummy.scale.set(t.s * 0.68, t.s * 0.54, t.s * 0.68);
      dummy.rotation.set(0, hash(i * 4.1) * Math.PI, hash(i * 3.7) * 0.25);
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
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial flatShading roughness={0.92} metalness={0} />
      </instancedMesh>
      <instancedMesh ref={upperRef} args={[undefined, undefined, trees.length]} castShadow receiveShadow>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial flatShading roughness={0.9} metalness={0} />
      </instancedMesh>
      <instancedMesh ref={trunkRef} args={[undefined, undefined, trees.length]}>
        <cylinderGeometry args={[0.6, 1, 1, 6]} />
        <meshStandardMaterial color="#3c2d20" roughness={0.95} />
      </instancedMesh>
    </group>
  );
}

/** Rolling dark-olive North Hinjawadi hills matching the concept renders */
function HorizonHills({ light }: { light: Light }) {
  const tex = useExteriorTextures();
  const nearCol = light === 'night' ? '#09101a' : light === 'golden' ? '#363b2a' : '#53684a';
  const farCol = light === 'night' ? '#0a1322' : light === 'golden' ? '#434638' : '#6c8276';
  const groundCol = light === 'night' ? '#0f1612' : light === 'golden' ? '#3e4a2b' : '#667e54';

  const nearHills = useMemo(
    () => [
      { pos: [-48, 3.6, -42] as [number, number, number], scale: [38, 12.5, 24] as [number, number, number] },
      { pos: [48, 3.4, -46] as [number, number, number], scale: [44, 13.0, 26] as [number, number, number] },
      { pos: [-2, 3.2, -62] as [number, number, number], scale: [56, 11.2, 24] as [number, number, number] },
      { pos: [-60, 2.5, 6] as [number, number, number], scale: [28, 7.8, 36] as [number, number, number] },
      { pos: [62, 2.6, 10] as [number, number, number], scale: [30, 8.2, 36] as [number, number, number] },
    ],
    [],
  );

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]} receiveShadow>
        <circleGeometry args={[155, 64]} />
        <meshStandardMaterial map={tex.grass ?? undefined} color={groundCol} roughness={0.96} />
      </mesh>
      {nearHills.map((h, i) => (
        <mesh key={i} position={h.pos} scale={h.scale}>
          <sphereGeometry args={[1, 24, 16]} />
          <meshStandardMaterial color={nearCol} roughness={0.98} />
        </mesh>
      ))}
      {[
        { pos: [-72, 6, -80] as [number, number, number], scale: [60, 17, 26] as [number, number, number] },
        { pos: [16, 7.5, -90] as [number, number, number], scale: [68, 19, 28] as [number, number, number] },
        { pos: [82, 6, -76] as [number, number, number], scale: [54, 15, 26] as [number, number, number] },
      ].map((h, i) => (
        <mesh key={`far-${i}`} position={h.pos} scale={h.scale}>
          <sphereGeometry args={[1, 20, 14]} />
          <meshStandardMaterial color={farCol} roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

/** Monumental Timber & Travertine Entrance Portal Canopy matching arrival-day.jpg / arrival-night.jpg */
function EntrancePortal({
  cream,
  isNight,
  isGolden,
  uplightInt,
}: {
  cream: string;
  isNight: boolean;
  isGolden: boolean;
  uplightInt: number;
}) {
  const pierXs = [-7.8, -3.4, 3.4, 7.8];
  const pierH = 3.4;
  const beamW = 18.8;
  const walnut = isNight ? '#24180f' : '#4a2e1a';

  return (
    <group position={[0, 0, 12.2]}>
      {pierXs.map((px, i) => (
        <group key={i} position={[px, pierH / 2, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.92, pierH, 0.92]} />
            <meshStandardMaterial color={cream} roughness={0.68} />
          </mesh>
          {[0.47, -0.47].map((fz, s) => (
            <mesh key={s} position={[0, 0, fz]}>
              <boxGeometry args={[0.16, pierH - 0.55, 0.04]} />
              <meshStandardMaterial
                color="#fff0cf"
                emissive="#ffca7d"
                emissiveIntensity={isNight ? 2.4 : isGolden ? 0.35 : 0.05}
              />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position={[0, pierH + 0.28, 0]} castShadow>
        <boxGeometry args={[beamW, 0.56, 1.55]} />
        <meshStandardMaterial color={walnut} roughness={0.62} />
      </mesh>
      {Array.from({ length: 19 }, (_, i) => {
        const rx = -beamW / 2 + 0.45 + (i * (beamW - 0.9)) / 18;
        return (
          <mesh key={i} position={[rx, pierH + 0.62, 0]} castShadow>
            <boxGeometry args={[0.18, 0.22, 2.2]} />
            <meshStandardMaterial color={walnut} roughness={0.68} />
          </mesh>
        );
      })}
      <mesh position={[0, pierH - 0.02, 0.48]}>
        <boxGeometry args={[beamW - 0.8, 0.06, 0.14]} />
        <meshStandardMaterial
          color="#fff1d4"
          emissive="#ffcf85"
          emissiveIntensity={uplightInt * 1.15}
        />
      </mesh>
    </group>
  );
}

/** Crisp champagne-gold floor highlight band */
function FloorOutlineBand({
  y,
  width,
  depth,
  height,
  strong,
}: {
  y: number;
  width: number;
  depth: number;
  height: number;
  strong: boolean;
}) {
  const w = width + 0.35;
  const d = depth + 0.35;
  const h = height * 1.04;
  const t = strong ? 0.1 : 0.07;

  return (
    <group position={[0, y, 0]}>
      <mesh>
        <boxGeometry args={[w - 0.04, h - 0.04, d - 0.04]} />
        <meshBasicMaterial
          color="#dfb982"
          transparent
          opacity={strong ? 0.28 : 0.15}
          depthWrite={false}
        />
      </mesh>
      {[h / 2, -h / 2].map((oy, idx) => (
        <group key={idx} position={[0, oy, 0]}>
          <mesh position={[0, 0, d / 2]}>
            <boxGeometry args={[w, t, t]} />
            <meshBasicMaterial color="#f5d5a2" transparent opacity={strong ? 0.98 : 0.82} />
          </mesh>
          <mesh position={[0, 0, -d / 2]}>
            <boxGeometry args={[w, t, t]} />
            <meshBasicMaterial color="#f5d5a2" transparent opacity={strong ? 0.98 : 0.82} />
          </mesh>
          <mesh position={[w / 2, 0, 0]}>
            <boxGeometry args={[t, t, d]} />
            <meshBasicMaterial color="#f5d5a2" transparent opacity={strong ? 0.98 : 0.82} />
          </mesh>
          <mesh position={[-w / 2, 0, 0]}>
            <boxGeometry args={[t, t, d]} />
            <meshBasicMaterial color="#f5d5a2" transparent opacity={strong ? 0.98 : 0.82} />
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
          <meshBasicMaterial color="#f5d5a2" transparent opacity={strong ? 0.98 : 0.82} />
        </mesh>
      ))}
    </group>
  );
}

const Tower = memo(function Tower({
  light,
  selectedFloor,
  hoveredFloor,
  onHoverFloor,
  onSelectFloor,
  arrivalMode = false,
  sliceFloor = null,
}: TowerProps) {
  const tex = useExteriorTextures();
  const isNight = light === 'night';
  const isGolden = light === 'golden';
  const cream = isNight ? '#967f62' : isGolden ? '#e2c9a6' : '#e8d8c2';
  const cream2 = isNight ? '#63523f' : isGolden ? '#b99b76' : '#c4ae92';
  const uplightInt = isNight ? 2.2 : isGolden ? 0.35 : 0.06;
  const isSliced = sliceFloor !== null;
  const activeHighlight = hoveredFloor ?? selectedFloor;

  return (
    <group>
      <HorizonHills light={light} />
      <TownshipTrees night={isNight} />

      {/* Ceremonial arrival boulevard asphalt road with crisp dashed white lane markers */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 18]} receiveShadow>
        <planeGeometry args={[12, 26]} />
        <meshStandardMaterial color={isNight ? '#15181e' : '#262425'} roughness={0.94} />
      </mesh>
      {[10.5, 13.8, 17.1, 20.4, 23.7].map((rz) => (
        <mesh key={rz} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, rz]}>
          <planeGeometry args={[0.16, 1.4]} />
          <meshStandardMaterial color={isNight ? '#666b75' : '#cfc9be'} roughness={0.85} />
        </mesh>
      ))}
      <mesh position={[0, 0.05, 8.2]} receiveShadow>
        <cylinderGeometry args={[6.4, 6.6, 0.1, 32]} />
        <meshStandardMaterial
          map={tex.pavers ?? undefined}
          color={isNight ? '#4f483e' : '#d8ccb8'}
          roughness={0.78}
        />
      </mesh>

      {/* Monumental Timber & Travertine Entrance Portal Canopy */}
      <EntrancePortal
        cream={cream}
        isNight={isNight}
        isGolden={isGolden}
        uplightInt={uplightInt}
      />

      {/* Podium-front reflecting pool & resort water court */}
      <group position={[-10.2, 0.08, 7.6]}>
        <mesh receiveShadow>
          <boxGeometry args={[7.2, 0.16, 4.4]} />
          <meshStandardMaterial color={cream2} roughness={0.72} />
        </mesh>
        <mesh position={[0, 0.09, 0]}>
          <boxGeometry args={[6.6, 0.05, 3.8]} />
          <meshStandardMaterial
            color={isNight ? '#122936' : '#3a7180'}
            emissive={isNight ? '#1f495e' : '#4d92a3'}
            emissiveIntensity={isNight ? 0.45 : 0.14}
            roughness={0.06}
            metalness={0.72}
          />
        </mesh>
      </group>

      {/* Double-height classical travertine lobby podium supporting Tower E */}
      <group position={[0, PODIUM_H / 2, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[18, PODIUM_H, 10.6]} />
          <meshStandardMaterial map={tex.travertine ?? undefined} color={cream} roughness={0.72} />
        </mesh>
        <mesh position={[0, -0.25, 5.34]}>
          <boxGeometry args={[16.2, 2.2, 0.08]} />
          <meshStandardMaterial
            color={isNight ? '#ffe2b0' : '#202b36'}
            emissive="#ffc878"
            emissiveIntensity={isNight ? 1.85 : isGolden ? 0.65 : 0.18}
            roughness={0.14}
            metalness={isNight ? 0.15 : 0.6}
          />
        </mesh>
        {[-7.0, -4.2, -1.4, 1.4, 4.2, 7.0].map((mx) => (
          <mesh key={mx} position={[mx, -0.25, 5.39]}>
            <boxGeometry args={[0.14, 2.22, 0.1]} />
            <meshStandardMaterial color="#1d1b1a" roughness={0.6} />
          </mesh>
        ))}
        {[-8.4, -5.6, -2.8, 0, 2.8, 5.6, 8.4].map((px) => (
          <group key={px} position={[px, -0.1, 5.45]}>
            <mesh castShadow>
              <boxGeometry args={[0.46, PODIUM_H - 0.1, 0.42]} />
              <meshStandardMaterial color={cream2} roughness={0.72} />
            </mesh>
            <mesh position={[0, 0, 0.22]}>
              <boxGeometry args={[0.07, PODIUM_H - 0.45, 0.03]} />
              <meshStandardMaterial
                color="#ffe0ad"
                emissive="#ffbf6e"
                emissiveIntensity={uplightInt * 0.95}
              />
            </mesh>
          </group>
        ))}
        {/* Covered drop-off canopy */}
        <mesh position={[0, -0.25, 6.75]} castShadow>
          <boxGeometry args={[6.6, 0.28, 2.7]} />
          <meshStandardMaterial color="#3d291a" roughness={0.62} />
        </mesh>
        {[-2.6, 2.6].map((cx) => (
          <mesh key={cx} position={[cx, -0.92, 7.75]} castShadow>
            <boxGeometry args={[0.4, 1.38, 0.4]} />
            <meshStandardMaterial color={cream} roughness={0.65} />
          </mesh>
        ))}
        {/* Podium rooftop slab */}
        <mesh position={[0, PODIUM_H / 2 + 0.1, 0]} receiveShadow>
          <boxGeometry args={[18.6, 0.22, 11.2]} />
          <meshStandardMaterial color={cream2} roughness={0.7} />
        </mesh>
      </group>

      {/* EXACT TOWER E FROM CONCEPT HTML (tower.glb) — REAL FRONT ELEVATION + PER-FLOOR SLICING! */}
      <ConceptTowerModel light={light} sliceFloor={sliceFloor} />

      {/* Interactive per-floor hitboxes overlaid precisely on Tower E */}
      {!arrivalMode &&
        !isSliced &&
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
              <boxGeometry args={[10.8, FLOOR_H, 5.2]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          );
        })}

      {!arrivalMode && !isSliced && activeHighlight !== null && (
        <FloorOutlineBand
          y={floorCenterY(activeHighlight)}
          width={10.55}
          depth={5.05}
          height={FLOOR_H}
          strong={hoveredFloor !== null}
        />
      )}

      {/* EXACT MATCHING FLANKING COMPANION TOWERS (scaled clones of tower.glb!) */}
      <group position={[-19.2, -0.6, -13.5]} rotation={[0, 0.18, 0]}>
        <mesh position={[0, 1.3, 0]} castShadow receiveShadow>
          <boxGeometry args={[11, 2.6, 6.2]} />
          <meshStandardMaterial color={cream2} roughness={0.76} />
        </mesh>
        <ConceptTowerModel light={light} sliceFloor={null} scaleMult={0.86} />
      </group>
      <group position={[19.8, -1.2, -16.5]} rotation={[0, -0.18, 0]}>
        <mesh position={[0, 1.3, 0]} castShadow receiveShadow>
          <boxGeometry args={[10.5, 2.6, 5.8]} />
          <meshStandardMaterial color={cream2} roughness={0.76} />
        </mesh>
        <ConceptTowerModel light={light} sliceFloor={null} scaleMult={0.8} />
      </group>

      {/* Warm arrival avenue globe lamp posts */}
      {[9.8, 15.2, 18.8, 22.4].flatMap((z) =>
        [-6.6, 6.6].map((x) => (
          <group key={`${x}-${z}`} position={[x, 0, z]}>
            <mesh position={[0, 0.95, 0]}>
              <cylinderGeometry args={[0.06, 0.08, 1.9, 8]} />
              <meshStandardMaterial color="#1f2125" roughness={0.6} />
            </mesh>
            <mesh position={[0, 1.98, 0]}>
              <sphereGeometry args={[0.16, 12, 12]} />
              <meshStandardMaterial
                color="#fff3da"
                emissive="#ffcf85"
                emissiveIntensity={isNight ? 2.6 : isGolden ? 0.95 : 0.12}
              />
            </mesh>
          </group>
        )),
      )}
    </group>
  );
});

useGLTF.preload('/models/tower.glb');

export default Tower;
