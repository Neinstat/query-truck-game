/**
 * What the player's upgrades (docs/GAME_DESIGN.md §10, 7.2) make the truck look like: the colour of the
 * band round the body, the awning's stripe colour, and which espresso machine stands on the back
 * counter, the till (paper notes, tablet or computer) and the menu board's state (9.7). Set once, before the truck is built; buying an upgrade reloads the page so the truck is
 * built again. The defaults are the original truck, so tests and tools see no change.
 */
import { RISO, type Ink } from '../art/riso';

/** The inside (9.17): floor 0 grimy, 1 scrubbed (the original), 2 checkered tiles, 3 polished; walls 0 stained, 1 fresh (the original), 2 tiled; lights 0 bare bulbs, 1 shaded (the original), 2 string lights. */
/** More inside (9.18): counters 0 worn, 1 white (the original), 2 marble-look; storage (fridge and shelves) 0 rusty, 1 tidy (the original), 2 labelled; rug 0 none, 1 teal mat (the original), 2 runner, 3 patterned. (The wall decor slot was removed on 1 Dec 2026.) */
/** The kitchen (9.20): sink 0 rusty basin, 1 steel, 2 double with sprayer; fryer 0 pan on a hob, 1 deep fryer, 2 twin fryer with hood; cabinets 0 none, 1 hanging cabinet, 2 glass-door pair; grinder 0 hand, 1 electric, 2 pro. */
/** The outside (9.22): bodywork 0 dusty, 1 washed (the original), 2 waxed with a chrome trim line. */
export type TruckLook = { bodywork: 0 | 1 | 2; sink: 0 | 1 | 2; fryer: 0 | 1 | 2; cabinets: 0 | 1 | 2; grinder: 0 | 1 | 2; counters: 0 | 1 | 2; storage: 0 | 1 | 2; rug: 0 | 1 | 2 | 3; floor: 0 | 1 | 2 | 3; walls: 0 | 1 | 2; lights: 0 | 1 | 2; paint: Ink; awning: Ink; machine: 0 | 1 | 2; till: 0 | 1 | 2; board: 0 | 1 | 2 | 3; wallPaint: Ink; furniture: Ink; counterTone: Ink; yardLights: 0 | 1 | 2 };

/** The inside's colours (2 Dec 2026): what the walls are painted, what the furniture (cabinets, shelves, counter bodies) is painted, and the tone of the counter tops. Each colour has a partner for the darker parts. */
export const WALL_PAINTS: readonly Ink[] = ['paper', 'tealLight', 'pink', 'lilac', 'peach'];
/** The band along the bottom of a painted wall goes with the wall colour. */
export const WALL_BAND: Record<string, Ink> = { paper: 'teal', tealLight: 'tealDark', pink: 'redDark', lilac: 'inkSoft', peach: 'woodDark' };
export const FURNITURE_COLOURS: readonly Ink[] = ['wood', 'teal', 'red', 'mustard', 'white', 'inkSoft'];
/** Doors, kick plates and trim of the furniture: a darker partner of its colour. */
export const FURNITURE_DARK: Record<string, Ink> = { wood: 'woodDark', teal: 'tealDark', red: 'redDark', mustard: 'mustardDark', white: 'paperShade', inkSoft: 'ink' };
export const COUNTER_TONES: readonly Ink[] = ['white', 'tealLight', 'pink', 'mustard', 'lilac', 'peach'];

export const DEFAULT_LOOK: TruckLook = { bodywork: 1, sink: 0, fryer: 0, cabinets: 0, grinder: 0, counters: 1, storage: 1, rug: 1, floor: 1, walls: 1, lights: 1, paint: 'red', awning: 'teal', machine: 1, till: 1, board: 2, wallPaint: 'paper', furniture: 'wood', counterTone: 'white', yardLights: 0 };

let current: TruckLook = DEFAULT_LOOK;

/** Colours arrive as plain names from the shop: an unknown name keeps the default. */
export type TruckLookInput = { bodywork?: 0 | 1 | 2; sink?: 0 | 1 | 2; fryer?: 0 | 1 | 2; cabinets?: 0 | 1 | 2; grinder?: 0 | 1 | 2; counters?: 0 | 1 | 2; storage?: 0 | 1 | 2; rug?: 0 | 1 | 2 | 3; floor?: 0 | 1 | 2 | 3; walls?: 0 | 1 | 2; lights?: 0 | 1 | 2; paint?: string; awning?: string; machine?: 0 | 1 | 2; till?: 0 | 1 | 2; board?: 0 | 1 | 2 | 3; wallPaint?: string; furniture?: string; counterTone?: string; yardLights?: 0 | 1 | 2 };

export const setTruckLook = (look: TruckLookInput | undefined): void => {
  const ink = (name: string | undefined, fallback: Ink): Ink => (name && name in RISO ? (name as Ink) : fallback);
  current = {
    bodywork: look?.bodywork ?? DEFAULT_LOOK.bodywork,
    sink: look?.sink ?? DEFAULT_LOOK.sink,
    fryer: look?.fryer ?? DEFAULT_LOOK.fryer,
    cabinets: look?.cabinets ?? DEFAULT_LOOK.cabinets,
    grinder: look?.grinder ?? DEFAULT_LOOK.grinder,
    counters: look?.counters ?? DEFAULT_LOOK.counters,
    storage: look?.storage ?? DEFAULT_LOOK.storage,
    rug: look?.rug ?? DEFAULT_LOOK.rug,
    floor: look?.floor ?? DEFAULT_LOOK.floor,
    walls: look?.walls ?? DEFAULT_LOOK.walls,
    lights: look?.lights ?? DEFAULT_LOOK.lights,
    paint: ink(look?.paint, DEFAULT_LOOK.paint),
    awning: ink(look?.awning, DEFAULT_LOOK.awning),
    machine: look?.machine ?? DEFAULT_LOOK.machine,
    till: look?.till ?? DEFAULT_LOOK.till,
    board: look?.board ?? DEFAULT_LOOK.board,
    wallPaint: ink(look?.wallPaint, DEFAULT_LOOK.wallPaint),
    furniture: ink(look?.furniture, DEFAULT_LOOK.furniture),
    counterTone: ink(look?.counterTone, DEFAULT_LOOK.counterTone),
    yardLights: look?.yardLights ?? DEFAULT_LOOK.yardLights,
  };
};
export const truckLook = (): TruckLook => current;
