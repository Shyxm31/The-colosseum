/*export type UnitType = '1 BHK' | '2 BHK' | '3 BHK';
export type Filter = 'All' | UnitType;
export type Light = 'day' | 'golden' | 'night';
export type CamMode = 'orbit' | 'tour' | 'fpv';
export type Status = 'Available' | 'Reserved' | 'Sold';
export interface Room { id: string; name: string; x: number; y: number; w: number; h: number; video?: string }
export interface Unit { id: string; floor: number; slot: number; type: UnitType; name: string; sqft: number; facing: string; price: number; status: Status; rooms: Room[] }

export const COLORS: Record<UnitType, string> = { '1 BHK': '#4fb8a8', '2 BHK': '#6f8fe0', '3 BHK': '#d9a441' };
const r = (id: string, name: string, x: number, y: number, w: number, h: number, video?: string): Room => ({ id, name, x, y, w, h, video });

const one = [r('living','Living & dining',0,0,62,44,'1bhk-living.mp4'), r('bed','Bedroom',62,0,38,44),
  r('kitchen','Kitchenette',0,44,34,26), r('bath','Bathroom',34,44,28,26), r('balcony','Balcony',62,44,38,26)];
const two = [r('living','Living & dining',0,0,50,44,'2bhk-living.mp4'), r('bed1','Master bedroom',50,0,50,32), r('bed2','Bedroom 2',62,32,38,38),
  r('kitchen','Kitchen',0,44,30,26), r('bath','Bathroom',30,44,20,26), r('balcony','Balcony',50,32,12,38)];
const three = [r('living','Grand living',0,0,46,42,'3bhk-living.mp4'), r('master','Master bedroom',46,0,32,32,'3bhk-master-bedroom.mp4'),
  r('bed2','Bedroom 2',78,0,22,32), r('bed3','Bedroom 3',68,32,32,24), r('kitchen','Kitchen',0,42,30,28),
  r('bath','Bathrooms',30,42,16,28), r('dining','Dining',46,32,22,24), r('balcony','Balcony',46,56,54,14,'3bhk-balcony.mp4')];

const specs = [
  { type: '1 BHK' as const, name: 'Compact Studio-Luxe', sqft: 650, facing: 'North-West', rooms: one },
  { type: '2 BHK' as const, name: 'Classic Residence', sqft: 1100, facing: 'North-East', rooms: two },
  { type: '3 BHK' as const, name: 'Grand Corner, West Wing', sqft: 1650, facing: 'South-West', rooms: three },
  { type: '3 BHK' as const, name: 'Royale Corner, East Wing', sqft: 1800, facing: 'South-East', rooms: three },
];
const STATUS: Status[][] = [['Sold','Available','Reserved','Available'], ['Available','Sold','Available','Available'],
  ['Reserved','Available','Available','Sold'], ['Available','Available','Sold','Available'], ['Available','Reserved','Available','Available']];

export const FLOORS = [1, 2, 3, 4, 5];
// Placeholder pricing: ₹9,500 per sq. ft. with a 4% rise per floor
export const UNITS: Unit[] = FLOORS.flatMap(floor => specs.map((s, slot) => ({
  ...s, floor, slot, id: `${floor}0${slot + 1}`, status: STATUS[floor - 1][slot],
  price: Math.round(s.sqft * 9500 * (1 + 0.04 * (floor - 1))),
})));
export const inr = (n: number) => n >= 1e7 ? `₹${(n / 1e7).toFixed(2)} Cr` : `₹${(n / 1e5).toFixed(1)} L`;
*/

// export type UnitType = '1 BHK' | '2 BHK' | '3 BHK';
// export type Status = 'Available' | 'Reserved' | 'Sold';
// export type Filter = 'All' | UnitType;
// export type Light = 'day' | 'golden' | 'night';
// export type CamMode = 'orbit' | 'tour' | 'fpv';

// export interface Room {
//   id: string;
//   name: string;
//   /** Number shown on the circular floor-plan hotspot (e.g. "01") */
//   hotspot: string;
//   /** Position inside the 0-100 SVG floor-plan canvas */
//   x: number; y: number; w: number; h: number;
//   video?: string;
//   /** Drop a rendered room image into public/assets/ and set the filename here */
//   image?: string;
//   subtitle?: string;
// }

// export interface Unit {
//   id: string;
//   floor: number;
//   slot: number;
//   type: UnitType;
//   sqft: number;
//   price: number;
//   status: Status;
//   wing: 'West' | 'Center' | 'East';
//   /** Optional unit preview image in public/assets/ */
//   image?: string;
//   rooms: Room[];
// }

// export const COLORS: Record<UnitType, string> = {
//   '1 BHK': '#7fa8b8',
//   '2 BHK': '#c8a66a',
//   '3 BHK': '#d9b26f',
// };

// export const FLOORS = [1, 2, 3, 4] as const;

// export const inr = (n: number) =>
//   new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

// const makeRooms = (type: UnitType, prefix: string): Room[] => {
//   if (type === '1 BHK') {
//     return [
//       { id: `${prefix}-living`, hotspot: '01', name: 'Living & Dining', subtitle: 'Open balcony frontage', x: 5, y: 5, w: 45, h: 55, video: '1bhk-living.mp4' },
//       { id: `${prefix}-bed`, hotspot: '02', name: 'Master Bedroom', subtitle: 'Floor-to-ceiling glass', x: 52, y: 5, w: 43, h: 55 },
//       { id: `${prefix}-kitchen`, hotspot: '03', name: 'Kitchen & Bath', subtitle: 'Utility alcove', x: 5, y: 62, w: 90, h: 28 },
//     ];
//   }
//   if (type === '2 BHK') {
//     return [
//       { id: `${prefix}-living`, hotspot: '01', name: 'Grand Salon', subtitle: 'Corner terrace view', x: 5, y: 5, w: 42, h: 55, video: '2bhk-living.mp4' },
//       { id: `${prefix}-master`, hotspot: '02', name: 'Master Suite', subtitle: 'En-suite bath & wardrobe', x: 49, y: 5, w: 46, h: 35 },
//       { id: `${prefix}-bed2`, hotspot: '03', name: 'Bedroom 2', subtitle: 'Study nook included', x: 49, y: 42, w: 46, h: 28 },
//       { id: `${prefix}-kitchen`, hotspot: '04', name: 'Kitchen & Dining', subtitle: 'Modular layout', x: 5, y: 62, w: 42, h: 28 },
//     ];
//   }
//   return [
//     { id: `${prefix}-living`, hotspot: '01', name: 'Grand Salon', subtitle: 'Wrap-around balcony', x: 5, y: 5, w: 38, h: 55, video: '3bhk-living.mp4' },
//     { id: `${prefix}-master`, hotspot: '02', name: 'Master Suite', subtitle: 'Walk-in dresser & deck', x: 45, y: 5, w: 50, h: 35, video: '3bhk-master-bedroom.mp4' },
//     { id: `${prefix}-bed2`, hotspot: '03', name: 'Bedroom 2', subtitle: 'Garden facing', x: 45, y: 42, w: 24, h: 28 },
//     { id: `${prefix}-bed3`, hotspot: '04', name: 'Bedroom 3', subtitle: 'Attached bath', x: 71, y: 42, w: 24, h: 28 },
//     { id: `${prefix}-balcony`, hotspot: '05', name: 'Sky Deck', subtitle: 'Panoramic overhang', x: 5, y: 62, w: 90, h: 28, video: '3bhk-balcony.mp4' },
//   ];
// };

// const statuses: Record<string, Status> = {
//   '101': 'Sold', '102': 'Available', '103': 'Available',
//   '201': 'Available', '202': 'Reserved', '203': 'Available',
//   '301': 'Available', '302': 'Available', '303': 'Sold',
//   '401': 'Available', '402': 'Available', '403': 'Reserved',
// };

// export const UNITS: Unit[] = FLOORS.flatMap((floor) => {
//   const base = 10000000 + (floor - 1) * 1200000;
//   return [
//     {
//       id: `${floor}01`,
//       floor,
//       slot: 0,
//       wing: 'West',
//       type: '2 BHK',
//       sqft: 1125,
//       price: base + 1500000,
//       status: statuses[`${floor}01`] ?? 'Available',
//       rooms: makeRooms('2 BHK', `${floor}01`),
//     },
//     {
//       id: `${floor}02`,
//       floor,
//       slot: 1,
//       wing: 'Center',
//       type: '1 BHK',
//       sqft: 646,
//       price: base - 2500000,
//       status: statuses[`${floor}02`] ?? 'Available',
//       rooms: makeRooms('1 BHK', `${floor}02`),
//     },
//     {
//       id: `${floor}03`,
//       floor,
//       slot: 2,
//       wing: 'East',
//       type: '3 BHK',
//       sqft: 1680,
//       price: base + 6500000,
//       status: statuses[`${floor}03`] ?? 'Available',
//       rooms: makeRooms('3 BHK', `${floor}03`),
//     },
//   ];
// });

import type { UnitKey } from './interiors';

export type UnitType = '2 BHK' | '3 BHK' | '4 BHK';
export type Status = 'Available' | 'Reserved' | 'Sold';
export type Filter = 'All' | UnitType;
export type Light = 'day' | 'golden' | 'night';
export type CamMode = 'orbit' | 'tour' | 'fpv';

export interface Room {
  id: string;
  name: string;
  hotspot: string;
  x: number; y: number; w: number; h: number;
  video?: string;
  image?: string;
  subtitle?: string;
}

export interface Unit {
  id: string;
  floor: number;
  /** 0 = West (2 BHK), 1 = Center (3 BHK), 2 = East (4 BHK) — used by Tower.tsx */
  slot: number;
  type: UnitType;
  layoutKey?: UnitKey;
  sqft: number;
  price: number;
  status: Status;
  wing: 'West' | 'Center' | 'East';
  image?: string;
  rooms: Room[];
}

export const COLORS: Record<UnitType, string> = {
  '2 BHK': '#c8b496',
  '3 BHK': '#d9b26f',
  '4 BHK': '#e6d2a8',
};

export const FLOORS = [1, 2, 3, 4] as const;

export const inr = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

const rooms2BHK = (p: string): Room[] => [
  { id: `${p}-living`, hotspot: '01', name: 'Living / Dining', subtitle: '18\'6" × 10\'6"', x: 4, y: 12, w: 46, h: 36, video: '2bhk-living.mp4' },
  { id: `${p}-kitchen`, hotspot: '02', name: 'Kitchen + Dry Yard', subtitle: '9\'0" × 8\'0"', x: 52, y: 12, w: 44, h: 24 },
  { id: `${p}-balc`, hotspot: '03', name: 'Balcony / Garden', subtitle: '4\'6" × 7\'6"', x: 52, y: 38, w: 44, h: 20 },
  { id: `${p}-bed`, hotspot: '04', name: 'Bedroom', subtitle: '11\'0" × 10\'6"', x: 4, y: 50, w: 46, h: 24 },
  { id: `${p}-master`, hotspot: '05', name: 'M. Bedroom', subtitle: '12\'0" × 10\'6"', x: 52, y: 60, w: 44, h: 32 },
];

const rooms3BHK = (p: string): Room[] => [
  { id: `${p}-living`, hotspot: '01', name: 'Living Area', subtitle: '19\'0" × 11\'0"', x: 4, y: 10, w: 48, h: 36, video: '3bhk-living.mp4' },
  { id: `${p}-kitchen`, hotspot: '02', name: 'Kitchen & Dining', subtitle: '8\'0" × 9\'0"', x: 54, y: 10, w: 42, h: 28 },
  { id: `${p}-master`, hotspot: '03', name: 'M. Bedroom', subtitle: '13\'0" × 11\'0"', x: 4, y: 48, w: 48, h: 40, video: '3bhk-master-bedroom.mp4' },
  { id: `${p}-bed2`, hotspot: '04', name: 'Bedroom 2', subtitle: '11\'0" × 12\'6"', x: 54, y: 40, w: 42, h: 24 },
  { id: `${p}-bed3`, hotspot: '05', name: 'Bedroom 3 & Deck', subtitle: '11\'0" × 10\'0"', x: 54, y: 66, w: 42, h: 22, video: '3bhk-balcony.mp4' },
];

const rooms4BHK = (p: string): Room[] => [
  { id: `${p}-living`, hotspot: '01', name: 'Living & Dining', subtitle: '12\'0" × 16\'10"', x: 34, y: 10, w: 34, h: 44, video: '3bhk-living.mp4' },
  { id: `${p}-balc`, hotspot: '02', name: 'Balcony / Garden', subtitle: '14\'9" × 5\'0"', x: 34, y: 56, w: 34, h: 32, video: '3bhk-balcony.mp4' },
  { id: `${p}-kitchen`, hotspot: '03', name: 'Kitchen & Puja', subtitle: '8\'6" × 10\'0"', x: 70, y: 10, w: 26, h: 44 },
  { id: `${p}-master`, hotspot: '04', name: 'M. Bedroom + Dresser', subtitle: '14\'0" × 11\'0"', x: 4, y: 10, w: 28, h: 38, video: '3bhk-master-bedroom.mp4' },
  { id: `${p}-beds`, hotspot: '05', name: '3 Additional Bedrooms', subtitle: '11\'–12\' suites', x: 4, y: 50, w: 28, h: 38 },
];

const statuses: Record<string, Status> = {
  '101': 'Available', '102': 'Reserved', '103': 'Available',
  '201': 'Sold', '202': 'Available', '203': 'Available',
  '301': 'Available', '302': 'Available', '303': 'Reserved',
  '401': 'Available', '402': 'Sold', '403': 'Available',
};

export const UNITS: Unit[] = FLOORS.flatMap((floor) => {
  const step = (floor - 1) * 1500000;
  return [
    {
      id: `${floor}01`,
      floor,
      slot: 0,
      wing: 'West',
      type: '2 BHK',
      layoutKey: '2bhk',
      sqft: 1124,
      price: 12500000 + step,
      status: statuses[`${floor}01`] ?? 'Available',
      rooms: rooms2BHK(`${floor}01`),
    },
    {
      id: `${floor}02`,
      floor,
      slot: 1,
      wing: 'Center',
      type: '3 BHK',
      layoutKey: '3bhk-s',
      sqft: 1130,
      price: 15800000 + step,
      status: statuses[`${floor}02`] ?? 'Available',
      rooms: rooms3BHK(`${floor}02`),
    },
    {
      id: `${floor}03`,
      floor,
      slot: 2,
      wing: 'East',
      type: '4 BHK',
      layoutKey: '4bhk',
      sqft: 1928,
      price: 24500000 + step,
      status: statuses[`${floor}03`] ?? 'Available',
      rooms: rooms4BHK(`${floor}03`),
    },
  ];
});