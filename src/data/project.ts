import type { UnitKey } from './interiors';

export const PROJECT = {
  brand: 'CODENAME COLOSSEUM',
  shortTitle: 'THE COLOSSEUM',
  subtitle: 'TOWER E · 27 FLOORS · 105 ACRES',
  developers: 'Krisala × Hiranandani Communities',
  location: 'North Hinjawadi, Darumbre, Pune',
  phone: '+91 74 1041 4141',
  website: 'www.krisalahiranandani.com',
  connectivity: [
    { time: '20 min', label: 'Mumbai–Pune Expressway' },
    { time: '35 min', label: 'Pune Railway Station' },
    { time: '50 min', label: 'Pune Airport' },
    { time: '70 min', label: 'Navi Mumbai Airport' },
    { time: '100 min', label: 'South Mumbai' },
  ],
  specs: [
    'Vitrified Tile Flooring (800 × 1600 mm)',
    'Granite Kitchen Platform · SS Sink & Drain Board',
    'Duravit / Kohler Sanitary Ware · Grohe CP Fittings',
    'Glass Shower Partition in Master Bath',
    'Veneer Main Door with Digital Lock',
    'UPVC Windows & Sliding Doors with Mosquito Mesh',
  ],
  groundAmenities: [
    'Maze Garden',
    'Walking & Jogging Track',
    'Art Grove',
    'Saanjh Court',
    'Multi-Play Court',
    'Adventure Kids’ Play Area',
    'Bonfire Court',
    'Garden Pavilion',
    'Senior Citizen Court',
    'Amphitheatre',
  ],
  podiumAmenities: [
    'Lap Pool & Pool Deck',
    'Jacuzzi & Water Deck',
    'Kids’ Pool',
    'Sunset & Sunrise Viewing Decks',
    'Yoga Deck & Circular Retreat',
    'Pickleball Court',
    'Mini Golf & Skating Ring',
    'Butterfly & Botanical Gardens',
    'Reflexology Pathway',
    'Amphitheatre with Stage',
    'Pet Park & Cocoon Pods',
    'Event & Multipurpose Lawns',
  ],
  clubhouseAmenities: [
    'Entrance Lobby',
    'Multipurpose Hall & Buffet',
    'Business Centre',
    'Guest Suites 1 & 2',
    'Mini Theatre',
    'Gymnasium',
    'Yoga & Zumba Studio',
    'Indoor Games & Gaming Zone',
    'Library & Reading Lounge',
    'Spa & Salon',
    'Badminton & Squash Courts',
    'Crèche / Child Care Centre',
  ],
};

export type AppTab = 'residences' | 'crown' | 'arrival';
export type Availability = 'Available' | 'Reserved' | 'Sold';

export interface FloorTier {
  id: string;
  name: string;
  rangeLabel: string;
  floors: number[];
  summary: string;
  featuredUnitKey: UnitKey;
  badge?: string;
}

export const TOTAL_FLOORS = 27;
export const REFUGE_FLOORS = new Set([3, 8, 13, 18, 23]);

export const FLOOR_TIERS: FloorTier[] = [
  {
    id: 'crown',
    name: 'Crown residences',
    rangeLabel: '24–27',
    floors: [27, 26, 25, 24],
    summary: '4 flats · 4 & 3 BHK L T3',
    featuredUnitKey: '4bhk-std',
    badge: 'Twin Rotunda Level',
  },
  {
    id: 'sky',
    name: 'Sky floors',
    rangeLabel: '19–23',
    floors: [23, 22, 21, 20, 19],
    summary: '4 flats · Hill views',
    featuredUnitKey: '4bhk-std',
  },
  {
    id: 'mid',
    name: 'Typical floors',
    rangeLabel: '2–18',
    floors: [18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2],
    summary: '3–4 flats · Refuge & 16–17',
    featuredUnitKey: '4bhk-std',
  },
  {
    id: 'garden',
    name: 'Garden units',
    rangeLabel: '1',
    floors: [1],
    summary: '2 flats · 4 BHK lawn',
    featuredUnitKey: '4bhk',
    badge: 'Landscape Lawn',
  },
];

export const UNIT_CATALOG: {
  key: UnitKey;
  label: string;
  shortLabel: string;
  rera: string;
  tierName: string;
  priceLabel: string;
}[] = [
  { key: '4bhk-std', label: '4 BHK', shortLabel: '4 BHK', rera: '1,603 sq ft', tierName: 'Tower E · Wing', priceLabel: '₹2.45 Cr*' },
  { key: '3bhk-l-t3', label: '3 BHK L T3', shortLabel: '3 BHK L T3', rera: '1,331 sq ft', tierName: 'South wing', priceLabel: '₹1.89 Cr*' },
  { key: '3bhk-l-t4', label: '3 BHK L T4', shortLabel: '3 BHK L T4', rera: '1,394 sq ft', tierName: 'Refuge level', priceLabel: '₹1.98 Cr*' },
  { key: '4bhk', label: '4 BHK Garden', shortLabel: '4 BHK Garden', rera: '1,928 sq ft', tierName: 'Garden level', priceLabel: '₹2.85 Cr*' },
];

export type TowerPlanKind = 'garden' | 'typical' | 'mid-fire' | 'refuge';

export interface FloorFlat {
  /** e.g. "2701", "101", "2303" */
  id: string;
  /** Short suffix e.g. "01" */
  unitNo: string;
  wing: 'West Wing' | 'East Wing' | 'South-West Wing' | 'South-East Wing';
  unitKey: UnitKey;
  label: string;
  rera: string;
  status: Availability;
  /** World-unit center position relative to Tower E shaft center */
  x: number;
  z: number;
  /** Mirror horizontally so East/SE flats face inward toward the central core & passage */
  mirrorX?: boolean;
  /** Optional 90°/180° Y rotation (radians) */
  rotY?: number;
}

export interface TowerFloorPlan {
  floor: number;
  kind: TowerPlanKind;
  planTitle: string;
  subtitle: string;
  flats: FloorFlat[];
  hasRefugeDeck: boolean;
  hasFireTank: boolean;
  hasLobbyVoid: boolean;
}

/** Metres-to-world scale so all 4 Tower E flats sit cleanly on the real Tower E building footprint */
export const PLAN_SCALE = 0.255;

function flatStatus(floor: number, unitNo: string): Availability {
  const seed = floor * 7 + Number(unitNo);
  if (floor === 27 && (unitNo === '01' || unitNo === '02')) return 'Available';
  if (seed % 9 === 0) return 'Sold';
  if (seed % 5 === 0) return 'Reserved';
  return 'Available';
}

/**
 * Exact official Tower E multi-apartment floor plan for any floor (1–27),
 * directly derived from the Internal Training Docket PDF (pages 33–36):
 *  - Floor 1 (p. 33): 2 × 4 BHK Garden Units (101, 102) + double-height lobby void
 *  - Floors 16 & 17 (p. 35): 2 × 4 BHK (X01, X02) + 1 × 3 BHK L T3 (X04) + Fire Tank Bay
 *  - Floors 3, 8, 13, 18, 23 (p. 36): 3 BHK L T4 (X01) + Refuge Deck + 4 BHK (X02) + 2 × 3 BHK L T3 (X03, X04)
 *  - Typical Floors (p. 34: 2, 4–7, 9–12, 14–15, 19–22, 24–27): 2 × 4 BHK (X01, X02) + 2 × 3 BHK L T3 (X03, X04)
 */
export function getTowerFloorPlan(floor: number): TowerFloorPlan {
  if (floor === 1) {
    return {
      floor,
      kind: 'garden',
      planTitle: 'Tower E · 1st Floor Plan',
      subtitle: '2 Garden Residences · Private Landscape Lawns',
      hasRefugeDeck: false,
      hasFireTank: false,
      hasLobbyVoid: true,
      flats: [
        {
          id: '101',
          unitNo: '01',
          wing: 'West Wing',
          unitKey: '4bhk',
          label: '4 BHK Garden',
          rera: '1,928 sq ft',
          status: flatStatus(1, '01'),
          x: -3.72,
          z: -1.15,
        },
        {
          id: '102',
          unitNo: '02',
          wing: 'East Wing',
          unitKey: '4bhk',
          label: '4 BHK Garden',
          rera: '1,928 sq ft',
          status: flatStatus(1, '02'),
          x: 3.72,
          z: -1.15,
          mirrorX: true,
        },
      ],
    };
  }

  if (floor === 16 || floor === 17) {
    return {
      floor,
      kind: 'mid-fire',
      planTitle: `Tower E · ${floor}th Floor Plan`,
      subtitle: '3 Residences · Fire Tank Bay (South-West)',
      hasRefugeDeck: false,
      hasFireTank: true,
      hasLobbyVoid: false,
      flats: [
        {
          id: `${floor}01`,
          unitNo: '01',
          wing: 'West Wing',
          unitKey: '4bhk-std',
          label: '4 BHK',
          rera: '1,603 sq ft',
          status: flatStatus(floor, '01'),
          x: -3.72,
          z: -1.15,
        },
        {
          id: `${floor}02`,
          unitNo: '02',
          wing: 'East Wing',
          unitKey: '4bhk-std',
          label: '4 BHK',
          rera: '1,603 sq ft',
          status: flatStatus(floor, '02'),
          x: 3.72,
          z: -1.15,
          mirrorX: true,
        },
        {
          id: `${floor}04`,
          unitNo: '04',
          wing: 'South-East Wing',
          unitKey: '3bhk-l-t3',
          label: '3 BHK L T3',
          rera: '1,331 sq ft',
          status: flatStatus(floor, '04'),
          x: 1.72,
          z: 2.38,
          mirrorX: true,
        },
      ],
    };
  }

  if (REFUGE_FLOORS.has(floor)) {
    return {
      floor,
      kind: 'refuge',
      planTitle: `Tower E · Refuge Floor (${floor})`,
      subtitle: '4 Residences · Dedicated Refuge Deck (NW)',
      hasRefugeDeck: true,
      hasFireTank: false,
      hasLobbyVoid: false,
      flats: [
        {
          id: `${floor}01`,
          unitNo: '01',
          wing: 'West Wing',
          unitKey: '3bhk-l-t4',
          label: '3 BHK L T4',
          rera: '1,394 sq ft',
          status: flatStatus(floor, '01'),
          x: -3.88,
          z: -1.15,
        },
        {
          id: `${floor}02`,
          unitNo: '02',
          wing: 'East Wing',
          unitKey: '4bhk-std',
          label: '4 BHK',
          rera: '1,603 sq ft',
          status: flatStatus(floor, '02'),
          x: 3.72,
          z: -1.15,
          mirrorX: true,
        },
        {
          id: `${floor}03`,
          unitNo: '03',
          wing: 'South-West Wing',
          unitKey: '3bhk-l-t3',
          label: '3 BHK L T3',
          rera: '1,331 sq ft',
          status: flatStatus(floor, '03'),
          x: -1.72,
          z: 2.38,
        },
        {
          id: `${floor}04`,
          unitNo: '04',
          wing: 'South-East Wing',
          unitKey: '3bhk-l-t3',
          label: '3 BHK L T3',
          rera: '1,331 sq ft',
          status: flatStatus(floor, '04'),
          x: 1.72,
          z: 2.38,
          mirrorX: true,
        },
      ],
    };
  }

  return {
    floor,
    kind: 'typical',
    planTitle: `Tower E · Floor ${floor} Plan`,
    subtitle: '4 Residences · 2 × 4 BHK · 2 × 3 BHK L T3',
    hasRefugeDeck: false,
    hasFireTank: false,
    hasLobbyVoid: false,
    flats: [
      {
        id: `${floor}01`,
        unitNo: '01',
        wing: 'West Wing',
        unitKey: '4bhk-std',
        label: '4 BHK',
        rera: '1,603 sq ft',
        status: flatStatus(floor, '01'),
        x: -3.72,
        z: -1.15,
      },
      {
        id: `${floor}02`,
        unitNo: '02',
        wing: 'East Wing',
        unitKey: '4bhk-std',
        label: '4 BHK',
        rera: '1,603 sq ft',
        status: flatStatus(floor, '02'),
        x: 3.72,
        z: -1.15,
        mirrorX: true,
      },
      {
        id: `${floor}03`,
        unitNo: '03',
        wing: 'South-West Wing',
        unitKey: '3bhk-l-t3',
        label: '3 BHK L T3',
        rera: '1,331 sq ft',
        status: flatStatus(floor, '03'),
        x: -1.72,
        z: 2.38,
      },
      {
        id: `${floor}04`,
        unitNo: '04',
        wing: 'South-East Wing',
        unitKey: '3bhk-l-t3',
        label: '3 BHK L T3',
        rera: '1,331 sq ft',
        status: flatStatus(floor, '04'),
        x: 1.72,
        z: 2.38,
        mirrorX: true,
      },
    ],
  };
}

export function floorStatus(floor: number): Availability {
  if (floor === 26 || floor === 21 || floor === 15 || floor === 9 || floor === 4) return 'Reserved';
  if (floor === 24 || floor === 19 || floor === 12 || floor === 6) return 'Sold';
  return 'Available';
}

export function floorTierFor(floor: number): FloorTier {
  return (
    FLOOR_TIERS.find((t) => t.floors.includes(floor)) ?? FLOOR_TIERS[0]
  );
}

export function floorSummary(floor: number): string {
  if (floor === 1) return '2 flats · 4 BHK Garden';
  if (floor === 16 || floor === 17) return '3 flats · Fire tank';
  if (REFUGE_FLOORS.has(floor)) return '4 flats · Refuge deck';
  if (floor === 27) return '4 flats · Crown level';
  return '4 flats · 4 & 3 BHK';
}

export function floorDetailLine(floor: number): string {
  if (floor === 1) return '2 × 4 BHK Garden (1,928 sq ft)';
  if (floor === 16 || floor === 17) return '2 × 4 BHK · 1 × 3 BHK L T3';
  if (REFUGE_FLOORS.has(floor)) return 'Refuge deck · 4 & 3 BHK L';
  if (floor === 27) return 'Twin rotunda · 4 apartments';
  return '2 × 4 BHK · 2 × 3 BHK L T3';
}

export function floorTitle(floor: number): string {
  if (floor === 27) return 'Crown residence';
  if (floor >= 24) return 'Crown floor';
  if (floor >= 19) return 'Sky residence';
  if (floor === 1) return 'Garden residence';
  return 'Typical residence';
}

export interface ArrivalStop {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  description: string;
  marker: [number, number, number];
  camPos: [number, number, number];
  camTarget: [number, number, number];
  highlights: string[];
}

export const ARRIVAL_STOPS: ArrivalStop[] = [
  {
    id: 'entrance',
    number: '1',
    title: 'Grand entrance',
    subtitle: 'Colonnaded retail boulevard',
    description:
      'A double-height classical stone podium with illuminated retail arcades, restaurants, and a ceremonial arrival court inspired by Roman architecture.',
    marker: [0, 3.2, 8.6],
    camPos: [-2.5, 7.2, 31.5],
    camTarget: [0, 3.4, 2.0],
    highlights: ['Retail Arcade', 'Double-Height Lobby', 'Drop-Off Plaza'],
  },
  {
    id: 'podium',
    number: '2',
    title: 'Podium deck',
    subtitle: 'Elevated resort amenities',
    description:
      'Over 25 curated podium-level experiences — lap pool, jacuzzi, sunset viewing deck, pickleball court, yoga deck, and butterfly gardens.',
    marker: [10.8, 5.4, 4.8],
    camPos: [21, 12.2, 19],
    camTarget: [2.5, 4.0, 1.5],
    highlights: ['Lap Pool & Jacuzzi', 'Sunset Viewing Deck', 'Amphitheatre'],
  },
  {
    id: 'landscape',
    number: '3',
    title: 'Reflecting lawn',
    subtitle: '105-acre township greens',
    description:
      'Framed by native greenery, water features, jogging tracks, and serene garden pavilions under TERI-guided sustainability across North Hinjawadi.',
    marker: [-10.5, 1.8, 8.8],
    camPos: [-19, 7.6, 20.5],
    camTarget: [-3.5, 2.6, 2.5],
    highlights: ['Maze Garden', 'Bonfire Court', 'Clubhouse Spa'],
  },
];
