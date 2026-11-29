/**
 * What the player's upgrades (GAME_DESIGN.md §10, 7.2) make the truck look like: the colour of the
 * band round the body, the awning's stripe colour, and which espresso machine stands on the back
 * counter, the till (paper notes, tablet or computer) and the menu board's state (9.7). Set once, before the truck is built; buying an upgrade reloads the page so the truck is
 * built again. The defaults are the original truck, so tests and tools see no change.
 */
import { RISO, type Ink } from '../art/riso';

/** The inside (9.17): floor 0 grimy, 1 scrubbed (the original), 2 checkered tiles, 3 polished; walls 0 stained, 1 fresh (the original), 2 tiled; lights 0 bare bulbs, 1 shaded (the original), 2 string lights. */
/** More inside (9.18): counters 0 worn, 1 white (the original), 2 marble-look; storage (fridge and shelves) 0 rusty, 1 tidy (the original), 2 labelled; rug 0 none, 1 teal mat (the original), 2 runner, 3 patterned; decor 0 bare (the original), 1 posters, 2 posters and bunting, 3 and a neon sign. */
/** The kitchen (9.20): sink 0 rusty basin, 1 steel, 2 double with sprayer; fryer 0 pan on a hob, 1 deep fryer, 2 twin fryer with hood; cabinets 0 none, 1 hanging cabinet, 2 glass-door pair; grinder 0 hand, 1 electric, 2 pro. */
/** The outside (9.22): bodywork 0 dusty, 1 washed (the original), 2 waxed with a chrome trim line. */
export type TruckLook = { bodywork: 0 | 1 | 2; sink: 0 | 1 | 2; fryer: 0 | 1 | 2; cabinets: 0 | 1 | 2; grinder: 0 | 1 | 2; counters: 0 | 1 | 2; storage: 0 | 1 | 2; rug: 0 | 1 | 2 | 3; decor: 0 | 1 | 2 | 3; floor: 0 | 1 | 2 | 3; walls: 0 | 1 | 2; lights: 0 | 1 | 2; paint: Ink; awning: Ink; machine: 0 | 1 | 2; plants: 0 | 1 | 2; till: 0 | 1 | 2; board: 0 | 1 | 2 | 3 };

export const DEFAULT_LOOK: TruckLook = { bodywork: 1, sink: 0, fryer: 0, cabinets: 0, grinder: 0, counters: 1, storage: 1, rug: 1, decor: 0, floor: 1, walls: 1, lights: 1, paint: 'red', awning: 'teal', machine: 1, plants: 0, till: 1, board: 2 };

let current: TruckLook = DEFAULT_LOOK;

/** Colours arrive as plain names from the shop: an unknown name keeps the default. */
export type TruckLookInput = { bodywork?: 0 | 1 | 2; sink?: 0 | 1 | 2; fryer?: 0 | 1 | 2; cabinets?: 0 | 1 | 2; grinder?: 0 | 1 | 2; counters?: 0 | 1 | 2; storage?: 0 | 1 | 2; rug?: 0 | 1 | 2 | 3; decor?: 0 | 1 | 2 | 3; floor?: 0 | 1 | 2 | 3; walls?: 0 | 1 | 2; lights?: 0 | 1 | 2; paint?: string; awning?: string; machine?: 0 | 1 | 2; plants?: 0 | 1 | 2; till?: 0 | 1 | 2; board?: 0 | 1 | 2 | 3 };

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
    decor: look?.decor ?? DEFAULT_LOOK.decor,
    floor: look?.floor ?? DEFAULT_LOOK.floor,
    walls: look?.walls ?? DEFAULT_LOOK.walls,
    lights: look?.lights ?? DEFAULT_LOOK.lights,
    paint: ink(look?.paint, DEFAULT_LOOK.paint),
    awning: ink(look?.awning, DEFAULT_LOOK.awning),
    machine: look?.machine ?? DEFAULT_LOOK.machine,
    plants: look?.plants ?? DEFAULT_LOOK.plants,
    till: look?.till ?? DEFAULT_LOOK.till,
    board: look?.board ?? DEFAULT_LOOK.board,
  };
};
export const truckLook = (): TruckLook => current;
