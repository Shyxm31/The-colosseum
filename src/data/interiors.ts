/**
 * Exact architectural floor plans for The Colosseum (Tower E).
 * Units are metres. +x runs East (right on plan), +z runs South (down on plan).
 * Every coordinate is >= 0 so balconies, ODU shafts, and landscape garden areas
 * sit cleanly inside the layout bounding box [0, w] x [0, d].
 *
 * Single source of truth used by:
 *  - InteriorScene / Shell / Furniture (full 3D walkthrough & top-down dollhouse)
 *  - FloorPlate3D (interactive architectural 3D floor plate)
 *  - FloorPlanSVG (proportional 2D architectural floor plan)
 */
export type LightingMode = 'day' | 'golden' | 'night';
export type UnitKey = '2bhk' | '3bhk-s' | '3bhk-l-t3' | '3bhk-l-t4' | '4bhk-std' | '4bhk';
export type RoomKind =
  | 'living'
  | 'dining'
  | 'kitchen'
  | 'bedroom'
  | 'bath'
  | 'powder'
  | 'dresser'
  | 'puja'
  | 'balcony'
  | 'foyer'
  | 'utility'
  | 'landscape'
  | 'odu';
export type Side = 'n' | 'e' | 's' | 'w';
export type OpeningKind = 'door' | 'window' | 'slide' | 'main' | 'open';
export type SlotKind = 'cab' | 'sink' | 'hob' | 'micro' | 'prep' | 'fridge';
export type ZoneSet =
  | 'living'
  | 'dining'
  | 'bed'
  | 'wardrobe'
  | 'desk'
  | 'dresser'
  | 'tv'
  | 'kitchen'
  | 'bath'
  | 'powder'
  | 'puja'
  | 'balcony'
  | 'utility'
  | 'garden'
  | 'odu';

export const CEIL = 2.9;

export interface InteriorRoom {
  id: string;
  label: string;
  kind: RoomKind;
  x: number;
  z: number;
  w: number;
  d: number;
  /** Architectural dimension label from brochure, e.g. 12'0" × 10'6" */
  dim?: string;
  /** false = not listed in the room bar (passages, auxiliary landscape strips, ODUs) */
  nav?: boolean;
  /** Which edges of a balcony receive glass railings (defaults to exterior open edges) */
  railSides?: Side[];
  /** optional custom camera for the room bar */
  cam?: { from: [number, number, number]; to: [number, number, number] };
}

/** A gap in a wall. axis 'x' = wall runs along x at z = pos; axis 'z' = wall runs along z at x = pos. */
export interface Opening {
  kind: OpeningKind;
  axis: 'x' | 'z';
  pos: number;
  from: number;
  to: number;
  curtain?: boolean;
}

export interface Slot {
  k: SlotKind;
  w: number;
}

export interface ZoneOpts {
  ell?: boolean;
  facing?: boolean;
  seats?: number;
  king?: boolean;
  slots?: Slot[];
  armchairs?: number;
}

/**
 * A furniture piece or group placed against a wall. `side` is the wall the piece's back touches.
 * (x, z, w, d) is the world rectangle it occupies.
 */
export interface Zone {
  set: ZoneSet;
  x: number;
  z: number;
  w: number;
  d: number;
  side: Side;
  opts?: ZoneOpts;
}

export interface InteriorLayout {
  key: UnitKey;
  name: string;
  subtitle: string;
  sqft: number;
  reraCarpet: string;
  entrySide: Side;
  w: number;
  d: number;
  mirror?: boolean;
  rooms: InteriorRoom[];
  openings: Opening[];
  zones: Zone[];
}

const R = (
  id: string,
  label: string,
  kind: RoomKind,
  x: number,
  z: number,
  w: number,
  d: number,
  opts?: { dim?: string; nav?: boolean; railSides?: Side[]; cam?: InteriorRoom['cam'] },
): InteriorRoom => ({
  id,
  label,
  kind,
  x,
  z,
  w,
  d,
  dim: opts?.dim,
  nav: opts?.nav ?? true,
  railSides: opts?.railSides,
  cam: opts?.cam,
});

const O = (
  kind: OpeningKind,
  axis: 'x' | 'z',
  pos: number,
  from: number,
  to: number,
  curtain = false,
): Opening => ({ kind, axis, pos, from, to, curtain });

const Z = (
  set: ZoneSet,
  x: number,
  z: number,
  w: number,
  d: number,
  side: Side,
  opts?: ZoneOpts,
): Zone => ({ set, x, z, w, d, side, opts });

const S = (k: SlotKind, w: number): Slot => ({ k, w });

/* ============================================================================
 * 1. 2 BHK S Garden Unit — RERA Carpet Area : 1124 Sq.ft.
 *    Entry on West (Foyer), Kitchen + Dry Yard on North, Living/Dining center,
 *    2 Bedrooms stacked South-East, 2 Toilets West, Balcony + Landscape East.
 * ============================================================================ */
const twoBhkSGarden: InteriorLayout = {
  key: '2bhk',
  name: '2 BHK S Garden Unit',
  subtitle: 'Garden Residence · West Wing',
  sqft: 1124,
  reraCarpet: '1124 Sq.ft.',
  entrySide: 'w',
  w: 9.5,
  d: 12.1,
  rooms: [
    R('foyer', 'Foyer', 'foyer', 0.75, 0.83, 1.05, 1.62, { dim: '3\'5" × 5\'4"', nav: false }),
    R('kitchen', 'Kitchen', 'kitchen', 1.8, 0.0, 2.75, 2.45, { dim: '9\'0" × 8\'0"' }),
    R('dryyard', 'Dry Yard', 'utility', 4.55, 0.0, 0.92, 2.45, { dim: '3\'0" × 8\'0"' }),
    R('living', 'Living / Dining', 'living', 0.0, 2.45, 5.63, 3.2, { dim: '18\'6" × 10\'6"' }),
    R('odu_balc', 'ODU', 'odu', 5.63, 2.45, 1.37, 0.92, { nav: false }),
    R('balcony', 'Balcony', 'balcony', 5.63, 3.37, 1.37, 2.28, {
      dim: '4\'6" × 7\'6"',
      railSides: [],
      cam: { from: [4.1, 1.65, 4.5], to: [7.6, 1.1, 4.5] },
    }),
    R('toilet_common', 'Common Toilet', 'bath', 0.0, 5.65, 1.9, 1.52, { dim: '6\'3" × 5\'0"' }),
    R('odu_toilet', 'ODU', 'odu', 0.0, 7.17, 0.38, 2.45, { nav: false }),
    R('toilet_master', 'Master Toilet', 'bath', 0.38, 7.17, 1.52, 2.45, { dim: '5\'0" × 8\'0"' }),
    R('passage', 'Passage', 'foyer', 1.9, 5.65, 1.25, 3.2, { nav: false }),
    R('bedroom', 'Bedroom', 'bedroom', 3.15, 5.65, 3.35, 3.2, { dim: '11\'0" × 10\'6"' }),
    R('wardrobe_niche', 'Wardrobe Niche', 'dresser', 1.3, 9.62, 0.6, 2.43, { dim: '2\'0" × 8\'5"', nav: false }),
    R('master', 'M. Bedroom', 'bedroom', 1.9, 8.85, 3.65, 3.2, { dim: '12\'0" × 10\'6"' }),
    R('landscape', 'Landscape Area', 'landscape', 7.0, 3.37, 2.5, 8.68, {
      cam: { from: [8.25, 2.1, 11.2], to: [7.5, 0.9, 5.0] },
    }),
    R('landscape_bed', 'Landscape', 'landscape', 6.5, 5.65, 0.5, 3.2, { nav: false }),
    R('landscape_mb', 'Landscape', 'landscape', 5.55, 8.85, 1.45, 3.2, { nav: false }),
  ],
  openings: [
    // Main entry on West wall of foyer
    O('main', 'z', 0.75, 1.18, 2.08),
    // Foyer open to Living/Dining
    O('open', 'x', 2.45, 0.85, 1.72),
    // Kitchen open to Living/Dining & Dry Yard
    O('open', 'x', 2.45, 2.05, 4.3),
    O('open', 'z', 4.55, 0.72, 1.75),
    // Dry Yard east ventilation window
    O('window', 'z', 5.47, 0.55, 1.9),
    // Living to Balcony sliding glass door
    O('slide', 'z', 5.63, 3.6, 5.35, true),
    // Living/Dining to Passage
    O('open', 'x', 5.65, 1.98, 3.07),
    // Common Toilet door onto passage
    O('door', 'z', 1.9, 5.88, 6.66),
    // Master Toilet door onto passage (right before M. Bedroom)
    O('door', 'z', 1.9, 7.98, 8.76),
    // Bedroom door from passage
    O('door', 'z', 3.15, 5.88, 6.73),
    // Bedroom East window overlooking Landscape
    O('window', 'z', 6.5, 6.2, 8.3, true),
    // Passage open into M. Bedroom
    O('open', 'x', 8.85, 1.98, 3.07),
    // Wardrobe niche open to M. Bedroom
    O('open', 'z', 1.9, 9.75, 11.95),
    // M. Bedroom East window overlooking Landscape
    O('window', 'z', 5.55, 9.45, 11.45, true),
  ],
  zones: [
    // Foyer shoe / console cabinet on north wall
    Z('wardrobe', 0.82, 0.86, 0.9, 0.35, 'n'),
    // Kitchen parallel counters: North (fridge + hob) & South (sink)
    Z('kitchen', 1.85, 0.08, 2.65, 0.6, 'n', {
      slots: [S('fridge', 0.78), S('cab', 0.45), S('hob', 0.85), S('prep', 0.57)],
    }),
    Z('kitchen', 2.8, 1.82, 1.68, 0.58, 's', {
      slots: [S('prep', 0.68), S('sink', 1.0)],
    }),
    // Dry Yard washer & utility sink
    Z('utility', 4.6, 0.08, 0.82, 2.28, 'e'),
    // Dining on West half of Living/Dining (4-seat table)
    Z('dining', 0.15, 3.25, 2.1, 2.0, 'n', { seats: 4 }),
    // Living on East half (sofa backing kitchen counter, TV on south wall backing bedroom)
    Z('living', 2.35, 2.55, 3.15, 3.0, 's', { armchairs: 1 }),
    // Balcony seating facing garden
    Z('balcony', 5.68, 3.45, 1.25, 2.1, 'e'),
    // Common Toilet
    Z('bath', 0.08, 5.72, 1.74, 1.38, 'w'),
    // Master Toilet
    Z('bath', 0.45, 7.25, 1.38, 2.3, 'w'),
    // Bedroom (headboard on South wall, wardrobe on West wall, TV on North wall)
    Z('bed', 3.92, 6.65, 2.45, 2.12, 's'),
    Z('wardrobe', 3.22, 6.95, 0.58, 1.8, 'w'),
    // M. Bedroom (headboard on South wall, TV + study desk on North wall, wardrobe in niche)
    Z('bed', 2.85, 9.85, 2.55, 2.12, 's', { king: true }),
    Z('desk', 4.15, 8.95, 1.2, 0.55, 'n'),
    Z('tv', 2.95, 8.92, 1.1, 0.35, 'n'),
    Z('wardrobe', 1.35, 9.7, 0.52, 2.25, 'w'),
    // ODU shafts
    Z('odu', 5.72, 2.55, 1.18, 0.72, 'n'),
    Z('odu', 0.05, 7.35, 0.28, 2.1, 'w'),
    // Garden border accents
    Z('garden', 7.15, 3.55, 2.2, 8.3, 'e'),
  ],
};

/* ============================================================================
 * 2. 3 BHK S Garden Unit — RERA Carpet Area : 1130 Sq.ft.
 *    Entry on Bottom-Left (Foyer), Kitchen + Dry Yard West, Living/Dining South,
 *    3 Bedrooms (NW, M. Bedroom NE, Bed 2 Mid-East), 3 Toilets, 2 Balconies,
 *    Landscape Area running along East side.
 * ============================================================================ */
const threeBhkSGarden: InteriorLayout = {
  key: '3bhk-s',
  name: '3 BHK S Garden Unit',
  subtitle: 'Garden Residence · Center Wing',
  sqft: 1130,
  reraCarpet: '1130 Sq.ft.',
  entrySide: 'w',
  w: 10.9,
  d: 11.4,
  rooms: [
    R('toilet_mb', 'Master Toilet', 'bath', 5.8, 0.0, 2.45, 1.52, { dim: '8\'0" × 5\'0"' }),
    R('odu_mb', 'ODU', 'odu', 8.25, 0.0, 1.05, 1.52, { nav: false }),
    R('bedroom_nw', 'Bedroom 2', 'bedroom', 2.45, 0.45, 3.35, 3.82, { dim: '11\'0" × 12\'6"' }),
    R('master', 'M. Bedroom', 'bedroom', 5.8, 1.52, 3.35, 3.35, { dim: '13\'0" × 11\'0"' }),
    R('odu_mb_balc', 'ODU', 'odu', 9.15, 1.52, 0.92, 1.07, { nav: false }),
    R('balcony_mb', 'Master Balcony', 'balcony', 9.15, 2.59, 0.92, 2.28, {
      dim: '3\'0" × 7\'6"',
      railSides: ['e'],
      cam: { from: [7.6, 1.65, 3.7], to: [10.4, 1.1, 3.7] },
    }),
    R('toilet_nw', 'Toilet 2', 'bath', 2.45, 4.27, 2.45, 1.52, { dim: '8\'0" × 5\'0"' }),
    R('toilet_common', 'Common Toilet', 'bath', 2.45, 5.79, 2.0, 1.52, { dim: '6\'7" × 5\'0"' }),
    R('passage_n', 'Passage', 'foyer', 4.9, 4.27, 0.9, 1.52, { nav: false }),
    R('passage_s', 'Passage', 'foyer', 4.45, 5.79, 1.35, 1.52, { nav: false }),
    R('passage_se', 'Passage', 'foyer', 4.9, 7.31, 0.9, 0.61, { nav: false }),
    R('bed2', 'Bedroom 3', 'bedroom', 5.8, 4.87, 3.35, 3.05, { dim: '11\'0" × 10\'0"' }),
    R('dryyard', 'Dry Yard', 'utility', 0.0, 6.15, 2.45, 0.92, { dim: '8\'0" × 3\'0"' }),
    R('kitchen', 'Kitchen', 'kitchen', 0.0, 7.07, 2.45, 2.75, { dim: '8\'0" × 9\'0"' }),
    R('foyer', 'Foyer', 'foyer', 1.37, 9.82, 1.08, 1.37, { dim: '3\'6" × 4\'6"', nav: false }),
    R('dining', 'Dining', 'dining', 2.45, 7.31, 2.45, 3.88, { dim: '11\'5" × 3\'3"' }),
    R('living', 'Living Area', 'living', 4.9, 7.92, 3.05, 3.27, { dim: '19\'0" × 11\'0"' }),
    R('odu_living', 'ODU', 'odu', 7.95, 7.92, 1.52, 0.82, { nav: false }),
    R('balcony_living', 'Balcony', 'balcony', 7.95, 8.74, 1.52, 2.45, {
      dim: '5\'0" × 8\'0"',
      railSides: [],
      cam: { from: [6.0, 1.65, 9.95], to: [10.2, 1.1, 9.95] },
    }),
    R('landscape', 'Landscape Area', 'landscape', 9.15, 4.87, 1.75, 3.05, {
      cam: { from: [10.0, 2.2, 10.6], to: [9.6, 0.9, 5.2] },
    }),
    R('landscape_s', 'Landscape', 'landscape', 9.47, 7.92, 1.43, 3.27, { nav: false }),
  ],
  openings: [
    // Main entry on West wall of foyer
    O('main', 'z', 1.37, 10.05, 10.95),
    // Foyer open to Dining
    O('open', 'z', 2.45, 9.9, 11.1),
    // Kitchen open to Dining & Dry Yard
    O('open', 'z', 2.45, 7.35, 9.0),
    O('open', 'x', 7.07, 0.85, 1.95),
    // Dry Yard north ventilation window
    O('window', 'x', 6.15, 0.45, 2.0),
    // Dining ↔ Living open archway
    O('open', 'z', 4.9, 8.05, 11.05),
    // Dining ↔ Passage
    O('open', 'x', 7.31, 4.5, 4.88),
    O('open', 'x', 7.31, 4.92, 5.75),
    O('open', 'z', 4.9, 7.35, 7.88),
    O('open', 'x', 7.92, 4.92, 5.75),
    // Passage N ↔ Passage S
    O('open', 'x', 5.79, 4.95, 5.75),
    // Living ↔ Balcony sliding door
    O('slide', 'z', 7.95, 9.0, 10.9, true),
    // Common Toilet door onto passage_s
    O('door', 'z', 4.45, 6.15, 6.9),
    // Bedroom 2 (NW) door onto passage_n & window north
    O('door', 'x', 4.27, 4.96, 5.74),
    O('window', 'x', 0.45, 3.1, 5.1, true),
    // Toilet 2 (attached to Bedroom 2)
    O('door', 'x', 4.27, 3.65, 4.45),
    // Master Bedroom door from passage_n
    O('door', 'z', 5.8, 4.28, 4.85),
    // Master Toilet door from Master Bedroom
    O('door', 'x', 1.52, 6.05, 6.85),
    // Master Bedroom sliding door to Master Balcony
    O('slide', 'z', 9.15, 2.85, 4.55, true),
    // Bedroom 3 (Mid-East) door from passage_s & window onto Landscape
    O('door', 'z', 5.8, 6.1, 6.95),
    O('window', 'z', 9.15, 5.5, 7.35, true),
  ],
  zones: [
    // Kitchen L/parallel layout (west wall sink+hob, fridge SE)
    Z('kitchen', 0.08, 7.15, 0.58, 2.55, 'w', {
      slots: [S('sink', 0.95), S('prep', 0.65), S('hob', 0.95)],
    }),
    Z('kitchen', 1.65, 9.18, 0.72, 0.58, 's', {
      slots: [S('fridge', 0.72)],
    }),
    // Dry Yard
    Z('utility', 0.1, 6.22, 2.25, 0.78, 'n'),
    // Dining 6-seat table
    Z('dining', 2.65, 7.6, 2.1, 2.6, 'w', { seats: 6 }),
    // Living Area (sofa on South wall, TV on North wall backing Bed 3)
    Z('living', 4.95, 8.0, 2.9, 3.1, 'n', { armchairs: 2 }),
    // Living Balcony
    Z('balcony', 8.02, 8.85, 1.38, 2.2, 'e'),
    // Master Balcony (narrow 0.92m)
    Z('balcony', 9.2, 2.75, 0.82, 1.95, 'e'),
    // Common Toilet & Toilet 2 & Master Toilet
    Z('bath', 2.52, 5.88, 1.85, 1.35, 'w'),
    Z('bath', 2.52, 4.35, 2.3, 1.35, 'w'),
    Z('bath', 5.88, 0.08, 2.3, 1.35, 'n'),
    // Bedroom 2 (NW): bed headboard on West wall, wardrobe on South, desk+TV East
    Z('bed', 2.55, 0.85, 2.15, 2.45, 'w'),
    Z('wardrobe', 2.55, 3.65, 1.0, 0.55, 's'),
    Z('desk', 5.15, 0.7, 0.55, 1.2, 'e'),
    Z('tv', 5.38, 2.1, 0.35, 1.1, 'e'),
    // Master Bedroom (NE): king bed on North wall, wardrobe on West wall, TV on South
    Z('bed', 6.55, 1.6, 2.45, 2.18, 'n', { king: true }),
    Z('wardrobe', 5.88, 1.75, 0.58, 2.15, 'w'),
    Z('tv', 6.85, 4.45, 1.1, 0.35, 's'),
    // Bedroom 3 (Mid-East): bed headboard on South wall, wardrobe on West wall
    Z('bed', 6.55, 5.75, 2.4, 2.08, 's'),
    Z('wardrobe', 5.88, 5.2, 0.58, 2.1, 'w'),
    // ODU shafts
    Z('odu', 8.35, 0.12, 0.85, 1.28, 'n'),
    Z('odu', 9.23, 1.62, 0.74, 0.85, 'n'),
    Z('odu', 8.05, 8.0, 1.32, 0.65, 'n'),
    // Landscape strip
    Z('garden', 9.28, 5.0, 1.48, 6.0, 'e'),
  ],
};

/* ============================================================================
 * 3. 4 BHK Garden Unit — RERA Carpet Area : 1928 Sq.ft.
 *    Entry on East (Foyer), Puja South of Foyer, Kitchen + Dry Yard South-East,
 *    Central Living + Dining with North & South Balconies, 3 Stacked Bedrooms
 *    on West Wing, 4th Bedroom + Toilet East of Living, L-shaped Landscape NE.
 * ============================================================================ */
const fourBhkGarden: InteriorLayout = {
  key: '4bhk',
  name: '4 BHK Garden Unit',
  subtitle: 'Flagship Residence · Corner Garden Wing',
  sqft: 1928,
  reraCarpet: '1928 Sq.ft.',
  entrySide: 'e',
  w: 15.8,
  d: 13.75,
  rooms: [
    // West Wing — 3 stacked bedrooms + toilets + dressers + powder
    R('odu_nw', 'ODU', 'odu', 0.65, 0.0, 1.52, 1.53, { nav: false }),
    R('toilet_nw', 'Toilet 2', 'bath', 0.65, 1.53, 1.52, 2.45, { dim: '5\'0" × 8\'0"' }),
    R('bedroom_nw', 'Bedroom 2', 'bedroom', 2.17, 0.0, 3.35, 3.98, { dim: '11\'0" × 13\'0"' }),
    R('bedroom_mid', 'Bedroom 3', 'bedroom', 0.65, 3.98, 3.17, 3.2, { dim: '12\'0" × 10\'6"' }),
    R('dresser_mid', 'Dresser', 'dresser', 3.82, 3.98, 1.7, 2.2, { dim: '5\'7" × 7\'3"', nav: false }),
    R('passage_west', 'Lobby', 'foyer', 3.82, 6.18, 1.7, 1.0, { nav: false }),
    R('odu_mid', 'ODU', 'odu', 0.0, 7.18, 0.65, 1.52, { nav: false }),
    R('toilet_mid', 'Toilet 3', 'bath', 0.65, 7.18, 2.45, 1.52, { dim: '8\'0" × 5\'0"' }),
    R('powder', 'Powder Room', 'powder', 3.1, 7.18, 1.4, 1.52, { dim: '4\'7" × 5\'0"' }),
    R('passage_s', 'Lobby', 'foyer', 4.5, 7.18, 1.02, 1.52, { nav: false }),
    R('balcony_master', 'Master Balcony', 'balcony', 0.65, 8.7, 0.9, 2.45, {
      dim: '3\'0" × 8\'0"',
      railSides: ['w'],
      cam: { from: [2.8, 1.65, 9.9], to: [0.4, 1.1, 9.9] },
    }),
    R('odu_master', 'ODU', 'odu', 0.65, 11.15, 0.9, 0.9, { nav: false }),
    R('master', 'M. Bedroom', 'bedroom', 1.55, 8.7, 3.97, 3.35, { dim: '14\'0" × 11\'0"' }),
    R('toilet_master', 'Master Toilet', 'bath', 0.65, 12.05, 2.75, 1.67, { dim: '9\'0" × 5\'6"' }),
    R('dresser_master', 'Dresser Room', 'dresser', 3.4, 12.05, 2.12, 1.67, { dim: '7\'4" × 5\'6"' }),

    // Central Living / Dining + North & South Balconies
    R('balcony_n', 'North Balcony', 'balcony', 5.52, 0.0, 4.5, 1.52, {
      dim: '14\'9" × 5\'0"',
      railSides: ['n'],
      cam: { from: [7.4, 1.65, 3.5], to: [7.4, 1.1, -0.4] },
    }),
    R('living', 'Living', 'living', 5.52, 1.52, 3.65, 5.12, { dim: '12\'0" × 16\'10"' }),
    R('dining', 'Dining', 'dining', 5.52, 6.64, 2.95, 3.15, { dim: '9\'8" × 10\'4"' }),
    R('balcony_s', 'South Balcony', 'balcony', 5.52, 9.79, 2.75, 0.92, {
      dim: '9\'0" × 3\'0"',
      railSides: ['s'],
      cam: { from: [6.9, 1.65, 7.9], to: [6.9, 1.1, 11.4] },
    }),

    // East Kitchen / Dry Yard / Puja / Foyer
    R('hall_e', 'Entry Hall', 'foyer', 9.17, 5.49, 1.9, 1.15, { nav: false }),
    R('foyer', 'Foyer', 'foyer', 11.07, 5.49, 1.31, 1.52, { dim: '4\'4" × 5\'0"', nav: false }),
    R('puja', 'Puja', 'puja', 11.07, 7.01, 1.53, 1.68, { dim: '5\'0" × 5\'6"' }),
    R('kitchen', 'Kitchen', 'kitchen', 8.47, 6.64, 2.6, 3.05, { dim: '8\'6" × 10\'0"' }),
    R('dryyard', 'Dry Yard', 'utility', 8.47, 9.69, 2.58, 0.92, { dim: '8\'5" × 3\'0"' }),

    // 4th Bedroom (East Wing) + Toilet + ODU + L-shaped Landscape Area
    R('bedroom_e', 'Bedroom 4', 'bedroom', 9.17, 1.52, 3.2, 3.97, { dim: '10\'6" × 13\'0"' }),
    R('odu_e', 'ODU', 'odu', 12.37, 1.52, 1.52, 1.52, { nav: false }),
    R('toilet_e', 'Toilet 4', 'bath', 12.37, 3.04, 1.52, 2.45, { dim: '5\'0" × 8\'0"' }),
    R('landscape', 'Landscape Area', 'landscape', 10.02, 0.0, 5.78, 1.52, {
      cam: { from: [14.8, 2.3, 0.8], to: [10.0, 0.9, 0.8] },
    }),
    R('landscape_e', 'Landscape', 'landscape', 13.89, 1.52, 1.91, 3.97, { nav: false }),
  ],
  openings: [
    // Main entrance on East wall of foyer
    O('main', 'z', 12.38, 5.72, 6.62),
    // Foyer open to Entry Hall → Living/Dining/Kitchen
    O('open', 'z', 11.07, 5.58, 6.56),
    O('open', 'z', 9.17, 5.58, 6.56),
    // Puja opens West into Kitchen/Hall edge
    O('open', 'z', 11.07, 7.22, 8.25),
    // Living ↔ Dining open
    O('open', 'x', 6.64, 5.65, 8.4),
    // Dining ↔ Kitchen open
    O('open', 'z', 8.47, 6.75, 8.3),
    // Kitchen ↔ Entry Hall open
    O('open', 'x', 6.64, 9.25, 10.9),
    // Kitchen ↔ Dry Yard
    O('open', 'x', 9.69, 8.72, 9.8),
    // Dry Yard South vent window
    O('window', 'x', 10.61, 8.9, 10.6),
    // Living ↔ North Balcony sliding glass door
    O('slide', 'x', 1.52, 6.0, 8.7, true),
    // Dining ↔ South Balcony sliding glass door
    O('slide', 'x', 9.79, 5.95, 7.85, true),
    // Living ↔ Dresser / Lobby West openings
    O('open', 'z', 5.52, 6.25, 7.1),
    // Dining ↔ Passage S (to Master Bedroom)
    O('open', 'z', 5.52, 7.3, 8.55),
    // Powder Room door
    O('door', 'z', 4.5, 7.55, 8.32),
    // Bedroom 2 (NW) door from Dresser + window north + attached toilet
    O('door', 'x', 3.98, 4.1, 4.95),
    O('window', 'x', 0.0, 2.75, 4.75, true),
    O('door', 'z', 2.17, 2.45, 3.25),
    // Bedroom 3 (Mid-West) door from Lobby + attached toilet
    O('door', 'z', 3.82, 6.25, 7.05),
    O('door', 'x', 7.18, 2.0, 2.8),
    // Master Bedroom door from Passage S + Balcony slide + Dresser + Master Toilet
    O('door', 'x', 8.7, 4.55, 5.4),
    O('slide', 'z', 1.55, 9.05, 10.85, true),
    O('open', 'x', 12.05, 3.55, 4.65),
    O('door', 'z', 3.4, 12.38, 13.22),
    // Bedroom 4 (East) door from Entry Hall + window north to Landscape + Toilet 4
    O('door', 'x', 5.49, 9.3, 10.2),
    O('window', 'x', 1.52, 9.75, 11.75, true),
    O('door', 'z', 12.37, 3.45, 4.25),
  ],
  zones: [
    // Living (3.65 x 5.12): sofa on west/north walls, TV on east wall, armchairs south
    Z('living', 5.65, 1.7, 3.4, 4.7, 'e', { ell: true, armchairs: 2 }),
    // North Balcony
    Z('balcony', 5.68, 0.12, 4.15, 1.28, 'n'),
    // Dining (6-seat table)
    Z('dining', 5.7, 7.0, 2.55, 2.55, 'w', { seats: 6 }),
    // South Balcony
    Z('balcony', 5.65, 9.88, 2.48, 0.76, 's'),
    // Kitchen L-shape (fridge north, hob+sink east)
    Z('kitchen', 8.55, 6.72, 2.42, 0.6, 'n', {
      slots: [S('fridge', 0.8), S('prep', 0.82), S('cab', 0.8)],
    }),
    Z('kitchen', 10.38, 7.36, 0.6, 2.25, 'e', {
      slots: [S('hob', 0.85), S('prep', 0.55), S('sink', 0.85)],
    }),
    // Dry Yard
    Z('utility', 8.55, 9.76, 2.4, 0.78, 's'),
    // Puja
    Z('puja', 11.15, 7.1, 1.38, 1.5, 'e'),
    // Foyer console
    Z('wardrobe', 11.18, 6.62, 1.08, 0.34, 's'),
    // Bedroom 2 (NW): bed headboard West, desk+TV East, wardrobe South
    Z('bed', 2.28, 0.55, 2.18, 2.45, 'w'),
    Z('wardrobe', 2.3, 3.35, 1.85, 0.56, 's'),
    Z('desk', 4.9, 0.45, 0.55, 1.25, 'e'),
    Z('tv', 5.15, 1.95, 0.35, 1.1, 'e'),
    Z('bath', 0.72, 1.62, 1.38, 2.28, 'w'),
    // Dresser corridor (dual wardrobes facing center)
    Z('wardrobe', 3.88, 4.1, 0.55, 1.95, 'w'),
    Z('wardrobe', 4.9, 4.1, 0.55, 1.95, 'e'),
    // Bedroom 3 (Mid-West): bed headboard North, TV South
    Z('bed', 0.9, 4.08, 2.45, 2.15, 'n'),
    Z('tv', 1.45, 6.75, 1.15, 0.35, 's'),
    Z('bath', 0.72, 7.26, 2.3, 1.36, 'w'),
    // Powder Room
    Z('powder', 3.18, 7.26, 1.24, 1.36, 'n'),
    // Master Bedroom (SW): king bed South, desk+TV North
    Z('bed', 2.45, 9.75, 2.65, 2.2, 's', { king: true }),
    Z('desk', 1.72, 8.82, 1.2, 0.55, 'n'),
    Z('tv', 3.1, 8.8, 1.15, 0.35, 'n'),
    Z('balcony', 0.72, 8.85, 0.78, 2.15, 'w'),
    Z('bath', 0.72, 12.14, 2.6, 1.5, 'w'),
    Z('wardrobe', 3.5, 13.08, 1.9, 0.55, 's'),
    // Bedroom 4 (East): bed headboard East, wardrobe South, TV West
    Z('bed', 10.08, 2.15, 2.2, 2.45, 'e'),
    Z('wardrobe', 9.35, 4.84, 2.15, 0.56, 's'),
    Z('tv', 9.25, 2.6, 0.35, 1.1, 'w'),
    Z('bath', 12.45, 3.12, 1.38, 2.28, 'e'),
    // ODUs
    Z('odu', 0.78, 0.15, 1.26, 1.22, 'n'),
    Z('odu', 0.08, 7.35, 0.48, 1.18, 'w'),
    Z('odu', 0.78, 11.25, 0.65, 0.7, 'w'),
    Z('odu', 12.5, 1.65, 1.26, 1.26, 'n'),
    // Landscape Garden
    Z('garden', 10.2, 0.15, 5.4, 1.25, 'n'),
    Z('garden', 14.05, 1.65, 1.6, 3.7, 'e'),
  ],
};

/* ============================================================================
 * 4. 3 BHK L T4 — RERA Carpet Area : 1394 Sq.ft.
 *    Same West 3-Bedroom Wing + Center Living/Dining + East Kitchen/Puja/Foyer
 *    as the 4 BHK Garden Unit, without the 4th East Bedroom & Landscape Area.
 * ============================================================================ */
const threeBhkLT4: InteriorLayout = {
  key: '3bhk-l-t4',
  name: '3 BHK L T4',
  subtitle: 'Tower E · Typical Floor Plan',
  sqft: 1394,
  reraCarpet: '1394 Sq.ft.',
  entrySide: 'e',
  w: 12.8,
  d: 13.75,
  rooms: fourBhkGarden.rooms
    .filter(
      (r) =>
        !['bedroom_e', 'odu_e', 'toilet_e', 'landscape', 'landscape_e'].includes(r.id),
    )
    .map((r) => {
      if (r.id === 'bedroom_nw') return { ...r, label: 'M. Bedroom' };
      if (r.id === 'master') return { ...r, label: 'Bedroom 3' };
      if (r.id === 'balcony_n') return { ...r, w: 3.5, dim: '11\'6" × 5\'0"', railSides: ['n', 'e'] };
      if (r.id === 'balcony_s') return { ...r, w: 2.8, dim: '9\'2" × 3\'0"' };
      return r;
    }),
  openings: fourBhkGarden.openings.filter(
    (o) =>
      !(o.axis === 'x' && Math.abs(o.pos - 5.49) < 0.01) &&
      !(o.axis === 'x' && Math.abs(o.pos - 1.52) < 0.01 && o.from >= 9.2) &&
      !(o.axis === 'z' && Math.abs(o.pos - 12.37) < 0.01),
  ),
  zones: fourBhkGarden.zones.filter(
    (z) =>
      !(z.x >= 9.15 && z.z < 5.48) &&
      !(z.set === 'garden') &&
      !(z.set === 'balcony' && z.z < 1.0),
  ).concat([Z('balcony', 5.68, 0.12, 3.18, 1.28, 'n')]),
};

/* ============================================================================
 * 5. 4 BHK (Standard) — RERA Carpet Area : 1603 Sq.ft. (PDF p. 51)
 *    Used on Tower E Typical, 16–17, Refuge, Sky & Crown floors (X01 / X02).
 * ============================================================================ */
const fourBhkStd: InteriorLayout = {
  key: '4bhk-std',
  name: '4 BHK',
  subtitle: 'Tower E · Standard Residence',
  sqft: 1603,
  reraCarpet: '1603 Sq.ft.',
  entrySide: 'e',
  w: 14.0,
  d: 13.75,
  rooms: fourBhkGarden.rooms.filter(
    (r) => r.id !== 'landscape' && r.id !== 'landscape_e',
  ),
  openings: fourBhkGarden.openings.map((o) =>
    o.axis === 'x' && Math.abs(o.pos - 1.52) < 0.01 && o.from >= 9.2
      ? { ...o, kind: 'window' as const }
      : o,
  ),
  zones: fourBhkGarden.zones.filter((z) => z.set !== 'garden'),
};

/* ============================================================================
 * 6. 3 BHK L T3 — RERA Carpet Area : 1331 Sq.ft. (PDF p. 49)
 *    Used on Tower E Typical, 16–17 & Refuge floors (X03 / X04 South Wings).
 * ============================================================================ */
const threeBhkLT3: InteriorLayout = {
  key: '3bhk-l-t3',
  name: '3 BHK L T3',
  subtitle: 'Tower E · South Wing Residence',
  sqft: 1331,
  reraCarpet: '1331 Sq.ft.',
  entrySide: 's',
  w: 12.15,
  d: 11.95,
  rooms: [
    R('balcony_nw', 'Balcony', 'balcony', 0.0, 2.25, 2.6, 1.52, {
      dim: '8\'6" × 5\'0"',
      railSides: ['n', 'w'],
    }),
    R('odu_nw', 'ODU', 'odu', 2.6, 2.25, 1.05, 1.52, { nav: false }),
    R('living', 'Living Area', 'living', 0.0, 3.77, 3.65, 5.55, {
      dim: '12\'0" × 23\'0"',
    }),
    R('foyer', 'Foyer', 'foyer', 0.0, 9.32, 1.4, 2.58, {
      dim: '4\'7" × 8\'5"',
      nav: false,
    }),
    R('dining', 'Dining Area', 'dining', 3.65, 6.2, 2.15, 3.25, {
      dim: '6\'10" × 11\'10"',
    }),
    R('puja', 'Pooja Niche', 'puja', 3.65, 5.55, 2.35, 0.65, {
      dim: '7\'9" × 1\'8"',
    }),
    R('kitchen', 'Kitchen', 'kitchen', 1.4, 9.45, 3.05, 2.45, {
      dim: '10\'0" × 8\'0"',
    }),
    R('dryyard', 'Dry Yard', 'utility', 4.45, 9.45, 0.92, 2.45, {
      dim: '3\'0" × 8\'0"',
    }),
    R('bedroom_2', 'Bedroom 2', 'bedroom', 3.65, 1.9, 3.35, 3.65, {
      dim: '11\'0" × 12\'0"',
    }),
    R('toilet_common', 'Toilet', 'bath', 5.8, 7.2, 1.52, 2.25, {
      dim: '5\'0" × 6\'7"',
    }),
    R('balcony_m', 'Master Balcony', 'balcony', 7.0, 0.0, 3.2, 0.92, {
      dim: '10\'6" × 3\'0"',
      railSides: ['n', 'w'],
    }),
    R('odu_m', 'ODU', 'odu', 10.2, 0.0, 1.07, 0.92, { nav: false }),
    R('master', 'M. Bedroom', 'bedroom', 7.0, 0.92, 4.27, 3.35, {
      dim: '14\'0" × 11\'0"',
    }),
    R('dresser_m', 'Dresser', 'dresser', 7.0, 4.27, 1.82, 2.47, {
      dim: '5\'4" × 8\'1"',
      nav: false,
    }),
    R('toilet_m', 'Master Toilet', 'bath', 8.82, 4.27, 2.45, 2.47, {
      dim: '5\'0" × 8\'0"',
    }),
    R('toilet_3', 'Toilet 3', 'bath', 8.82, 6.74, 2.45, 1.52, {
      dim: '8\'0" × 5\'0"',
    }),
    R('bedroom_3', 'Bedroom 3', 'bedroom', 7.32, 8.26, 3.98, 3.35, {
      dim: '13\'0" × 11\'0"',
    }),
    R('odu_e', 'ODU', 'odu', 11.3, 4.27, 0.85, 2.47, { nav: false }),
  ],
  openings: [
    // Main entry door from corridor (North/West/South foyer)
    O('main', 'x', 11.9, 0.25, 1.15),
    O('open', 'x', 9.32, 0.15, 1.25),
    // Living <-> Balcony NW
    O('slide', 'x', 3.77, 0.35, 2.25, true),
    // Living <-> Dining
    O('open', 'z', 3.65, 6.35, 9.1),
    // Dining <-> Puja
    O('open', 'x', 6.2, 3.9, 5.65),
    // Dining <-> Kitchen
    O('open', 'x', 9.45, 3.65, 4.45),
    // Kitchen <-> Dry Yard
    O('door', 'z', 4.45, 10.1, 10.85),
    // Bedroom 2 door from Dining/Hall
    O('door', 'x', 5.55, 6.1, 6.9),
    // Common Toilet door
    O('door', 'z', 5.8, 7.65, 8.4),
    // Master Bedroom door + balcony slide + dresser + toilet
    O('door', 'z', 7.0, 3.15, 4.0),
    O('slide', 'x', 0.92, 7.4, 9.65, true),
    O('open', 'x', 4.27, 7.35, 8.45),
    O('door', 'z', 8.82, 5.05, 5.8),
    // Bedroom 3 door + attached toilet
    O('door', 'z', 7.32, 8.85, 9.65),
    O('door', 'x', 8.26, 9.15, 9.95),
    // Exterior windows
    O('window', 'z', 0.0, 4.6, 8.1, true),
    O('window', 'x', 1.9, 4.2, 6.45, true),
    O('window', 'x', 11.61, 8.15, 10.45, true),
  ],
  zones: [
    Z('balcony', 0.15, 2.38, 2.3, 1.24, 'n'),
    Z('living', 0.18, 4.2, 3.25, 4.7, 'w', { ell: true, armchairs: 2 }),
    Z('dining', 3.82, 6.65, 1.85, 2.45, 'e', { seats: 6 }),
    Z('puja', 3.8, 5.6, 2.05, 0.55, 'n'),
    Z('kitchen', 1.55, 9.62, 2.75, 0.6, 'n', {
      slots: [S('fridge', 0.8), S('prep', 0.95), S('cab', 1.0)],
    }),
    Z('kitchen', 1.55, 11.18, 2.75, 0.58, 's', {
      slots: [S('hob', 0.9), S('prep', 0.95), S('sink', 0.9)],
    }),
    Z('utility', 4.55, 9.8, 0.72, 1.85, 'e'),
    Z('bed', 3.82, 2.25, 2.1, 2.35, 'w'),
    Z('wardrobe', 4.15, 4.9, 1.95, 0.55, 's'),
    Z('desk', 6.25, 2.1, 0.6, 1.2, 'e'),
    Z('bath', 5.9, 7.35, 1.32, 1.95, 'e'),
    Z('balcony', 7.15, 0.12, 2.85, 0.72, 'n'),
    Z('bed', 8.5, 1.2, 2.55, 2.15, 'e', { king: true }),
    Z('desk', 7.25, 1.15, 1.1, 0.55, 'n'),
    Z('wardrobe', 7.12, 4.55, 0.55, 1.95, 'w'),
    Z('bath', 8.95, 4.4, 2.15, 2.18, 'e'),
    Z('bath', 8.95, 6.86, 2.15, 1.26, 'e'),
    Z('bed', 8.55, 8.75, 2.5, 2.25, 's'),
    Z('wardrobe', 7.45, 8.55, 0.55, 2.2, 'w'),
    Z('odu', 2.7, 2.4, 0.85, 1.2, 'n'),
    Z('odu', 10.3, 0.12, 0.85, 0.68, 'n'),
    Z('odu', 11.4, 4.45, 0.65, 2.1, 'e'),
  ],
};

export const INTERIORS: Record<UnitKey, InteriorLayout> = {
  '2bhk': twoBhkSGarden,
  '3bhk-s': threeBhkSGarden,
  '3bhk-l-t3': threeBhkLT3,
  '3bhk-l-t4': threeBhkLT4,
  '4bhk-std': fourBhkStd,
  '4bhk': fourBhkGarden,
};
