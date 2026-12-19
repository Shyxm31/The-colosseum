'use client';

import { useState } from 'react';
import { Text } from '@react-three/drei';
import { INTERIORS, type InteriorLayout, type Opening, type RoomKind, type UnitKey } from '@/data/interiors';
import { Unit } from '@/data/units';

interface FloorPlate3DProps {
  floor: number;
  units: Unit[];
  onPickUnit: (u: Unit) => void;
}

const SLAB_COLOR = '#e8e2d8';
const WALL_COLOR = '#6f6c66';
const CORE_COLOR = '#bfb7a9';
const CORRIDOR_COLOR = '#d8d2c6';

const FLOOR_COLORS: Record<RoomKind, string> = {
  living: '#f2efe9',
  dining: '#f2efe9',
  bedroom: '#f0ece4',
  foyer: '#eeeae2',
  puja: '#efe6d5',
  dresser: '#ebe5da',
  kitchen: '#dcd9d2',
  utility: '#d4d3ce',
  bath: '#b8b5af',
  powder: '#c4c0b8',
  balcony: '#a2825e',
  landscape: '#789e52',
  odu: '#d6d4cf',
};

const UNIT_KEY_FOR_UNIT = (u: Unit): UnitKey => {
  if (u.layoutKey) return u.layoutKey;
  if (u.type === '2 BHK') return '2bhk';
  if (u.type === '3 BHK') return '3bhk-s';
  return '4bhk';
};

interface WallSeg {
  s0: number;
  s1: number;
}

function cutHorizontal(a: number, b: number, ops: Opening[]): WallSeg[] {
  const out: WallSeg[] = [];
  let cur = a;
  [...ops]
    .filter((o) => o.kind === 'open' || o.kind === 'door' || o.kind === 'main' || o.kind === 'slide')
    .sort((p, q) => p.from - q.from)
    .forEach((o) => {
      const f = Math.max(a, o.from);
      const t = Math.min(b, o.to);
      if (t - f < 0.05) return;
      if (f > cur) out.push({ s0: cur, s1: f });
      cur = t;
    });
  if (cur < b) out.push({ s0: cur, s1: b });
  return out;
}

/** Miniature exact architectural cutaway model generated directly from INTERIORS data */
function MiniUnitPlan({
  layout,
  hovered,
}: {
  layout: InteriorLayout;
  hovered: boolean;
}) {
  const wallH = 0.95;
  const wallT = 0.14;
  const wallCol = hovered ? '#d9a441' : WALL_COLOR;

  return (
    <group position={[-layout.w / 2, 0, -layout.d / 2]}>
      {/* Exact room floors */}
      {layout.rooms.map((r) => (
        <mesh
          key={r.id}
          position={[r.x + r.w / 2, hovered ? 0.07 : 0.03, r.z + r.d / 2]}
          receiveShadow
        >
          <boxGeometry args={[r.w, hovered ? 0.1 : 0.06, r.d]} />
          <meshStandardMaterial
            color={FLOOR_COLORS[r.kind]}
            emissive={hovered && r.kind !== 'landscape' ? '#d9b26f' : '#000000'}
            emissiveIntensity={hovered ? 0.16 : 0}
            roughness={r.kind === 'landscape' ? 0.95 : 0.45}
          />
        </mesh>
      ))}

      {/* Exact room cutaway walls with door/opening gaps */}
      {layout.rooms.map((r) => {
        if (r.kind === 'balcony' || r.kind === 'landscape' || r.kind === 'odu') {
          return null;
        }
        const edges: Array<['x' | 'z', number, number, number, 1 | -1]> = [
          ['x', r.z, r.x, r.x + r.w, 1],
          ['x', r.z + r.d, r.x, r.x + r.w, -1],
          ['z', r.x, r.z, r.z + r.d, 1],
          ['z', r.x + r.w, r.z, r.z + r.d, -1],
        ];
        return edges.flatMap(([axis, line, a, b, dir], ei) => {
          const ops = layout.openings.filter(
            (o) => o.axis === axis && Math.abs(o.pos - line) < 0.02,
          );
          return cutHorizontal(a, b, ops).map((seg, si) => {
            const len = seg.s1 - seg.s0;
            const mid = (seg.s0 + seg.s1) / 2;
            const off = line + (dir * wallT) / 2;
            const px = axis === 'x' ? mid : off;
            const pz = axis === 'x' ? off : mid;
            const sx = axis === 'x' ? len : wallT;
            const sz = axis === 'x' ? wallT : len;
            return (
              <mesh
                key={`${r.id}-${ei}-${si}`}
                position={[px, wallH / 2 + 0.04, pz]}
                castShadow
              >
                <boxGeometry args={[sx, wallH, sz]} />
                <meshStandardMaterial color={wallCol} roughness={0.7} />
              </mesh>
            );
          });
        });
      })}

      {/* Glazed sliding doors & window strips */}
      {layout.openings
        .filter((o) => o.kind === 'window' || o.kind === 'slide')
        .map((o, i) => {
          const len = o.to - o.from;
          const mid = (o.from + o.to) / 2;
          const alongX = o.axis === 'x';
          return (
            <mesh
              key={`glz-${i}`}
              position={[alongX ? mid : o.pos, wallH * 0.48, alongX ? o.pos : mid]}
            >
              <boxGeometry args={[alongX ? len : 0.05, wallH * 0.72, alongX ? 0.05 : len]} />
              <meshStandardMaterial
                color="#9bc4d8"
                transparent
                opacity={0.45}
                roughness={0.12}
              />
            </mesh>
          );
        })}
    </group>
  );
}

export default function FloorPlate3D({ floor, units, onPickUnit }: FloorPlate3DProps) {
  const [hovered, setHovered] = useState<string | null>(null);

  // Position the 3 exact unit layouts side-by-side in crisp architectural scale
  const slots: Record<number, { x: number; z: number; scale: number }> = {
    0: { x: -11.5, z: 0.9, scale: 0.72 }, // 2 BHK S Garden (9.5 x 12.1m)
    1: { x: -1.8, z: 0.9, scale: 0.72 },  // 3 BHK S Garden (10.9 x 11.4m)
    2: { x: 9.8, z: 0.9, scale: 0.68 },   // 4 BHK Garden (15.8 x 13.75m)
  };

  return (
    <group position={[0, 0, 0]}>
      {/* Main Concrete Floor Plate */}
      <mesh position={[0, -0.18, 0.2]} receiveShadow>
        <boxGeometry args={[34, 0.32, 14.5]} />
        <meshStandardMaterial color={SLAB_COLOR} roughness={0.88} />
      </mesh>

      {/* Central Lift & Stair Core (Tower E inspired) */}
      <group position={[0, 0.55, -5.6]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[9.2, 1.1, 2.0]} />
          <meshStandardMaterial color={CORE_COLOR} roughness={0.82} />
        </mesh>
        <Text
          position={[0, 0.58, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={0.42}
          color="#1f1b16"
          anchorX="center"
          anchorY="middle"
        >
          {`LIFT & STAIR CORE · FLOOR ${floor}`}
        </Text>
      </group>

      {/* 1.70m Wide Circulation Corridor */}
      <mesh position={[0, 0.01, -4.0]} receiveShadow>
        <boxGeometry args={[31.5, 0.02, 1.15]} />
        <meshStandardMaterial color={CORRIDOR_COLOR} roughness={0.78} />
      </mesh>

      {/* 3 Exact Apartment Floor Plans — Single Click to Enter Full 3D Interior */}
      {units.map((u) => {
        const cfg = slots[u.slot] ?? slots[1];
        const layout = INTERIORS[UNIT_KEY_FOR_UNIT(u)];
        const isHov = hovered === u.id;

        return (
          <group
            key={u.id}
            position={[cfg.x, 0, cfg.z]}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHovered(u.id);
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              setHovered(null);
              document.body.style.cursor = 'default';
            }}
            onClick={(e) => {
              e.stopPropagation();
              document.body.style.cursor = 'default';
              onPickUnit(u);
            }}
          >
            <group scale={[cfg.scale, 1, cfg.scale]}>
              <MiniUnitPlan layout={layout} hovered={isHov} />
            </group>

            {/* Architectural Label Placed Cleanly Below Unit */}
            <Text
              position={[0, 0.14, (layout.d * cfg.scale) / 2 + 0.72]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.5}
              color={isHov ? '#b57b1b' : '#14181f'}
              anchorX="center"
              anchorY="middle"
            >
              {layout.name.toUpperCase()}
            </Text>
            <Text
              position={[0, 0.14, (layout.d * cfg.scale) / 2 + 1.25]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.3}
              color="#433c33"
              anchorX="center"
              anchorY="middle"
            >
              {`UNIT ${u.id} · RERA ${layout.reraCarpet} · CLICK TO ENTER`}
            </Text>
          </group>
        );
      })}
    </group>
  );
}
