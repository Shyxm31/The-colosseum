'use client';

import * as THREE from 'three';
import { useContext, useMemo } from 'react';
import type { ReactElement } from 'react';
import {
  CEIL,
  type InteriorLayout,
  type InteriorRoom,
  type LightingMode,
  type Opening,
  type RoomKind,
  type Side,
} from '@/data/interiors';
import { B, LightCtx, type V3 } from './Furniture';
import { M } from './materials';

const T = 0.12; // wall thickness

/* ---------------------------------------------------------------- procedural textures (client only) */
function canvasTex(
  draw: (g: CanvasRenderingContext2D, s: number) => void,
  size = 256,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  if (!g) return null;
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const makeRng = (seed = 11) => {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
};

const marbleTex = () =>
  canvasTex((g, s) => {
    const r = makeRng(42);
    g.fillStyle = '#f2efe9';
    g.fillRect(0, 0, s, s);
    // subtle large-format tile grid
    const n = 2;
    const t = s / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const shade = 238 + Math.floor(r() * 8);
        g.fillStyle = `rgb(${shade},${shade - 2},${shade - 6})`;
        g.fillRect(i * t, j * t, t, t);
      }
    }
    // delicate diagonal grey-gold marble veins
    for (let v = 0; v < 22; v++) {
      g.strokeStyle =
        v % 3 === 0 ? 'rgba(176,162,138,0.22)' : 'rgba(155,152,146,0.24)';
      g.lineWidth = 0.8 + r() * 2.2;
      g.beginPath();
      let x = r() * s;
      let y = r() * s;
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        x += (r() - 0.15) * 95;
        y += (r() - 0.35) * 75;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    g.strokeStyle = 'rgba(175,168,156,0.45)';
    g.lineWidth = 2;
    for (let i = 0; i <= n; i++) {
      g.beginPath();
      g.moveTo(i * t, 0);
      g.lineTo(i * t, s);
      g.stroke();
      g.beginPath();
      g.moveTo(0, i * t);
      g.lineTo(s, i * t);
      g.stroke();
    }
  });

const deckTex = () =>
  canvasTex((g, s) => {
    const r = makeRng(23);
    const rows = 10;
    const h = s / rows;
    for (let i = 0; i < rows; i++) {
      const l = 42 + r() * 8;
      g.fillStyle = `hsl(${29 + r() * 4},${34 + r() * 6}%,${l}%)`;
      g.fillRect(0, i * h, s, h - 3);
      g.strokeStyle = 'rgba(55,34,18,0.18)';
      for (let k = 0; k < 4; k++) {
        const y = i * h + 6 + r() * (h - 12);
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(s, y + (r() - 0.5) * 4);
        g.stroke();
      }
      g.fillStyle = 'rgba(35,22,12,0.55)';
      g.fillRect(0, i * h + h - 3, s, 3);
    }
  });

const grassTex = () =>
  canvasTex((g, s) => {
    const r = makeRng(77);
    g.fillStyle = '#759a50';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 1600; i++) {
      const x = r() * s;
      const y = r() * s;
      const shade = r();
      g.fillStyle =
        shade < 0.35
          ? 'rgba(92,126,56,0.45)'
          : shade < 0.7
            ? 'rgba(130,164,84,0.38)'
            : 'rgba(104,142,64,0.4)';
      g.fillRect(x, y, 2 + r() * 6, 2 + r() * 8);
    }
  });

const tileTex = (base: string, grout: string, n = 2) =>
  canvasTex((g, s) => {
    const r = makeRng(19);
    const t = s / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const k = r() * 10 - 5;
        g.fillStyle = base;
        g.fillRect(i * t, j * t, t, t);
        g.fillStyle = `rgba(${k > 0 ? '255,255,255' : '0,0,0'},${Math.abs(k) / 90})`;
        g.fillRect(i * t, j * t, t, t);
      }
    }
    g.fillStyle = grout;
    for (let i = 0; i <= n; i++) {
      g.fillRect(i * t - 2, 0, 4, s);
      g.fillRect(0, i * t - 2, s, 4);
    }
  });

const WALL: Record<RoomKind, THREE.Material> = {
  living: new THREE.MeshStandardMaterial({ color: '#ede8de', roughness: 0.92 }),
  dining: new THREE.MeshStandardMaterial({ color: '#ece5d8', roughness: 0.92 }),
  bedroom: new THREE.MeshStandardMaterial({ color: '#e6dfd3', roughness: 0.92 }),
  kitchen: new THREE.MeshStandardMaterial({ color: '#f2f0ea', roughness: 0.88 }),
  bath: new THREE.MeshStandardMaterial({ color: '#dce1e2', roughness: 0.35 }),
  powder: new THREE.MeshStandardMaterial({ color: '#e2ded6', roughness: 0.42 }),
  dresser: new THREE.MeshStandardMaterial({ color: '#e6dfd2', roughness: 0.9 }),
  puja: new THREE.MeshStandardMaterial({ color: '#e8dcc6', roughness: 0.88 }),
  foyer: new THREE.MeshStandardMaterial({ color: '#e9e3d8', roughness: 0.92 }),
  utility: new THREE.MeshStandardMaterial({ color: '#e4e7e7', roughness: 0.82 }),
  balcony: new THREE.MeshStandardMaterial({ color: '#cbc6bd', roughness: 0.95 }),
  landscape: new THREE.MeshStandardMaterial({ color: '#b4afa5', roughness: 0.95 }),
  odu: new THREE.MeshStandardMaterial({ color: '#c4bfb6', roughness: 0.9 }),
};

/* ---------------------------------------------------------------- walls with openings */
const OPEN: Record<Opening['kind'], [number, number]> = {
  door: [0, 2.1],
  main: [0, 2.15],
  window: [0.85, 2.25],
  slide: [0, 2.45],
  open: [0, CEIL],
};

interface Seg {
  s0: number;
  s1: number;
  y0: number;
  y1: number;
}

function cut(a: number, b: number, ops: Opening[]): Seg[] {
  const out: Seg[] = [];
  let cur = a;
  [...ops]
    .sort((p, q) => p.from - q.from)
    .forEach((o) => {
      const f = Math.max(a, o.from);
      const t = Math.min(b, o.to);
      if (t - f < 0.05) return;
      if (f > cur) out.push({ s0: cur, s1: f, y0: 0, y1: CEIL });
      const [sill, top] = OPEN[o.kind];
      if (sill > 0) out.push({ s0: f, s1: t, y0: 0, y1: sill });
      if (top < CEIL) out.push({ s0: f, s1: t, y0: top, y1: CEIL });
      cur = t;
    });
  if (cur < b) out.push({ s0: cur, s1: b, y0: 0, y1: CEIL });
  return out;
}

type Edge = ['x' | 'z', number, number, number, 1 | -1];

function Walls({ layout }: { layout: InteriorLayout }) {
  const items: ReactElement[] = [];
  let k = 0;
  for (const r of layout.rooms) {
    if (r.kind === 'balcony' || r.kind === 'landscape' || r.kind === 'odu') continue;
    const edges: Edge[] = [
      ['x', r.z, r.x, r.x + r.w, 1],
      ['x', r.z + r.d, r.x, r.x + r.w, -1],
      ['z', r.x, r.z, r.z + r.d, 1],
      ['z', r.x + r.w, r.z, r.z + r.d, -1],
    ];
    for (const [axis, line, a, b, dir] of edges) {
      const ops = layout.openings.filter(
        (o) => o.axis === axis && Math.abs(o.pos - line) < 0.02,
      );
      for (const g of cut(a, b, ops)) {
        const len = g.s1 - g.s0;
        const h = g.y1 - g.y0;
        const mid = (g.s0 + g.s1) / 2;
        const cy = (g.y0 + g.y1) / 2;
        const off = line + (dir * T) / 2;
        const p: V3 = axis === 'x' ? [mid, cy, off] : [off, cy, mid];
        const s: V3 = axis === 'x' ? [len, h, T] : [T, h, len];
        items.push(<B key={k++} p={p} s={s} m={WALL[r.kind]} />);
        if (g.y0 === 0 && g.y1 > 0.3) {
          const ps: V3 = axis === 'x' ? [mid, 0.045, off] : [off, 0.045, mid];
          const ss: V3 = axis === 'x' ? [len, 0.09, T + 0.02] : [T + 0.02, 0.09, len];
          items.push(<B key={k++} p={ps} s={ss} m={M.skirt} c={false} />);
        }
      }
    }
  }
  return <group>{items}</group>;
}

/* ---------------------------------------------------------------- windows, sliding doors, main door (x & z axes) */
function Glazing({ layout }: { layout: InteriorLayout }) {
  return (
    <group>
      {layout.openings.map((o, i) => {
        if (o.kind === 'door' || o.kind === 'open') return null;
        const len = o.to - o.from;
        const mid = (o.from + o.to) / 2;
        const [sill, top] = OPEN[o.kind];
        const h = top - sill;
        const cy = sill + h / 2;
        const alongX = o.axis === 'x';
        const pos: V3 = alongX ? [mid, 0, o.pos] : [o.pos, 0, mid];
        const rotY = alongX ? 0 : Math.PI / 2;

        if (o.kind === 'main') {
          return (
            <group key={i} position={pos} rotation={[0, rotY, 0]}>
              <B p={[0, 1.075, 0]} s={[len - 0.02, 2.15, 0.06]} m={M.doorWood} />
              <B p={[len / 2 - 0.14, 1.0, 0.05]} s={[0.025, 0.28, 0.03]} m={M.brass} c={false} />
              <B p={[len / 2 - 0.14, 1.0, -0.05]} s={[0.025, 0.28, 0.03]} m={M.brass} c={false} />
              {/* doorframe trim */}
              <B p={[-len / 2 + 0.025, 1.075, 0]} s={[0.05, 2.15, 0.16]} m={M.woodDark} />
              <B p={[len / 2 - 0.025, 1.075, 0]} s={[0.05, 2.15, 0.16]} m={M.woodDark} />
              <B p={[0, 2.15, 0]} s={[len, 0.05, 0.16]} m={M.woodDark} />
            </group>
          );
        }

        const slide = o.kind === 'slide';
        return (
          <group key={i} position={pos} rotation={[0, rotY, 0]}>
            {slide ? (
              <>
                <B p={[-len / 4, cy, -0.02]} s={[len / 2, h, 0.012]} m={M.glass} c={false} />
                <B p={[len / 4, cy, 0.02]} s={[len / 2, h, 0.012]} m={M.glass} c={false} />
                <B p={[0, cy, 0]} s={[0.05, h, 0.08]} m={M.steelDark} />
                <B p={[-0.07, 1.05, 0.05]} s={[0.02, 0.3, 0.02]} m={M.steel} c={false} />
              </>
            ) : (
              <>
                <B p={[0, cy, 0]} s={[len, h, 0.012]} m={M.glass} c={false} />
                <B p={[0, cy, 0]} s={[0.04, h, 0.06]} m={M.steelDark} />
              </>
            )}
            <B p={[0, sill + 0.025, 0]} s={[len, 0.05, 0.09]} m={M.steelDark} />
            <B p={[0, top - 0.025, 0]} s={[len, 0.05, 0.09]} m={M.steelDark} />
            <B p={[-len / 2 + 0.025, cy, 0]} s={[0.05, h, 0.09]} m={M.steelDark} />
            <B p={[len / 2 - 0.025, cy, 0]} s={[0.05, h, 0.09]} m={M.steelDark} />
            {o.curtain && (
              <group>
                <B p={[0, 1.3, 0.16]} s={[len + 0.3, 2.5, 0.01]} m={M.sheer} c={false} />
                <B p={[0, 2.56, 0.18]} s={[len + 0.55, 0.025, 0.025]} m={M.brass} c={false} />
                <B p={[-len / 2 - 0.1, 1.3, 0.18]} s={[0.32, 2.5, 0.06]} m={M.curtain} />
                <B p={[len / 2 + 0.1, 1.3, 0.18]} s={[0.32, 2.5, 0.06]} m={M.curtain} />
              </group>
            )}
          </group>
        );
      })}
    </group>
  );
}

/* ---------------------------------------------------------------- balcony railings & landscape border */
function Railing({ room }: { room: InteriorRoom }) {
  const sides: Side[] = room.railSides ?? ['n'];
  if (!sides.length) return null;
  const { x, z, w, d } = room;
  const map: Record<Side, { p: V3; len: number; alongX: boolean }> = {
    n: { p: [x + w / 2, 0, z], len: w, alongX: true },
    s: { p: [x + w / 2, 0, z + d], len: w, alongX: true },
    w: { p: [x, 0, z + d / 2], len: d, alongX: false },
    e: { p: [x + w, 0, z + d / 2], len: d, alongX: false },
  };
  return (
    <group>
      {sides.map((side) => {
        const r = map[side];
        const posts = Math.max(2, Math.ceil(r.len / 1.2) + 1);
        const sz = (h: number, t: number): V3 => (r.alongX ? [r.len, h, t] : [t, h, r.len]);
        return (
          <group key={side}>
            <B p={[r.p[0], 0.55, r.p[2]]} s={sz(0.9, 0.02)} m={M.railGlass} c={false} />
            <B p={[r.p[0], 1.06, r.p[2]]} s={sz(0.04, 0.06)} m={M.steelDark} />
            <B p={[r.p[0], 0.06, r.p[2]]} s={sz(0.12, 0.14)} m={M.concrete} />
            {Array.from({ length: posts }, (_, j) => {
              const t = -r.len / 2 + (r.len * j) / (posts - 1);
              const pp: V3 = r.alongX
                ? [r.p[0] + t, 0.55, r.p[2]]
                : [r.p[0], 0.55, r.p[2] + t];
              return <B key={j} p={pp} s={[0.05, 1.05, 0.05]} m={M.steelDark} />;
            })}
          </group>
        );
      })}
    </group>
  );
}

/* ---------------------------------------------------------------- cached procedural textures (client only) */
let _cachedFloorTex: {
  marble: THREE.CanvasTexture | null;
  deck: THREE.CanvasTexture | null;
  grass: THREE.CanvasTexture | null;
  kTile: THREE.CanvasTexture | null;
  bTile: THREE.CanvasTexture | null;
} | null = null;

function getSharedFloorTextures() {
  if (!_cachedFloorTex) {
    _cachedFloorTex = {
      marble: marbleTex(),
      deck: deckTex(),
      grass: grassTex(),
      kTile: tileTex('#dcdad4', 'rgba(120,116,108,0.55)'),
      bTile: tileTex('#b9b6b0', 'rgba(72,70,66,0.55)'),
    };
  }
  return _cachedFloorTex;
}

/* ---------------------------------------------------------------- floors */
function Floors({ layout }: { layout: InteriorLayout }) {
  const mats = useMemo(() => {
    const { marble, deck, grass, kTile, bTile } = getSharedFloorTextures();
    const make = (
      t: THREE.CanvasTexture | null,
      w: number,
      d: number,
      tileM: number,
      rough: number,
      color: string,
    ) => {
      const m = new THREE.MeshStandardMaterial({
        color: t ? '#ffffff' : color,
        roughness: rough,
      });
      if (t) {
        m.map = t.clone();
        m.map.repeat.set(Math.max(1, w / tileM), Math.max(1, d / tileM));
        m.map.needsUpdate = true;
      }
      return m;
    };
    return layout.rooms.map((r) => {
      switch (r.kind) {
        case 'kitchen':
        case 'utility':
          return make(kTile, r.w, r.d, 0.8, 0.18, '#dcdad4');
        case 'bath':
        case 'powder':
          return make(bTile, r.w, r.d, 0.6, 0.18, '#b9b6b0');
        case 'balcony':
          return make(deck, r.w, r.d, 0.9, 0.65, '#9c7b58');
        case 'landscape':
          return make(grass, r.w, r.d, 1.8, 0.96, '#759a50');
        case 'odu':
          return new THREE.MeshStandardMaterial({ color: '#d0cdc7', roughness: 0.9 });
        default:
          return make(marble, r.w, r.d, 1.6, 0.16, '#f2efe9');
      }
    });
  }, [layout]);

  return (
    <group>
      {layout.rooms.map((r, i) => (
        <mesh
          key={r.id}
          position={[r.x + r.w / 2, r.kind === 'landscape' ? -0.02 : -0.04, r.z + r.d / 2]}
          receiveShadow
          material={mats[i]}
        >
          <boxGeometry args={[r.w, r.kind === 'landscape' ? 0.06 : 0.08, r.d]} />
        </mesh>
      ))}
    </group>
  );
}

/* ---------------------------------------------------------------- ceilings */
function CeilingLights({ room }: { room: InteriorRoom }) {
  const lv = useContext(LightCtx);
  const nx = Math.max(1, Math.round(room.w / 1.9));
  const nz = Math.max(1, Math.round(room.d / 1.9));
  const spots: V3[] = [];
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      spots.push([
        room.x + ((i + 0.5) * room.w) / nx,
        CEIL - 0.008,
        room.z + ((j + 0.5) * room.d) / nz,
      ]);
    }
  }
  return (
    <group>
      {spots.map((p, i) => (
        <mesh key={i} position={p} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.09, 20]} />
          <meshStandardMaterial
            color="#fff3dc"
            emissive="#ffd9a0"
            emissiveIntensity={0.15 + lv * 3.2}
          />
        </mesh>
      ))}
    </group>
  );
}

function Ceilings({
  layout,
  visible,
  enablePointLights = true,
}: {
  layout: InteriorLayout;
  visible: boolean;
  enablePointLights?: boolean;
}) {
  const lv = useContext(LightCtx);
  return (
    <group>
      {layout.rooms.map((r) => {
        if (r.kind === 'balcony' || r.kind === 'landscape' || r.kind === 'odu') return null;
        return (
          <group key={r.id}>
            <group visible={visible}>
              <B
                p={[r.x + r.w / 2, CEIL + 0.05, r.z + r.d / 2]}
                s={[r.w, 0.1, r.d]}
                m={M.ceiling}
                c={false}
              />
              <CeilingLights room={r} />
            </group>
            {enablePointLights && lv > 0.05 && (
              <pointLight
                position={[r.x + r.w / 2, CEIL - 0.45, r.z + r.d / 2]}
                color="#ffcf94"
                intensity={lv * (6 + r.w * r.d * 0.9)}
                decay={2}
              />
            )}
          </group>
        );
      })}
      {layout.rooms
        .filter((r) => r.kind === 'balcony')
        .map((r) => (
          <group key={r.id} visible={visible}>
            <B
              p={[r.x + r.w / 2, CEIL + 0.05, r.z + r.d / 2]}
              s={[r.w, 0.1, r.d]}
              m={M.ceiling}
              c={false}
            />
          </group>
        ))}
    </group>
  );
}

/* ---------------------------------------------------------------- outdoor backdrop */
function Backdrop({ layout, mode }: { layout: InteriorLayout; mode: LightingMode }) {
  const lv = mode === 'night' ? 1 : 0;
  const { tex, emi } = useMemo(() => {
    const r = makeRng(31);
    const t = canvasTex((g, s) => {
      g.fillStyle = '#7f8a94';
      g.fillRect(0, 0, s, s);
      g.fillStyle = '#56626c';
      for (let i = 0; i < 16; i++)
        for (let j = 0; j < 24; j++) g.fillRect(i * 32 + 6, j * 21 + 5, 20, 12);
    }, 512);
    const e = canvasTex((g, s) => {
      g.fillStyle = '#000';
      g.fillRect(0, 0, s, s);
      for (let i = 0; i < 16; i++)
        for (let j = 0; j < 24; j++)
          if (r() < 0.35) {
            g.fillStyle = r() < 0.8 ? '#ffd58a' : '#bfe0ff';
            g.fillRect(i * 32 + 6, j * 21 + 5, 20, 12);
          }
    }, 512);
    return { tex: t, emi: e };
  }, []);
  const city = useMemo(() => {
    const r = makeRng(53);
    const list: Array<{ p: V3; s: V3 }> = [];
    for (let i = 0; i < 42; i++) {
      const w = 12 + r() * 22;
      const h = 40 + r() * 90;
      const x = -90 + r() * (layout.w + 180);
      const z = -45 - r() * 170;
      list.push({ p: [x, h / 2 - 45, z], s: [w, h, w] });
    }
    return list;
  }, [layout.w]);
  const trees = useMemo(() => {
    const r = makeRng(61);
    const list: V3[] = [];
    for (let i = 0; i < 65; i++) list.push([-70 + r() * (layout.w + 140), -41, -12 - r() * 60]);
    return list;
  }, [layout.w]);
  const cw = layout.w / 2;
  return (
    <group>
      <mesh position={[cw, -45, -60]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[700, 500]} />
        <meshStandardMaterial color="#58744a" roughness={1} />
      </mesh>
      {trees.map((p, i) => (
        <group key={i} position={p}>
          <mesh position={[0, 1.8, 0]}>
            <coneGeometry args={[2.2, 6, 7]} />
            <meshStandardMaterial color="#35603a" roughness={1} />
          </mesh>
        </group>
      ))}
      {city.map((b, i) => (
        <mesh key={i} position={b.p}>
          <boxGeometry args={b.s} />
          <meshStandardMaterial
            color="#ffffff"
            map={tex ?? undefined}
            emissive="#ffffff"
            emissiveMap={emi ?? undefined}
            emissiveIntensity={lv * 1.4}
            roughness={0.9}
          />
        </mesh>
      ))}
    </group>
  );
}

export function Shell({
  layout,
  mode,
  ceilingVisible,
  showBackdrop = true,
  showRoomLights = true,
}: {
  layout: InteriorLayout;
  mode: LightingMode;
  ceilingVisible: boolean;
  showBackdrop?: boolean;
  showRoomLights?: boolean;
}) {
  return (
    <group>
      <Floors layout={layout} />
      <Walls layout={layout} />
      <Glazing layout={layout} />
      {(ceilingVisible || showRoomLights) && (
        <Ceilings
          layout={layout}
          visible={ceilingVisible}
          enablePointLights={showRoomLights}
        />
      )}
      {layout.rooms
        .filter((r) => r.kind === 'balcony')
        .map((r) => (
          <Railing key={r.id} room={r} />
        ))}
      {showBackdrop && <Backdrop layout={layout} mode={mode} />}
    </group>
  );
}
