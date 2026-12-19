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
    summary: '4 BHK · Twin rotunda level',
    featuredUnitKey: '4bhk',
    badge: 'Twin Rotunda Level',
  },
  {
    id: 'sky',
    name: 'Sky floors',
    rangeLabel: '19–23',
    floors: [23, 22, 21, 20, 19],
    summary: '3 BHK L T4 · 1,394 sq ft',
    featuredUnitKey: '3bhk-l-t4',
  },
  {
    id: 'mid',
    name: 'Typical floors',
    rangeLabel: '2–18',
    floors: [18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2],
    summary: '3 BHK S · 1,130 sq ft',
    featuredUnitKey: '3bhk-s',
  },
  {
    id: 'garden',
    name: 'Garden units',
    rangeLabel: '1',
    floors: [1],
    summary: 'Private landscaped lawn',
    featuredUnitKey: '2bhk',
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
  { key: '4bhk', label: '4 BHK Crown', shortLabel: '4 BHK', rera: '1,603 sq ft', tierName: 'Crown residence', priceLabel: '₹2.45 Cr*' },
  { key: '3bhk-l-t4', label: '3 BHK L T4', shortLabel: '3 BHK L', rera: '1,394 sq ft', tierName: 'Sky residence', priceLabel: '₹1.98 Cr*' },
  { key: '3bhk-s', label: '3 BHK S', shortLabel: '3 BHK S', rera: '1,130 sq ft', tierName: 'Typical residence', priceLabel: '₹1.58 Cr*' },
  { key: '2bhk', label: '2 BHK S Garden', shortLabel: '2 BHK', rera: '1,124 sq ft', tierName: 'Garden residence', priceLabel: '₹1.25 Cr*' },
];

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
  if (floor === 1) return 'Garden unit · 2–4 BHK';
  if (floor === 27) return 'Crown residence · 4 BHK';
  if (floor >= 24) return '4 BHK · 1,603 sq ft';
  if (REFUGE_FLOORS.has(floor)) return 'Refuge floor · 4 & 3 BHK L';
  if (floor >= 19) return '3 BHK L T4 · 1,394 sq ft';
  if (floor === 16 || floor === 17) return 'Plan 16–17 · 4 & 3 BHK';
  return '4 BHK & 3 BHK L T3';
}

export function floorDetailLine(floor: number): string {
  if (floor === 27) return 'Twin rotunda · 1,603 sq ft';
  if (floor === 1) return 'Private lawn · 1,928 sq ft';
  if (REFUGE_FLOORS.has(floor)) return 'Refuge deck · Tower E';
  if (floor >= 24) return 'Crown level · 4 BHK';
  if (floor >= 19) return 'Hill views · 1,394 sq ft';
  return 'Tower E · North Hinjawadi';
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
