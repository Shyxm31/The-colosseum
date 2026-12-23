'use client';

import { INTERIORS, type RoomKind, type UnitKey } from '@/data/interiors';
import { getTowerFloorPlan } from '@/data/project';

const FILL: Record<RoomKind, string> = {
  living: '#e8dfd1',
  dining: '#e5dac9',
  bedroom: '#d8cfc2',
  foyer: '#c8bfb2',
  puja: '#d4be96',
  dresser: '#c7bfb2',
  kitchen: '#b8b3aa',
  utility: '#9e9a92',
  bath: '#8f9396',
  powder: '#9a9e9f',
  balcony: '#9c7d5a',
  landscape: '#536e42',
  odu: '#686a6e',
};

/** Crisp miniature architectural cutaway thumbnail highlighting an optional room */
export function MiniPlanThumb({
  unitKey,
  highlightRoomId,
  className = '',
}: {
  unitKey: UnitKey;
  highlightRoomId?: string;
  className?: string;
}) {
  const layout = INTERIORS[unitKey];
  const pad = 0.7;
  const vb = `${-pad} ${-pad} ${layout.w + pad * 2} ${layout.d + pad * 2}`;

  return (
    <svg
      viewBox={vb}
      className={className}
      aria-hidden="true"
    >
      <rect
        x={-pad}
        y={-pad}
        width={layout.w + pad * 2}
        height={layout.d + pad * 2}
        fill="#1e2228"
      />
      {/* Subtle architectural outer plinth shadow */}
      <rect
        x={-0.18}
        y={-0.18}
        width={layout.w + 0.36}
        height={layout.d + 0.36}
        rx={0.2}
        fill="#111419"
        stroke="rgba(255,255,255,0.12)"
        strokeWidth={0.12}
      />
      {layout.rooms.map((r) => {
        const isHi = highlightRoomId === r.id;
        return (
          <rect
            key={r.id}
            x={r.x + 0.04}
            y={r.z + 0.04}
            width={Math.max(0.1, r.w - 0.08)}
            height={Math.max(0.1, r.d - 0.08)}
            fill={isHi ? '#f2cf8b' : highlightRoomId ? FILL[r.kind] : FILL[r.kind]}
            opacity={highlightRoomId && !isHi ? 0.42 : 0.94}
            stroke={isHi ? '#ffffff' : '#2f2c27'}
            strokeWidth={isHi ? 0.16 : 0.1}
          />
        );
      })}
    </svg>
  );
}

/** Multi-apartment official Tower E floor plate thumbnail (matching PDF pages 33–36!) */
export function TowerFloorPlanThumb({
  floor,
  activeFlatId,
  className = '',
}: {
  floor: number;
  activeFlatId?: string | null;
  className?: string;
}) {
  const plan = getTowerFloorPlan(floor);

  return (
    <svg viewBox="-6.2 -3.4 12.4 7.7" className={className} aria-hidden="true">
      <rect x="-6.2" y="-3.4" width="12.4" height="7.7" fill="#171b22" />

      {/* Central Twin Staircases + 4-Lift Core + 1.70m Passage */}
      <rect x="-1.95" y="-2.5" width="3.9" height="1.5" rx="0.08" fill="#2c323c" stroke="rgba(255,255,255,0.22)" strokeWidth="0.05" />
      <rect x="-1.75" y="-2.3" width="0.9" height="1.1" fill="#3a414d" />
      <rect x="-0.45" y="-2.3" width="0.9" height="1.1" fill="#242932" stroke="rgba(255,255,255,0.16)" strokeWidth="0.04" />
      <rect x="0.85" y="-2.3" width="0.9" height="1.1" fill="#3a414d" />

      {/* 1.70m Horizontal Passage */}
      <rect x="-2.15" y="-0.92" width="4.3" height="0.58" fill="#464b54" />
      {/* 4 Lifts Bank */}
      <rect x="-1.6" y="-0.28" width="1.25" height="0.72" fill="#2e343e" stroke="rgba(255,255,255,0.18)" strokeWidth="0.04" />
      <rect x="0.35" y="-0.28" width="1.25" height="0.72" fill="#2e343e" stroke="rgba(255,255,255,0.18)" strokeWidth="0.04" />

      {/* Special Zones */}
      {plan.hasRefugeDeck && (
        <g>
          <rect x="-3.15" y="-2.5" width="1.1" height="1.45" fill="#405147" stroke="#7ee0a8" strokeWidth="0.06" strokeDasharray="0.16 0.1" />
          <text x="-2.6" y="-1.72" fontSize="0.28" fill="#7ee0a8" textAnchor="middle" fontWeight="600">REF</text>
        </g>
      )}
      {plan.hasFireTank && (
        <g>
          <rect x="-3.15" y="0.95" width="2.8" height="2.7" rx="0.08" fill="#352f2c" stroke="#f3c669" strokeWidth="0.06" strokeDasharray="0.16 0.1" />
          <text x="-1.75" y="2.35" fontSize="0.32" fill="#f3c669" textAnchor="middle" fontWeight="600">FIRE TANK</text>
        </g>
      )}
      {plan.hasLobbyVoid && (
        <rect x="-2.8" y="0.8" width="5.6" height="2.4" rx="0.08" fill="#232830" stroke="rgba(255,255,255,0.12)" strokeWidth="0.05" strokeDasharray="0.16 0.12" />
      )}

      {/* Render Every Apartment on this Floor */}
      {plan.flats.map((flat) => {
        const isNorth = flat.z < 0;
        const w = isNorth ? (flat.unitKey === '3bhk-l-t4' ? 2.55 : 3.45) : 2.95;
        const h = isNorth ? 3.35 : 2.9;
        const rx = flat.x - w / 2;
        const ry = flat.z - h / 2;
        const isSel = activeFlatId === flat.id;
        const fill = isSel
          ? '#f0cf8e'
          : flat.status === 'Sold'
            ? '#524444'
            : flat.status === 'Reserved'
              ? '#5a503a'
              : '#dfd6c7';
        const txtCol = isSel || flat.status === 'Available' ? '#14181f' : '#ffffff';

        return (
          <g key={flat.id}>
            <rect
              x={rx}
              y={ry}
              width={w}
              height={h}
              rx="0.1"
              fill={fill}
              stroke={isSel ? '#ffffff' : '#2a2e35'}
              strokeWidth={isSel ? 0.11 : 0.06}
            />
            <text
              x={flat.x}
              y={flat.z - 0.12}
              fontSize="0.46"
              fontWeight="700"
              fill={txtCol}
              textAnchor="middle"
              dominantBaseline="central"
            >
              {flat.id}
            </text>
            <text
              x={flat.x}
              y={flat.z + 0.38}
              fontSize="0.3"
              fontWeight="500"
              fill={txtCol}
              opacity="0.8"
              textAnchor="middle"
              dominantBaseline="central"
            >
              {flat.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** Crisp custom architectural thumbnails for the 3 Arrival dock cards (no watermarked assets) */
export function ArrivalCardArt({ stopId }: { stopId: string }) {
  if (stopId === 'entrance') {
    return (
      <svg viewBox="0 0 120 72" className="h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id="entSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2f3f58" />
            <stop offset="65%" stopColor="#c78359" />
            <stop offset="100%" stopColor="#e8bf8a" />
          </linearGradient>
        </defs>
        <rect width="120" height="72" fill="url(#entSky)" />
        {/* Towers silhouette */}
        <rect x="28" y="8" width="64" height="44" fill="#c7b69e" opacity="0.55" />
        {/* Retail colonnade podium */}
        <rect x="8" y="42" width="104" height="22" fill="#d8c8b0" />
        {[14, 29, 44, 59, 74, 89].map((x) => (
          <rect key={x} x={x} y="48" width="11" height="14" fill="#ffd187" opacity="0.88" />
        ))}
        {/* Canopy */}
        <rect x="42" y="44" width="36" height="4" fill="#23262d" />
        {/* Road */}
        <rect y="64" width="120" height="8" fill="#1d222a" />
      </svg>
    );
  }

  if (stopId === 'podium') {
    return (
      <svg viewBox="0 0 120 72" className="h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id="podSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2c415e" />
            <stop offset="100%" stopColor="#d99a6c" />
          </linearGradient>
          <linearGradient id="pool" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#2a7f96" />
            <stop offset="100%" stopColor="#5dc3d6" />
          </linearGradient>
        </defs>
        <rect width="120" height="72" fill="url(#podSky)" />
        <ellipse cx="60" cy="60" rx="68" ry="20" fill="#32472d" />
        <polygon points="12,50 108,50 96,66 24,66" fill="#d2c3ac" />
        <polygon points="24,53 96,53 88,63 32,63" fill="url(#pool)" />
        <circle cx="18" cy="44" r="9" fill="#3f5b35" />
        <circle cx="102" cy="44" r="10" fill="#37512e" />
        <rect x="46" y="10" width="28" height="36" fill="#d8c8b0" opacity="0.8" />
        <ellipse cx="60" cy="10" rx="11" ry="4" fill="#e6d6bc" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 120 72" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="landSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2a3a52" />
          <stop offset="60%" stopColor="#b07c5c" />
          <stop offset="100%" stopColor="#e5bf93" />
        </linearGradient>
      </defs>
      <rect width="120" height="72" fill="url(#landSky)" />
      {/* Hills */}
      <ellipse cx="28" cy="46" rx="45" ry="18" fill="#3e4b3c" />
      <ellipse cx="94" cy="48" rx="48" ry="16" fill="#334031" />
      {/* Foreground greens */}
      <rect y="48" width="120" height="24" fill="#2c3c27" />
      {/* Reflecting water strip */}
      <polygon points="20,56 100,56 108,68 12,68" fill="#3f7385" opacity="0.72" />
      {/* Misty horizon glow */}
      <rect y="44" width="120" height="7" fill="#f0cca2" opacity="0.22" />
      <circle cx="22" cy="48" r="8" fill="#283d25" />
      <circle cx="96" cy="47" r="9" fill="#243822" />
    </svg>
  );
}
