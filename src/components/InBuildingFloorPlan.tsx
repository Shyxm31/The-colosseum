'use client';

import { memo, useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { INTERIORS, type InteriorLayout, type InteriorRoom } from '@/data/interiors';
import {
  REFUGE_FLOORS,
  getTowerFloorPlan,
  type FloorFlat,
} from '@/data/project';
import { applyRealisticBlendMaterials } from '@/lib/blendMaterials';
import { disposeMergedGroup, mergeSceneByMaterial } from '@/lib/mergeSceneByMaterial';
import { BLEND_SCALE, BLEND_Z_OFFSET } from './Tower';
import type { Light } from '@/data/units';

/** Returns up to 6 showcase rooms for numbered hotspot pins (01..06) */
export function pickHotspotRooms(layout: InteriorLayout): InteriorRoom[] {
  const nav = layout.rooms.filter((r) => r.nav !== false);
  const preferredOrder = [
    'living',
    'balcony',
    'dining',
    'kitchen',
    'bedroom',
    'puja',
    'dresser',
    'bath',
  ];
  const sorted = [...nav].sort((a, b) => {
    const ai = preferredOrder.indexOf(a.kind);
    const bi = preferredOrder.indexOf(b.kind);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });
  return sorted.slice(0, 6);
}

/** Exact flat center in Tower E world coordinates (locked to Blender floor_*.glb coordinates!) */
export function flatWorldXZ(flat: FloorFlat): [number, number] {
  if (flat.unitNo === '01') return [-16.2 * BLEND_SCALE, -1.5 * BLEND_SCALE + BLEND_Z_OFFSET];
  if (flat.unitNo === '02') return [16.2 * BLEND_SCALE, -1.5 * BLEND_SCALE + BLEND_Z_OFFSET];
  if (flat.unitNo === '03') return [-7.4 * BLEND_SCALE, 11.8 * BLEND_SCALE + BLEND_Z_OFFSET];
  return [7.4 * BLEND_SCALE, 11.8 * BLEND_SCALE + BLEND_Z_OFFSET];
}

/** Converts a flat's center to Tower E world coordinates (exact pin anchor above floor slab) */
export function flatCenterWorldPos(
  flat: FloorFlat,
  floorBaseY: number,
): [number, number, number] {
  const [wx, wz] = flatWorldXZ(flat);
  return [wx, floorBaseY + 1.15, wz];
}

/** Converts a room's local coordinate inside a flat to Tower E world coordinates */
export function flatRoomWorldPos(
  flat: FloorFlat,
  room: InteriorRoom,
  floorBaseY: number,
  yOffsetMeters = 1.6,
): [number, number, number] {
  const [fx, fz] = flatWorldXZ(flat);
  const layout = INTERIORS[flat.unitKey];
  const localX = room.x + room.w / 2 - layout.w / 2;
  const localZ = room.z + room.d / 2 - layout.d / 2;
  const mx = flat.mirrorX ? -localX : localX;
  return [
    fx + mx * BLEND_SCALE,
    floorBaseY + yOffsetMeters * BLEND_SCALE,
    fz + localZ * BLEND_SCALE,
  ];
}

export interface InBuildingFloorPlanProps {
  floor: number;
  floorBaseY: number;
  light: Light;
  selectedFlatId: string | null;
  hoveredFlatId: string | null;
  onHoverFlat: (id: string | null) => void;
  onSelectFlat: (flat: FloorFlat) => void;
}

/** Determine exact exported Blender floor plate GLB + source slab Y for millimeter-exact alignment */
function floorGlbInfo(floor: number): {
  url: string;
  overlayUrl?: string;
  rawFloorY: number;
  hideUnit203?: boolean;
} {
  if (floor === 1) {
    return { url: '/models/blend/floor_01_garden.glb', rawFloorY: 10.72 };
  }
  if (floor === 16 || floor === 17) {
    return {
      url: '/models/blend/floor_02_typical.glb',
      overlayUrl: '/models/blend/floor_16_firetank.glb',
      rawFloorY: 13.87,
      hideUnit203: true,
    };
  }
  if (REFUGE_FLOORS.has(floor)) {
    return { url: '/models/blend/floor_03_refuge.glb', rawFloorY: 16.86 };
  }
  return { url: '/models/blend/floor_02_typical.glb', rawFloorY: 13.87 };
}

function floorPlanBucket(obj: THREE.Mesh): string {
  const nm = `${obj.name} ${obj.parent?.name ?? ''}`;
  if (nm.includes('Ceiling_') || nm.includes('LED_Panels_') || nm.includes('Plaque_')) {
    return 'hidden';
  }
  if (nm.includes('F02_203')) return 'f203';
  return 'main';
}

/**
 * Mounts the EXACT Blender multi-apartment floor plate GLB directly onto the sliced
 * Tower E building using the identical BLEND_SCALE & BLEND_Z_OFFSET — 100% millimeter aligned!
 */
const InBuildingFloorPlan = memo(function InBuildingFloorPlan({
  floor,
  floorBaseY,
  light,
  selectedFlatId,
  hoveredFlatId,
  onHoverFlat,
  onSelectFlat,
}: InBuildingFloorPlanProps) {
  const info = useMemo(() => floorGlbInfo(floor), [floor]);
  const plan = useMemo(() => getTowerFloorPlan(floor), [floor]);

  const mainGltf = useGLTF(info.url);
  const overlayGltf = useGLTF(info.overlayUrl ?? '/models/blend/floor_16_firetank.glb');

  const mainScene = useMemo(
    () =>
      mergeSceneByMaterial(mainGltf.scene, {
        getBucket: floorPlanBucket,
        getCastShadow: (obj) => floorPlanBucket(obj) !== 'hidden',
        getReceiveShadow: () => true,
      }),
    [mainGltf.scene],
  );

  const overlayScene = useMemo(
    () =>
      mergeSceneByMaterial(overlayGltf.scene, {
        getBucket: () => 'overlay',
        getCastShadow: () => true,
        getReceiveShadow: () => true,
      }),
    [overlayGltf.scene],
  );

  useEffect(() => {
    return () => {
      disposeMergedGroup(mainScene);
      disposeMergedGroup(overlayScene);
    };
  }, [mainScene, overlayScene]);

  // Apply exact realistic colors & hide ceilings/plaques during top-down floor cutaway
  useEffect(() => {
    applyRealisticBlendMaterials(mainScene, light, null);
    applyRealisticBlendMaterials(overlayScene, light, null);

    mainScene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const b = obj.userData.bucket;
      if (b === 'hidden') {
        obj.visible = false;
      } else if (b === 'f203') {
        obj.visible = !info.hideUnit203;
      } else {
        obj.visible = true;
      }
    });
  }, [mainScene, overlayScene, light, info.hideUnit203]);

  // Seat exact Blender floor slab right onto `floorBaseY` (zero vertical offset, zero overhang!)
  const alignY = floorBaseY - info.rawFloorY * BLEND_SCALE + 0.01;

  return (
    <group>
      {/* Exact Blender multi-apartment floor plate locked 1:1 with Tower E below */}
      <group
        position={[0, alignY, BLEND_Z_OFFSET]}
        scale={[BLEND_SCALE, BLEND_SCALE, BLEND_SCALE]}
      >
        <primitive object={mainScene} />
        {info.overlayUrl && <primitive object={overlayScene} />}
      </group>

      {/* Transparent clickable flat hitboxes + luminous hover/selection frames */}
      {plan.flats.map((flat) => {
        const [wx, wz] = flatWorldXZ(flat);
        const isSel = selectedFlatId === flat.id;
        const isHov = hoveredFlatId === flat.id;
        const w = flat.unitNo === '01' || flat.unitNo === '02' ? 4.2 : 3.35;
        const d = flat.unitNo === '01' || flat.unitNo === '02' ? 3.8 : 3.45;
        return (
          <group
            key={flat.id}
            position={[wx, floorBaseY + 0.42, wz]}
            onPointerOver={(e) => {
              e.stopPropagation();
              onHoverFlat(flat.id);
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={(e) => {
              e.stopPropagation();
              onHoverFlat(null);
              document.body.style.cursor = 'default';
            }}
            onClick={(e) => {
              e.stopPropagation();
              document.body.style.cursor = 'default';
              onSelectFlat(flat);
            }}
          >
            <mesh>
              <boxGeometry args={[w, 0.85, d]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
            {(isSel || isHov) && (
              <mesh position={[0, -0.35, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[w + 0.2, d + 0.2]} />
                <meshBasicMaterial
                  color={isSel ? '#dfb982' : '#f5d5a2'}
                  transparent
                  opacity={isSel ? 0.24 : 0.16}
                  depthWrite={false}
                />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
});

useGLTF.preload('/models/blend/floor_01_garden.glb');
useGLTF.preload('/models/blend/floor_02_typical.glb');
useGLTF.preload('/models/blend/floor_03_refuge.glb');
useGLTF.preload('/models/blend/floor_16_firetank.glb');

export default InBuildingFloorPlan;
