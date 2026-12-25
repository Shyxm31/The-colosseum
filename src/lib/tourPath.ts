import * as THREE from 'three';
import { CEIL, INTERIORS, type InteriorRoom } from '@/data/interiors';
import { PLAN_SCALE, type FloorFlat } from '@/data/project';
import { flatRoomWorldPos } from '@/components/InBuildingFloorPlan';

export interface TourKeyframe {
  id: string;
  label: string;
  pos: THREE.Vector3;
  look: THREE.Vector3;
}

/** Smooth continuous path ordering inside any Tower E flat layout */
const ROOM_TOUR_ORDER: InteriorRoom['kind'][] = [
  'foyer',
  'living',
  'balcony',
  'dining',
  'kitchen',
  'bedroom',
  'dresser',
  'bath',
];

function orderRoomsForWalkthrough(rooms: InteriorRoom[]): InteriorRoom[] {
  const usable = rooms.filter(
    (r) =>
      r.nav !== false &&
      r.kind !== 'odu' &&
      r.kind !== 'landscape' &&
      r.kind !== 'utility' &&
      r.kind !== 'powder',
  );

  // Deduplicate tiny adjacent rooms, keep living, balconies, dining, kitchen & main bedrooms
  const living = usable.filter((r) => r.kind === 'living');
  const balcony = usable.filter((r) => r.kind === 'balcony').slice(0, 1);
  const dining = usable.filter((r) => r.kind === 'dining').slice(0, 1);
  const kitchen = usable.filter((r) => r.kind === 'kitchen').slice(0, 1);
  const bedrooms = usable.filter((r) => r.kind === 'bedroom');
  const master = bedrooms.find((b) => b.id === 'master');
  const otherBeds = bedrooms.filter((b) => b.id !== 'master').slice(0, 2);

  const curated: InteriorRoom[] = [];
  if (living[0]) curated.push(living[0]);
  if (balcony[0]) curated.push(balcony[0]);
  if (dining[0]) curated.push(dining[0]);
  if (kitchen[0]) curated.push(kitchen[0]);
  if (master) curated.push(master);
  for (const b of otherBeds) curated.push(b);

  if (curated.length >= 2) return curated;

  return usable
    .sort((a, b) => {
      const ai = ROOM_TOUR_ORDER.indexOf(a.kind);
      const bi = ROOM_TOUR_ORDER.indexOf(b.kind);
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    })
    .slice(0, 6);
}

/**
 * Builds a butter-smooth centripetal Catmull-Rom walkthrough entering a specific apartment
 * from an elevated foyer approach, dipping intimately close to the furnished rooms,
 * sweeping across Living -> Balcony -> Dining -> Kitchen -> Bedrooms, and finishing with
 * a crisp showcase pullback angle.
 */
export function buildFlatTourRig(
  flat: FloorFlat,
  floorBaseY: number,
): {
  posCurve: THREE.CatmullRomCurve3;
  lookCurve: THREE.CatmullRomCurve3;
  stops: { t: number; id: string; label: string }[];
  totalDurationSec: number;
} {
  const layout = INTERIORS[flat.unitKey];
  const rooms = orderRoomsForWalkthrough(layout.rooms);
  const flatTopY = floorBaseY + CEIL * PLAN_SCALE;
  const sideSign = flat.mirrorX ? -1 : 1;

  const frames: TourKeyframe[] = [];

  // 1. Graceful entry approach from outside/above the apartment corridor edge
  const firstRoomPos = rooms[0]
    ? new THREE.Vector3(...flatRoomWorldPos(flat, rooms[0], floorBaseY, 1.3))
    : new THREE.Vector3(flat.x, floorBaseY + 0.4, flat.z);

  frames.push({
    id: '__entry__',
    label: 'Entering Flat',
    pos: new THREE.Vector3(
      flat.x - sideSign * 2.1,
      flatTopY + 3.4,
      flat.z + 3.3,
    ),
    look: new THREE.Vector3(firstRoomPos.x, floorBaseY + 0.35, firstRoomPos.z),
  });

  // 2. Smooth close-up Steadicam sweep dipping right into each room
  rooms.forEach((rm, idx) => {
    const [rx, ry, rz] = flatRoomWorldPos(flat, rm, floorBaseY, 1.25);
    // Offset camera slightly back & raised so cutaway walls never block sightline
    const angle = idx * 0.85 + (flat.mirrorX ? Math.PI : 0);
    const orbitR = rm.kind === 'balcony' ? 1.55 : rm.kind === 'living' ? 1.85 : 1.5;
    const camH = rm.kind === 'balcony' ? 1.38 : rm.kind === 'living' ? 1.65 : 1.55;
    const camPos = new THREE.Vector3(
      rx + Math.sin(angle) * orbitR,
      floorBaseY + camH,
      rz + Math.cos(angle) * orbitR,
    );
    const look = new THREE.Vector3(rx, ry, rz);
    frames.push({
      id: rm.id,
      label: rm.label,
      pos: camPos,
      look,
    });
  });

  // 3. Final elevated showcase hero angle over the whole apartment
  frames.push({
    id: '__overview__',
    label: 'Full Layout',
    pos: new THREE.Vector3(
      flat.x + sideSign * 1.65,
      flatTopY + 3.9,
      flat.z + 3.6,
    ),
    look: new THREE.Vector3(flat.x, floorBaseY + 0.25, flat.z),
  });

  const posCurve = new THREE.CatmullRomCurve3(
    frames.map((f) => f.pos),
    false,
    'centripetal',
    0.5,
  );
  const lookCurve = new THREE.CatmullRomCurve3(
    frames.map((f) => f.look),
    false,
    'centripetal',
    0.5,
  );

  const stops = frames.map((f, i) => ({
    t: frames.length > 1 ? i / (frames.length - 1) : 0,
    id: f.id,
    label: f.label,
  }));

  // ~3.6s per room waypoint for a calm, luxury-film pace
  return {
    posCurve,
    lookCurve,
    stops,
    totalDurationSec: Math.max(14, frames.length * 3.4),
  };
}

/** Smooth continuous aerial orbit curve gliding around ALL flats on a sliced Tower E floor */
export function buildFloorOverviewCurve(floorBaseY: number): {
  posCurve: THREE.CatmullRomCurve3;
  lookCurve: THREE.CatmullRomCurve3;
  totalDurationSec: number;
} {
  const cz = 2.55; // exact scaled Tower E floor center Z
  const pts: THREE.Vector3[] = [];
  const looks: THREE.Vector3[] = [];
  const count = 8;
  const rx = 13.0;
  const rz = 12.0;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + 0.25;
    pts.push(
      new THREE.Vector3(
        Math.sin(a) * rx,
        floorBaseY + 9.2 + Math.sin(a * 2) * 1.1,
        cz + Math.cos(a) * rz,
      ),
    );
    looks.push(
      new THREE.Vector3(
        Math.sin(a + 0.5) * 0.8,
        floorBaseY + 0.25,
        cz + Math.cos(a + 0.5) * 0.5,
      ),
    );
  }
  return {
    posCurve: new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.5),
    lookCurve: new THREE.CatmullRomCurve3(looks, true, 'centripetal', 0.5),
    totalDurationSec: 26,
  };
}
