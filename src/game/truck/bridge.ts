/**
 * The only connection between the food truck (Three.js) and the HTML overlays (React).
 * Plain TypeScript: neither side's library is imported here.
 *
 *   game → app   'front'   the customer now at the window (their order), or null
 *   game → app   'anchor'  where that customer's head is on screen (0–1 from the top left), or
 *                          null when it is behind the player or off screen (for the speech bubble)
 *   game → app   'hover'   the thing under the crosshair (to show its name), or null
 *   game → app   'use'     the player used something (E, or a click while looking around)
 *   game → app   'locked'  the mouse is captured for looking around (pointer lock)
 *   app → game   'serve'   the front customer has been served and walks away
 *   app → game   'pause'   an overlay is open (true): time stops and the player can't move
 *   app → game   'pace'    the pace of the days (easy, normal, hard): how fast customers come and how long they wait
 *   app → game   'cover'   a full-screen window hides the view (true): the game draws only a few frames a second
 *   game → app   'clock'   the truck's clock moved on (minutes since midnight, whole minutes)
 *   game → app   'patience' how much patience the customer at the window has left (0–1), or null
 *   game → app   'gaveUp'  a customer waited too long and left without buying (their order id)
 *   game → app   'knock'   The Manager is knocking on the back door (once a day)
 *   app → game   'tour'    the truck tour: fly the camera to this object (null: back to the player)
 *   app → game   'snapshotRequest'  draw a picture of every object (for the guide) → 'snapshots'
 *   game → app   'snapshots'  object id → a small JPEG data URL of that object, seen from its tour stop
 *   game → app   'lockFailed'  the browser refused to capture the mouse (no click or key just before)
 *   app → game   'lock'    back to playing from a menu (called from a click): capture the mouse again
 *   app → game   'door'    open (true) or close the back door: the Manager stands outside
 *   app → game   'managerDone' the Manager got their answers and leaves
 *   game → app   'closed'  the day is over: closing time (or no one left to come), the line is empty,
 *                          and the Manager has been answered (or it is closing time)
 *   game → app   'arrive'  a customer stepped into the queue (for a sound)
 *   game → app   'step'    the player took a step inside the truck (for a footstep sound)
 *   game → app   'weather' how hard it rains now (0–1; sent when it changes noticeably)
 *   game → app   'thunder' lightning flashed over the city (heavy rain only)
 *   app → game   'managerFocus' the talk with the Manager is on: turn the view to him
 *   game → app   'outside' the player is outside the truck (true) or inside (false)
 *   game → app   'lights'  a light switch was flicked: the lamps are on (true) or off (false)
 *   game → app   'lookClock' the player is (true) or is no longer (false) looking at the wall clock
 *   app → game   'hint'    what to point at with a white outline (the customer at the window and/or the object to use), or null
 *   game → app   'hintGuide' where the object to use is: on screen (0–1 from the top left) or which way to turn to find it
 *   app → game   'showcase' show the truck from outside, the camera slowly circling it (title screen)
 *   app → game   'filmShot' keep the title film on one named shot (the backstory), or null to run the whole film
 *   app → game   'dev'     a developer command (the developer panel, DevPanel.tsx)
 *   game → app   'devStats' what the game is doing, twice a second while the panel asks for it
 */
import type { PlaceId } from '../../sql-core/truck/places';
import type { Pace } from '../../sql-core/truck/pace';
import type { TruckLookInput } from './look';

import type { InteractableId } from './world';

export type FrontCustomer = { orderId: string };

/** Developer commands (the developer panel). */
export type DevCommand =
  | { cmd: 'clock'; minutes: number }
  | { cmd: 'speed'; factor: number }
  | { cmd: 'rain'; amount: number | null }
  | { cmd: 'spawn' }
  | { cmd: 'knock' }
  | { cmd: 'noclip'; on: boolean }
  /** Ghost: fly anywhere (Space up, Q down) with nothing to do — customers serve themselves,
   * nobody runs out of patience, the Manager doesn't knock and nothing can be used. */
  | { cmd: 'ghost'; on: boolean }
  | { cmd: 'stats'; on: boolean }
  /** The panel is open: the game keeps running, but the mouse is free for the panel. */
  | { cmd: 'panel'; open: boolean };

/** What the developer panel shows about the running game. */
export type DevStats = {
  fps: number;
  drawCalls: number;
  /** The drawing resolution now (device pixels per CSS pixel); it steps down by itself when the computer cannot keep 60 fps. */
  scale: number;
  triangles: number;
  geometries: number;
  textures: number;
  clock: number;
  speed: number;
  rain: number;
  rainForced: boolean;
  queue: number;
  ordersLeft: number;
  knocking: boolean;
  managerDone: boolean;
  noclip: boolean;
  ghost: boolean;
  position: { x: number; z: number };
};

/** What the hint outlines: the customer at the window, or an object of the truck. */
export type HintTarget = 'customer' | InteractableId;
/** Where the object to use is: on screen at (x, y), or off screen in the direction (dx, dy) (right and up are positive). */
export type HintGuide = { id: HintTarget; onScreen: boolean; x: number; y: number; dx: number; dy: number; centred: boolean };

type TruckEvents = {
  hint: HintTarget[] | null;
  hintGuide: HintGuide | null;
  front: FrontCustomer | null;
  anchor: { x: number; y: number } | null;
  hover: InteractableId | null;
  use: InteractableId;
  locked: boolean;
  serve: true;
  pause: boolean;
  /** The pace of the days changed (settings): customers come and lose patience at the new speed. */
  pace: Pace;
  /** A full-screen window (a console, the shop...) hides the view: the game only needs a few frames a second, so typing and dragging stay smooth. */
  cover: boolean;
  clock: number;
  patience: { orderId: string; left: number } | null;
  gaveUp: string;
  closed: true;
  knock: true;
  door: boolean;
  /** The player pulled the shutter lever while the window is open: ask whether to close up for the day. */
  closeShopAsk: true;
  /** The player said yes to closing up: the game runs the closing (shutter, awning, the line leaves) and then sends closeShopDone. */
  closeUp: true;
  closeShopDone: true;
  /** The closing-up scene is running (true) or over (false): the app shows a caption under the view. */
  packing: boolean;
  /** The window shutter is up (true: the shop is open and the clock runs) or down (false), sent when it changes and at the start. */
  shopOpen: boolean;
  managerDone: true;
  lock: true;
  /** Touch screens (8.1b): the game stops using the mouse and listens to the on-screen controls. */
  touch: boolean;
  touchMove: { x: number; y: number };
  touchLook: { dx: number; dy: number };
  touchUse: true;
  lockFailed: true;
  tour: InteractableId | null;
  /** An upgrade was bought or put on: build the truck again with this look (9.20). */
  look: TruckLookInput;
  /** The truck parks at another place (9.22): the game builds it in the same page, with no reload. */
  place: PlaceId;
  snapshotRequest: true;
  snapshots: Record<string, string>;
  arrive: true;
  step: true;
  weather: number;
  thunder: true;
  lookClock: boolean;
  /** The player flicked the light switch (L): the lamps are now on (true) or off (false). */
  lights: boolean;
  managerFocus: boolean;
  outside: boolean;
  showcase: boolean;
  filmShot: string | null;
  dev: DevCommand;
  devStats: DevStats;
};

type Listener<T> = (payload: T) => void;

/** A tiny typed event emitter. */
export class Emitter<Events extends Record<string, unknown>> {
  // Typed by on()/emit(); stored loosely inside.
  private listeners = new Map<keyof Events, Set<Listener<never>>>();
  private lastPayloads = new Map<keyof Events, unknown>();

  on<K extends keyof Events>(event: K, listener: Listener<Events[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) this.listeners.set(event, (set = new Set()));
    set.add(listener as Listener<never>);
    return () => set.delete(listener as Listener<never>);
  }

  emit<K extends keyof Events>(event: K, payload: Events[K]): void {
    this.lastPayloads.set(event, payload);
    for (const listener of [...(this.listeners.get(event) ?? [])]) (listener as Listener<Events[K]>)(payload);
  }

  /** The last payload sent for an event (for a listener that joins late, e.g. the game on load). */
  last<K extends keyof Events>(event: K): Events[K] | undefined {
    return this.lastPayloads.get(event) as Events[K] | undefined;
  }
}

export class TruckBridge extends Emitter<TruckEvents> {}
