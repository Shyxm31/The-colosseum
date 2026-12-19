'use client';

import { useState } from 'react';
import { INTERIORS, type InteriorRoom, type RoomKind, type UnitKey } from '@/data/interiors';
import { Room, Unit } from '@/data/units';

const FILL: Record<RoomKind, string> = {
  living: '#f4f1ea',
  dining: '#f4f1ea',
  bedroom: '#f1ede5',
  foyer: '#eeeae1',
  puja: '#f1e7d6',
  dresser: '#ebe5da',
  kitchen: '#dfdcd5',
  utility: '#d7d6d1',
  bath: '#c2bfb9',
  powder: '#cac7c0',
  balcony: '#b39069',
  landscape: '#7fa557',
  odu: '#e4e2dc',
};

const unitKeyFor = (u: Unit): UnitKey => {
  if (u.layoutKey) return u.layoutKey;
  if (u.type === '2 BHK') return '2bhk';
  if (u.type === '3 BHK') return '3bhk-s';
  return '4bhk';
};

export default function FloorPlanSVG({
  unit,
  onRoom,
}: {
  unit: Unit;
  onRoom: (r: Room) => void;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const layout = INTERIORS[unitKeyFor(unit)];
  const pad = 0.85;
  const vb = `${-pad} ${-pad} ${layout.w + pad * 2} ${layout.d + pad * 2}`;

  const toRoom = (ir: InteriorRoom): Room => ({
    id: `${unit.id}-${ir.id}`,
    name: ir.label,
    hotspot: '',
    subtitle: ir.dim,
    x: (ir.x / layout.w) * 100,
    y: (ir.z / layout.d) * 100,
    w: (ir.w / layout.w) * 100,
    h: (ir.d / layout.d) * 100,
  });

  const mainDoor = layout.openings.find((o) => o.kind === 'main');

  return (
    <svg
      viewBox={vb}
      className="w-full rounded-xl bg-white/95 p-2 shadow-inner"
      aria-label={`Architectural floor plan of ${layout.name}`}
    >
      {/* Room footprints */}
      {layout.rooms.map((r) => {
        const isHov = hover === r.id;
        const isOdu = r.kind === 'odu';
        const isLand = r.kind === 'landscape';
        const isBalc = r.kind === 'balcony';
        const showLabel =
          (r.nav !== false || r.kind === 'foyer' || r.kind === 'dresser') &&
          r.w >= 0.85 &&
          r.d >= 0.85;

        return (
          <g
            key={r.id}
            role="button"
            tabIndex={0}
            className="cursor-pointer outline-none"
            onClick={() => onRoom(toRoom(r))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onRoom(toRoom(r));
              }
            }}
            onMouseEnter={() => setHover(r.id)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(r.id)}
            onBlur={() => setHover(null)}
          >
            <title>{`${r.label}${r.dim ? ` (${r.dim})` : ''}`}</title>
            <rect
              x={r.x}
              y={r.z}
              width={r.w}
              height={r.d}
              fill={isHov ? '#e6c88a' : FILL[r.kind]}
              stroke={isLand ? '#5d7f3d' : isOdu ? '#8b8780' : '#57534e'}
              strokeWidth={isLand || isBalc || isOdu ? 0.08 : 0.14}
              strokeDasharray={isOdu ? '0.18 0.14' : undefined}
            />
            {isOdu && (
              <>
                <line
                  x1={r.x}
                  y1={r.z}
                  x2={r.x + r.w}
                  y2={r.z + r.d}
                  stroke="#9c9890"
                  strokeWidth={0.04}
                />
                <line
                  x1={r.x + r.w}
                  y1={r.z}
                  x2={r.x}
                  y2={r.z + r.d}
                  stroke="#9c9890"
                  strokeWidth={0.04}
                />
              </>
            )}
            {showLabel && (
              <>
                <text
                  x={r.x + r.w / 2}
                  y={r.z + r.d / 2 - (r.dim ? 0.12 : 0)}
                  fontSize={r.w < 1.5 ? 0.24 : 0.31}
                  fontWeight={600}
                  fill={isLand ? '#263b14' : '#1f1c18'}
                  textAnchor="middle"
                  dominantBaseline="central"
                >
                  {r.label.toUpperCase()}
                </text>
                {r.dim && (
                  <text
                    x={r.x + r.w / 2}
                    y={r.z + r.d / 2 + 0.26}
                    fontSize={r.w < 1.5 ? 0.19 : 0.24}
                    fill={isLand ? '#2d4418' : '#4a453e'}
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    {r.dim}
                  </text>
                )}
              </>
            )}
          </g>
        );
      })}

      {/* Open gaps, doors, and glazing lines */}
      {layout.openings.map((o, i) => {
        const alongX = o.axis === 'x';
        const x1 = alongX ? o.from : o.pos;
        const y1 = alongX ? o.pos : o.from;
        const x2 = alongX ? o.to : o.pos;
        const y2 = alongX ? o.pos : o.to;
        if (o.kind === 'open') {
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="#f4f1ea"
              strokeWidth={0.18}
            />
          );
        }
        if (o.kind === 'window' || o.kind === 'slide') {
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="#5b8ca8"
              strokeWidth={0.11}
            />
          );
        }
        return (
          <line
            key={i}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={o.kind === 'main' ? '#7c4e24' : '#f4f1ea'}
            strokeWidth={o.kind === 'main' ? 0.18 : 0.15}
          />
        );
      })}

      {/* Main Entry Arrow matching brochure */}
      {mainDoor && layout.entrySide === 'w' && (
        <polygon
          points={`${mainDoor.pos - 0.55},${(mainDoor.from + mainDoor.to) / 2 - 0.2} ${mainDoor.pos - 0.55},${(mainDoor.from + mainDoor.to) / 2 + 0.2} ${mainDoor.pos - 0.22},${(mainDoor.from + mainDoor.to) / 2}`}
          fill="#111"
        />
      )}
      {mainDoor && layout.entrySide === 'e' && (
        <polygon
          points={`${mainDoor.pos + 0.55},${(mainDoor.from + mainDoor.to) / 2 - 0.2} ${mainDoor.pos + 0.55},${(mainDoor.from + mainDoor.to) / 2 + 0.2} ${mainDoor.pos + 0.22},${(mainDoor.from + mainDoor.to) / 2}`}
          fill="#111"
        />
      )}
    </svg>
  );
}
