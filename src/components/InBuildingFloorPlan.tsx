'use client';

import { memo, useMemo } from 'react';
import { CEIL, INTERIORS, type InteriorLayout, type InteriorRoom } from '@/data/interiors';
import {
  PLAN_SCALE,
  getTowerFloorPlan,
  type FloorFlat,
  type TowerFloorPlan,
} from '@/data/project';
import { LightCtx, ZoneView } from '@/components/interior/Furniture';
import { Shell } from '@/components/interior/Shell';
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

/** Converts a room's local metre coordinate inside a FloorFlat into Tower E world coordinates */
export function flatRoomWorldPos(
  flat: FloorFlat,
  room: InteriorRoom,
  floorBaseY: number,
  yOffsetMeters = 1.6,
): [number, number, number] {
  const layout = INTERIORS[flat.unitKey];
  const localX = room.x + room.w / 2 - layout.w / 2;
  const localZ = room.z + room.d / 2 - layout.d / 2;
  const mx = flat.mirrorX ? -localX : localX;
  return [
    flat.x + mx * PLAN_SCALE,
    floorBaseY + yOffsetMeters * PLAN_SCALE,
    flat.z + localZ * PLAN_SCALE,
  ];
}

/** Converts a flat's center to Tower E world coordinates */
export function flatCenterWorldPos(
  flat: FloorFlat,
  floorBaseY: number,
): [number, number, number] {
  return [flat.x, floorBaseY + CEIL * PLAN_SCALE + 0.55, flat.z];
}

/** Shared central Tower E core: twin staircases, 4 lifts, 1.70m passage & special zones (PDF pp. 33–36) */
function CentralCore({
  plan,
  stone,
  stoneTrim,
}: {
  plan: TowerFloorPlan;
  stone: string;
  stoneTrim: string;
}) {
  const wallH = CEIL * PLAN_SCALE * 0.92;

  return (
    <group>
      {/* Underlying sculpted architectural slab tying all wings together cleanly */}
      <mesh position={[0, -0.08, -1.15]} receiveShadow castShadow>
        <boxGeometry args={[11.6, 0.24, 3.8]} />
        <meshStandardMaterial color={stone} roughness={0.78} />
      </mesh>
      {(plan.kind === 'typical' || plan.kind === 'refuge' || plan.kind === 'mid-fire') && (
        <mesh position={[0, -0.08, 2.38]} receiveShadow castShadow>
          <boxGeometry args={[6.9, 0.24, 3.45]} />
          <meshStandardMaterial color={stone} roughness={0.78} />
        </mesh>
      )}
      {plan.hasLobbyVoid && (
        <mesh position={[0, -0.09, 1.35]} receiveShadow>
          <boxGeometry args={[5.4, 0.16, 1.6]} />
          <meshStandardMaterial color="#3c424d" roughness={0.85} />
        </mesh>
      )}

      {/* 1.70m Wide Circulation Corridor linking all 4 apartments */}
      <mesh position={[0, 0.05, -0.9]} receiveShadow>
        <boxGeometry args={[4.4, 0.04, 0.56]} />
        <meshStandardMaterial color="#ded7ca" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.05, 0.15]} receiveShadow>
        <boxGeometry args={[1.65, 0.04, 1.65]} />
        <meshStandardMaterial color="#ded7ca" roughness={0.5} />
      </mesh>

      {/* North Twin Staircase + Fire Lift Core */}
      <group position={[0, 0, -1.95]}>
        <mesh position={[0, wallH / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.9, wallH, 1.45]} />
          <meshStandardMaterial color="#cfc8bc" roughness={0.8} />
        </mesh>
        {/* West & East staircase flights */}
        {[-1.3, 1.3].map((sx, idx) => (
          <group key={idx} position={[sx, 0.05, 0]}>
            {[0, 1, 2, 3, 4].map((step) => (
              <mesh
                key={step}
                position={[0, step * 0.12 + 0.06, -0.42 + step * 0.2]}
              >
                <boxGeometry args={[0.92, 0.06, 0.18]} />
                <meshStandardMaterial color="#8f897f" roughness={0.75} />
              </mesh>
            ))}
          </group>
        ))}
        {/* Center service shaft */}
        <mesh position={[0, wallH / 2 + 0.02, 0]}>
          <boxGeometry args={[0.75, wallH, 0.95]} />
          <meshStandardMaterial color="#585e68" roughness={0.75} />
        </mesh>
      </group>

      {/* Paired 4-Lift Bank flanking central passage */}
      {[-1.05, 1.05].map((lx, idx) => (
        <group key={idx} position={[lx, 0, -0.02]}>
          <mesh position={[0, wallH / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.25, wallH, 0.85]} />
            <meshStandardMaterial color="#b9b2a7" roughness={0.78} />
          </mesh>
          {/* Twin metallic elevator shaft openings */}
          {[-0.28, 0.28].map((dx) => (
            <mesh key={dx} position={[dx, wallH / 2 + 0.02, 0]}>
              <boxGeometry args={[0.45, wallH - 0.06, 0.56]} />
              <meshStandardMaterial color="#3c424c" roughness={0.45} metalness={0.5} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Refuge Deck (NW terrace on floors 3, 8, 13, 18, 23) */}
      {plan.hasRefugeDeck && (
        <group position={[-2.48, 0, -1.95]}>
          <mesh position={[0, 0.06, 0]} receiveShadow>
            <boxGeometry args={[1.05, 0.08, 1.45]} />
            <meshStandardMaterial color="#617863" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.26, -0.7]}>
            <boxGeometry args={[1.05, 0.34, 0.04]} />
            <meshStandardMaterial color="#7ee0a8" transparent opacity={0.55} />
          </mesh>
        </group>
      )}

      {/* Fire Tank Bay (SW wing on floors 16 & 17) */}
      {plan.hasFireTank && (
        <group position={[-1.72, 0, 2.38]}>
          <mesh position={[0, wallH * 0.42, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.8, wallH * 0.84, 2.65]} />
            <meshStandardMaterial color="#6e6b66" roughness={0.88} />
          </mesh>
          <mesh position={[0, wallH * 0.86, 0]}>
            <boxGeometry args={[2.86, 0.08, 2.71]} />
            <meshStandardMaterial color={stoneTrim} roughness={0.75} />
          </mesh>
        </group>
      )}

      {/* Outer crisp architectural perimeter trim framing the sliced floor */}
      <mesh position={[0, -0.22, -1.15]}>
        <boxGeometry args={[11.8, 0.09, 4.0]} />
        <meshStandardMaterial color={stoneTrim} roughness={0.72} />
      </mesh>
    </group>
  );
}

/** Single full-detail furnished apartment positioned directly on the Tower E floor plate */
const FlatCutaway = memo(function FlatCutaway({
  flat,
  light,
  lampIntensity,
  isSelected,
  isHovered,
  dimOthers,
  onHover,
  onClick,
}: {
  flat: FloorFlat;
  light: Light;
  lampIntensity: number;
  isSelected: boolean;
  isHovered: boolean;
  dimOthers: boolean;
  onHover: (id: string | null) => void;
  onClick: (flat: FloorFlat) => void;
}) {
  const layout = INTERIORS[flat.unitKey];
  const sx = flat.mirrorX ? -PLAN_SCALE : PLAN_SCALE;
  const halfW = (layout.w * PLAN_SCALE) / 2;
  const halfD = (layout.d * PLAN_SCALE) / 2;
  const frameH = CEIL * PLAN_SCALE + 0.08;

  return (
    <group
      position={[flat.x, 0.04, flat.z]}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover(flat.id);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        onHover(null);
        document.body.style.cursor = 'default';
      }}
      onClick={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'default';
        onClick(flat);
      }}
    >
      {/* Exact architectural cutaway interior scaled right onto Tower E (no duplicate city backdrop or 70+ point lights!) */}
      <group scale={[sx, PLAN_SCALE, PLAN_SCALE]}>
        <group position={[-layout.w / 2, 0, -layout.d / 2]}>
          <LightCtx.Provider value={isSelected ? lampIntensity * 1.25 : lampIntensity}>
            <Shell
              layout={layout}
              mode={light}
              ceilingVisible={false}
              showBackdrop={false}
              showRoomLights={false}
            />
            {layout.zones.map((z, i) => (
              <ZoneView key={i} z={z} />
            ))}
          </LightCtx.Provider>
        </group>
      </group>

      {/* Subtle dimming veil over non-selected neighbor apartments during per-apartment tour */}
      {dimOthers && !isSelected && (
        <mesh position={[0, frameH * 0.56, 0]}>
          <boxGeometry args={[halfW * 2 + 0.06, frameH * 1.08, halfD * 2 + 0.06]} />
          <meshBasicMaterial
            color={light === 'night' ? '#0d1320' : '#26231e'}
            transparent
            opacity={0.34}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Crisp luminous outline around hovered or actively toured flat */}
      {(isSelected || isHovered) && (
        <group position={[0, frameH * 0.5 + 0.05, 0]}>
          {[frameH / 2, -frameH / 2].map((oy, idx) => (
            <group key={idx} position={[0, oy, 0]}>
              <mesh position={[0, 0, halfD + 0.06]}>
                <boxGeometry args={[halfW * 2 + 0.14, 0.045, 0.045]} />
                <meshBasicMaterial color={isSelected ? '#f4d38d' : '#ffffff'} />
              </mesh>
              <mesh position={[0, 0, -halfD - 0.06]}>
                <boxGeometry args={[halfW * 2 + 0.14, 0.045, 0.045]} />
                <meshBasicMaterial color={isSelected ? '#f4d38d' : '#ffffff'} />
              </mesh>
              <mesh position={[halfW + 0.06, 0, 0]}>
                <boxGeometry args={[0.045, 0.045, halfD * 2 + 0.14]} />
                <meshBasicMaterial color={isSelected ? '#f4d38d' : '#ffffff'} />
              </mesh>
              <mesh position={[-halfW - 0.06, 0, 0]}>
                <boxGeometry args={[0.045, 0.045, halfD * 2 + 0.14]} />
                <meshBasicMaterial color={isSelected ? '#f4d38d' : '#ffffff'} />
              </mesh>
            </group>
          ))}
        </group>
      )}
    </group>
  );
});

export interface InBuildingFloorPlanProps {
  floor: number;
  floorBaseY: number;
  light: Light;
  selectedFlatId: string | null;
  hoveredFlatId: string | null;
  onHoverFlat: (id: string | null) => void;
  onSelectFlat: (flat: FloorFlat) => void;
}

const InBuildingFloorPlan = memo(function InBuildingFloorPlan({
  floor,
  floorBaseY,
  light,
  selectedFlatId,
  hoveredFlatId,
  onHoverFlat,
  onSelectFlat,
}: InBuildingFloorPlanProps) {
  const plan = useMemo(() => getTowerFloorPlan(floor), [floor]);
  const isNight = light === 'night';
  const stone = isNight ? '#7a7064' : '#ded3c2';
  const stoneTrim = isNight ? '#5f564c' : '#c0b097';
  const lampIntensity = isNight ? 1.15 : light === 'golden' ? 0.55 : 0.12;

  return (
    <group position={[0, floorBaseY, 0]}>
      {/* Official Tower E core, lifts, twin staircases, corridor & refuge/fire-tank zones */}
      <CentralCore plan={plan} stone={stone} stoneTrim={stoneTrim} />

      {/* ALL real apartments on this floor, simultaneously rendered on top of the building */}
      {plan.flats.map((flat) => (
        <FlatCutaway
          key={`${floor}-${flat.id}`}
          flat={flat}
          light={light}
          lampIntensity={lampIntensity}
          isSelected={selectedFlatId === flat.id}
          isHovered={hoveredFlatId === flat.id}
          dimOthers={selectedFlatId !== null}
          onHover={onHoverFlat}
          onClick={onSelectFlat}
        />
      ))}
    </group>
  );
});

export default InBuildingFloorPlan;
