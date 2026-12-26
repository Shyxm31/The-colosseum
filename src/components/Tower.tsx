'use client';

import { memo, useMemo, useEffect } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { TOTAL_FLOORS } from '@/data/project';
import type { Light } from '@/data/units';
import { applyRealisticBlendMaterials } from '@/lib/blendMaterials';
import { disposeMergedGroup, mergeSceneByMaterial } from '@/lib/mergeSceneByMaterial';

export const FLOOR_H = 0.86;
// Exact scale factor mapping colosseum_tower_e.blend (3.15m floor height) -> FLOOR_H (0.86)
export const BLEND_SCALE = FLOOR_H / 3.15; // 0.27301587...
export const BLEND_Z_OFFSET = 1.25;
// Exact Floor 1 slab Y in scaled world units (matches 10.72m inside colosseum_tower_e.blend to 0.000mm!)
export const PODIUM_H = 10.72 * BLEND_SCALE; // 2.9267...

// Exact scaled center & footprint of Tower E floor plates (measured from floor_02_typical.glb)
export const TOWER_FLOOR_CENTER_Z = 2.55;
export const TOWER_FLOOR_W = 13.05;
export const TOWER_FLOOR_D = 7.35;

export const TOWER_W = 10.6;
export const TOWER_D = 5.4;
export const WING_HALF_W = 5.65;
export const WING_HALF_D = 3.125;

export function floorCenterY(floor: number): number {
  return PODIUM_H + (floor - 0.5) * FLOOR_H;
}

export function floorBaseWorldY(floor: number): number {
  return PODIUM_H + (floor - 1) * FLOOR_H;
}

export interface TowerProps {
  light: Light;
  selectedFloor: number | null;
  hoveredFloor: number | null;
  onHoverFloor: (floor: number | null) => void;
  onSelectFloor: (floor: number) => void;
  arrivalMode?: boolean;
  sliceFloor?: number | null;
}

function objFullName(obj: THREE.Object3D): string {
  return `${obj.name} ${obj.parent?.name ?? ''}`;
}

/** True only for township meshes that sit outside or flat on the ground and never need to cast shadows */
function shouldTownshipCastShadow(obj: THREE.Mesh): boolean {
  const nm = objFullName(obj).toLowerCase();
  if (
    nm.includes('ground') ||
    nm.includes('hill') ||
    nm.includes('forest') ||
    nm.includes('lake') ||
    nm.includes('road') ||
    nm.includes('courtyard') ||
    nm.includes('pool')
  ) {
    return false;
  }
  return true;
}

/** Classifies Floor 1–3 meshes: exterior-visible shell/terraces vs hidden enclosed interior furniture */
function floorExteriorBucket(obj: THREE.Mesh): string {
  const nm = objFullName(obj);
  if (nm.includes('Plaque_')) return 'plaque';
  if (
    nm.includes('Walls_') ||
    nm.includes('Floors_') ||
    nm.includes('Frames_') ||
    nm.includes('Doors_') ||
    nm.includes('Glass_') ||
    nm.includes('Ceiling_') ||
    nm.includes('Refuge_Area') ||
    nm.includes('_plant_') ||
    nm.includes('_balcony_set_')
  ) {
    return 'ext';
  }
  return 'int';
}

/** Crisp champagne-gold floor highlight band locked snugly onto Tower E's exact scaled footprint */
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
  const w = width + 0.18;
  const d = depth + 0.18;
  const h = height * 1.03;
  const t = strong ? 0.1 : 0.07;

  return (
    <group position={[0, y, TOWER_FLOOR_CENTER_Z]}>
      <mesh>
        <boxGeometry args={[w - 0.04, h - 0.04, d - 0.04]} />
        <meshBasicMaterial
          color="#dfb982"
          transparent
          opacity={strong ? 0.28 : 0.16}
          depthWrite={false}
        />
      </mesh>
      {[h / 2, -h / 2].map((oy, idx) => (
        <group key={idx} position={[0, oy, 0]}>
          <mesh position={[0, 0, d / 2]}>
            <boxGeometry args={[w, t, t]} />
            <meshBasicMaterial color="#f5d5a2" transparent opacity={strong ? 0.98 : 0.85} />
          </mesh>
          <mesh position={[0, 0, -d / 2]}>
            <boxGeometry args={[w, t, t]} />
            <meshBasicMaterial color="#f5d5a2" transparent opacity={strong ? 0.98 : 0.85} />
          </mesh>
          <mesh position={[w / 2, 0, 0]}>
            <boxGeometry args={[t, t, d]} />
            <meshBasicMaterial color="#f5d5a2" transparent opacity={strong ? 0.98 : 0.85} />
          </mesh>
          <mesh position={[-w / 2, 0, 0]}>
            <boxGeometry args={[t, t, d]} />
            <meshBasicMaterial color="#f5d5a2" transparent opacity={strong ? 0.98 : 0.85} />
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
          <meshBasicMaterial color="#f5d5a2" transparent opacity={strong ? 0.98 : 0.85} />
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
  const shellGltf = useGLTF('/models/blend/tower_e_shell.glb');
  const contextGltf = useGLTF('/models/blend/township_context.glb');
  const f1Gltf = useGLTF('/models/blend/floor_01_garden.glb');
  const f2Gltf = useGLTF('/models/blend/floor_02_typical.glb');
  const f3Gltf = useGLTF('/models/blend/floor_03_refuge.glb');

  const isSliced = sliceFloor !== null;
  const activeHighlight = hoveredFloor ?? selectedFloor;

  const shellScene = useMemo(
    () =>
      mergeSceneByMaterial(shellGltf.scene, {
        getBucket: () => 'shell',
        getCastShadow: () => true,
        getReceiveShadow: () => true,
      }),
    [shellGltf.scene],
  );
  const contextScene = useMemo(
    () =>
      mergeSceneByMaterial(contextGltf.scene, {
        getBucket: (obj) => (shouldTownshipCastShadow(obj) ? 'ctx_cast' : 'ctx_nocast'),
        getCastShadow: shouldTownshipCastShadow,
        getReceiveShadow: () => true,
      }),
    [contextGltf.scene],
  );
  const f1Scene = useMemo(
    () =>
      mergeSceneByMaterial(f1Gltf.scene, {
        getBucket: floorExteriorBucket,
        getCastShadow: (obj) => floorExteriorBucket(obj) === 'ext',
        getReceiveShadow: () => true,
      }),
    [f1Gltf.scene],
  );
  const f2Scene = useMemo(
    () =>
      mergeSceneByMaterial(f2Gltf.scene, {
        getBucket: floorExteriorBucket,
        getCastShadow: (obj) => floorExteriorBucket(obj) === 'ext',
        getReceiveShadow: () => true,
      }),
    [f2Gltf.scene],
  );
  const f3Scene = useMemo(
    () =>
      mergeSceneByMaterial(f3Gltf.scene, {
        getBucket: floorExteriorBucket,
        getCastShadow: (obj) => floorExteriorBucket(obj) === 'ext',
        getReceiveShadow: () => true,
      }),
    [f3Gltf.scene],
  );

  // Dispose merged geometries & cloned materials on unmount to free mobile GPU VRAM
  useEffect(() => {
    return () => {
      disposeMergedGroup(shellScene);
      disposeMergedGroup(contextScene);
      disposeMergedGroup(f1Scene);
      disposeMergedGroup(f2Scene);
      disposeMergedGroup(f3Scene);
    };
  }, [shellScene, contextScene, f1Scene, f2Scene, f3Scene]);

  // Slice Tower E cleanly at the EXACT Floor slab Y (zero gap, zero poking edges!)
  const clipPlane = useMemo(() => {
    if (sliceFloor === null) return null;
    const sliceWorldY = floorBaseWorldY(sliceFloor) + 0.015;
    return new THREE.Plane(new THREE.Vector3(0, -1, 0), sliceWorldY);
  }, [sliceFloor]);

  useEffect(() => {
    applyRealisticBlendMaterials(contextScene, light, null);
    applyRealisticBlendMaterials(shellScene, light, clipPlane);
    applyRealisticBlendMaterials(f1Scene, light, clipPlane);
    applyRealisticBlendMaterials(f2Scene, light, clipPlane);
    applyRealisticBlendMaterials(f3Scene, light, clipPlane);

    [f1Scene, f2Scene, f3Scene].forEach((s) => {
      s.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          // Only exterior-visible shell/terraces render in tower view; hidden sofas/beds are skipped
          obj.visible = obj.userData.bucket === 'ext';
        }
      });
    });
  }, [contextScene, shellScene, f1Scene, f2Scene, f3Scene, light, clipPlane]);

  // Hide lower floors at or above sliceFloor so the active Blender floor preview sits cleanly with ZERO z-fighting
  useEffect(() => {
    f1Scene.visible = sliceFloor === null || sliceFloor > 1;
    f2Scene.visible = sliceFloor === null || sliceFloor > 2;
    f3Scene.visible = sliceFloor === null || sliceFloor > 3;
  }, [f1Scene, f2Scene, f3Scene, sliceFloor]);

  const isNight = light === 'night';
  const isGolden = light === 'golden';
  const uplightInt = isNight ? 2.2 : isGolden ? 0.5 : 0.1;

  return (
    <group>
      {/* Full 105-acre township + complete solid Tower E (exact shared origin & scale!) */}
      <group
        position={[0, 0, BLEND_Z_OFFSET]}
        scale={[BLEND_SCALE, BLEND_SCALE, BLEND_SCALE]}
      >
        <primitive object={contextScene} />
        <primitive object={shellScene} />
        <primitive object={f1Scene} />
        <primitive object={f2Scene} />
        <primitive object={f3Scene} />

        {/* Seamless architectural sandstone elevation skin bands unifying Floors 1–3 with Tower_E_Upper_Shell */}
        {!isSliced && (
          <group>
            {[10.65, 13.75, 16.86, 19.62].map((zy) => (
              <mesh key={`band-${zy}`} position={[0, zy, 4.4]} castShadow receiveShadow>
                <boxGeometry args={[49.2, 0.42, 27.6]} />
                <meshStandardMaterial color="#d9c7a8" roughness={0.7} />
              </mesh>
            ))}
            {[-24.2, -16.2, -8.2, 8.2, 16.2, 24.2].flatMap((px) =>
              [18.1, -9.3].map((pz) => (
                <group key={`lp-${px}-${pz}`} position={[px, 15.1, pz]}>
                  <mesh castShadow receiveShadow>
                    <boxGeometry args={[1.15, 9.2, 0.95]} />
                    <meshStandardMaterial color="#b59e7c" roughness={0.7} />
                  </mesh>
                  <mesh position={[0, 0, pz > 0 ? 0.52 : -0.52]}>
                    <boxGeometry args={[0.24, 9.0, 0.08]} />
                    <meshStandardMaterial
                      color="#ffe0ad"
                      emissive="#ffbf6e"
                      emissiveIntensity={uplightInt}
                    />
                  </mesh>
                </group>
              )),
            )}
            {[12.2, 15.3, 18.25].map((wy) => (
              <mesh key={`gl-${wy}`} position={[0, wy, 4.4]}>
                <boxGeometry args={[47.2, 2.55, 25.4]} />
                <meshStandardMaterial
                  color="#202b36"
                  roughness={0.07}
                  metalness={0.65}
                  emissive="#ffc477"
                  emissiveIntensity={isNight ? 0.48 : 0.02}
                />
              </mesh>
            ))}
          </group>
        )}
      </group>

      {/* Interactive per-floor hitboxes aligned identically to Tower E's scaled footprint */}
      {!arrivalMode &&
        !isSliced &&
        Array.from({ length: TOTAL_FLOORS }, (_, idx) => {
          const fl = idx + 1;
          const cy = floorCenterY(fl);
          return (
            <mesh
              key={`hit-${fl}`}
              position={[0, cy, TOWER_FLOOR_CENTER_Z]}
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
              <boxGeometry args={[TOWER_FLOOR_W, FLOOR_H, TOWER_FLOOR_D]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          );
        })}

      {!arrivalMode && !isSliced && activeHighlight !== null && (
        <FloorOutlineBand
          y={floorCenterY(activeHighlight)}
          width={TOWER_FLOOR_W}
          depth={TOWER_FLOOR_D}
          height={FLOOR_H}
          strong={hoveredFloor !== null}
        />
      )}
    </group>
  );
});

useGLTF.preload('/models/blend/tower_e_shell.glb');
useGLTF.preload('/models/blend/township_context.glb');
useGLTF.preload('/models/blend/floor_01_garden.glb');
useGLTF.preload('/models/blend/floor_02_typical.glb');
useGLTF.preload('/models/blend/floor_03_refuge.glb');

export default Tower;
