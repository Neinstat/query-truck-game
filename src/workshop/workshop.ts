/**
 * Workshop rules (pure, no Three.js): which sections the workshop has, where each one stands in the flat
 * world, and which truck upgrade slots can be tried. The workshop is a developer tool (`?workshop`): it
 * never loads the game, the database or the SQL engine.
 */
import type { TruckLookInput } from '../game/truck/look';

/** Where Grandpa's garage stands in the flat world (far from everything else). */
export const GARAGE_SPOT = { z: -600 } as const;
/** Where the morning map's little city stands (the same model the map photo is taken of). */
export const MAP_SPOT = { x: 0, z: -900 } as const;

export type SectionId = 'trucks' | 'customers' | 'characters' | 'places' | 'garage' | 'map' | 'curriculum';

export type Section = {
  id: SectionId;
  title: string;
  hint: string;
  /** Where the camera looks (x, z) and how far away it stands; null for the page-only section. */
  focus: { x: number; z: number; distance: number } | null;
};

/** The sections, in the order of the side list. Every 3D section has its own patch of the flat world. */
export const SECTIONS: readonly Section[] = [
  { id: 'trucks', title: '🚚 Truck', hint: 'The outside and inside of the truck. Try every shop upgrade with the panel.', focus: { x: 0, z: 0, distance: 11 } },
  { id: 'customers', title: '🧑 Customers', hint: 'One customer at a time: pick the order look and step through the seeds. Arrow keys work too.', focus: { x: 0, z: -300, distance: 3.6 } },
  { id: 'characters', title: '🧓 Characters', hint: 'One character at a time. Arrow keys go to the next one.', focus: { x: 0, z: -400, distance: 3.6 } },
  { id: 'places', title: '🌳 Places', hint: 'The five places the truck parks at, side by side.', focus: { x: 0, z: 370, distance: 75 } },
  { id: 'garage', title: '🏚 Garage', hint: 'Grandpa\'s old garage where the story ends: the room, the truck and both people. Drag to look round.', focus: { x: -2.5, z: GARAGE_SPOT.z - 2, distance: 9 } },
  { id: 'map', title: '🗺 City map', hint: 'The little city on the morning map: home and the five places, each a miniature of the real one. Drag to look round.', focus: { x: MAP_SPOT.x, z: MAP_SPOT.z, distance: 70 } },
  { id: 'curriculum', title: '📚 SQL curriculum', hint: 'Every week, its concepts and the order templates. No 3D here.', focus: null },
];

export const sectionById = (id: SectionId): Section => SECTIONS.find((s) => s.id === id) ?? SECTIONS[0];

/** The upgrade slots of the truck and how many tiers each has (tier 0 is the shabby start). */
export const LOOK_SLOTS: readonly { key: keyof TruckLookInput; label: string; max: number }[] = [
  { key: 'floor', label: 'Floor', max: 3 },
  { key: 'walls', label: 'Walls', max: 2 },
  { key: 'lights', label: 'Lights', max: 2 },
  { key: 'counters', label: 'Counter tops', max: 2 },
  { key: 'storage', label: 'Fridge & shelves', max: 2 },
  { key: 'rug', label: 'Rug', max: 3 },
  { key: 'sink', label: 'Sink', max: 2 },
  { key: 'fryer', label: 'Fryer', max: 2 },
  { key: 'cabinets', label: 'Cabinets', max: 2 },
  { key: 'till', label: 'Till', max: 2 },
  { key: 'board', label: 'Menu board', max: 3 },
  { key: 'machine', label: 'Espresso machine', max: 2 },
  { key: 'grinder', label: 'Grinder', max: 2 },
  { key: 'bodywork', label: 'Bodywork', max: 2 },
  { key: 'yardLights', label: 'Outdoor lights', max: 2 },
];

/** Every slot at its lowest tier (the shabby start) or its highest (everything bought). */
export function tierLook(top: boolean): TruckLookInput {
  const look: Record<string, number> = {};
  for (const s of LOOK_SLOTS) look[s.key] = top ? s.max : 0;
  return look as TruckLookInput;
}

/** The turntables the figures stand on, one at a time (customers and characters are not a free view). Far from everything else, so nothing stands behind them. */
export const FIGURE_SPOT = { customers: { x: 0, z: -300 }, characters: { x: 0, z: -400 } } as const;

/** The story characters, in the order the next / back buttons go through them. */
export const CHARACTERS = [
  { id: 'grandpa', name: 'Grandpa', text: 'Gives you the truck. White hair, round glasses, mustard cardigan.' },
  { id: 'manager', name: 'The Manager', text: 'Grandpa\'s business partner. Suit, tie, bossy.' },
] as const;

/** Next or previous seed for the customer viewer (seeds start at 1; going back from 1 stays at 1). */
export const stepSeed = (seed: number, by: 1 | -1): number => Math.max(1, Math.floor(seed) + by);

/** The place's centre in the flat world: each place is about 160 m wide with a skyline behind it, so they stand 260 m apart along x. */
export const PLACE_GAP = 260;
export const placeSpot = (index: number): { x: number; z: number } => ({ x: (index - 2) * PLACE_GAP, z: 400 });

/** The camera for a section: position and target (in front of the focus, a little above). */
export function cameraFor(section: Section): { pos: [number, number, number]; target: [number, number, number] } {
  const f = section.focus ?? { x: 0, z: 0, distance: 10 };
  return { pos: [f.x, f.distance * 0.45 + 1, f.z + f.distance], target: [f.x, 1, f.z] };
}
