import * as THREE from 'three';
import { inkColour } from '../game/truck/colour';
import { strollerAt, strollersAt, type Stroller } from '../game/truck/strollers';
import { buildCustomer, buildManager, buildTruck, lightFromLamps } from '../game/truck/build';
import { buildGrandpa } from '../game/truck/character';
import { buildExterior } from '../game/truck/exterior';
import { kindFor, lookFor, type Look } from '../game/truck/looks';
import { LookPass } from '../game/truck/lookPass';
import { setTruckLook, type TruckLookInput } from '../game/truck/look';
import { buildPlace } from '../game/truck/scenery';
import type { CustomerLook } from '../sql-core/truck/orders';
import { PLACES, type PlaceId } from '../sql-core/truck/places';
import type { Sky } from '../game/truck/sky';
import { CLOSING, OPENING } from '../sql-core/truck/day';
import { lampsOn, outdoorGlow, skyAt } from '../game/truck/sky';
import { GROUND_Y } from '../game/truck/world';
import { groundHeight } from '../game/truck/terrain';
import { buildGarageRoom, type GarageRoom } from '../game/garage/garageRoom';
import { buildCityMap } from '../game/truck/cityMap';
import { GARAGE_SPOT, MAP_SPOT, FIGURE_SPOT, SECTIONS, cameraFor, placeSpot, type SectionId } from './workshop';

/** Where customers stand in the queue at the serving window (the game's line, world.ts). */
const QUEUE_SPOTS = [
  { x: 0.3, z: -1.8 },
  { x: 0.5, z: -2.85 },
  { x: 0.7, z: -3.9 },
];
const skyAtNow = (at: number): Sky => skyAt(OPENING + at * (CLOSING - OPENING));
/** The lowest the camera and its target may go: just above the ground (so Q can take you right down to the wheels). */
const MIN_Y = -0.3;
export type Label = { section: SectionId; text: string; pos: THREE.Vector3; sub?: boolean };
type Mode = 'outside' | 'inside';
/** The two ways to look: the plain design view (even light, nothing hidden) or the in-game view (the game's sun, sky, shade and shadows). */
export type View = 'plain' | 'game';
/** Times of the game's day to see the in-game view at (0 = opening, 1 = closing). */
export const TIMES = [
  { label: 'Morning 10:00', at: 0 },
  { label: 'Noon', at: 0.35 },
  { label: 'Afternoon', at: 0.62 },
  { label: 'Sunset', at: 0.82 },
  { label: 'Night', at: 1 },
] as const;

/**
 * The workshop's flat world: every 3D thing of the game laid out in rows on one floor, so the developer
 * can fly round and look at it without playing. It owns its renderer and stops drawing when paused
 * (the curriculum page) so nothing runs in the background.
 */
// The same light shares as the game (TruckGame.ts), so the Workshop's In-game view looks like the game.
const AMBIENT_SHARE = 0.22;
const HEMI_SHARE = 0.45;
const GROUND_BOUNCE = 0x4a3a2a;

export class WorkshopViewer {
  readonly labels: Label[] = [];
  private readonly renderer = new THREE.WebGLRenderer({ antialias: false });
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(55, 1, 0.1, 1500);
  private readonly look = new LookPass();
  private readonly ambient = new THREE.AmbientLight(0xffffff, 0.5 * Math.PI);
  private readonly hemi = new THREE.HemisphereLight(0xcfe6ff, GROUND_BOUNCE, 0.38 * Math.PI);
  private readonly sun = new THREE.DirectionalLight(0xffffff, 0.7 * Math.PI);
  private readonly indoor = { value: 1 };
  private view: View = 'plain';
  private timeAt = 0.35;
  private sunDir = new THREE.Vector3(0.4, 1, 0.6).normalize();
  private sunPower = 0;
  private sunColour = new THREE.Color(0xffffff);
  private shadowReach = 0;
  /** The plain view's floor, and the places laid out in a row (both hidden in the in-game view). */
  private floor!: THREE.Mesh;
  private placeRow: THREE.Group[] = [];
  /** The in-game view: the chosen place built round the truck like in the game, with people queuing at the window. */
  private gamePlace: THREE.Group | null = null;
  private gamePlaceId: PlaceId = 'park';
  private queue: THREE.Group | null = null;
  /** People strolling about the place, as in the game (strollers.ts). */
  private strolling: { s: Stroller; model: ReturnType<typeof buildCustomer> }[] = [];
  private setPlaceSky: ((sky: Sky) => void) | null = null;
  private updatePlace: ((time: number, rain: number) => void) | null = null;
  private clock = 0;
  private readonly target = new THREE.Vector3(0, 1, 0);
  private yaw = 0;
  private pitch = 0.4;
  private dist = 11;
  private frame = 0;
  private paused = false;
  private truck: THREE.Group | null = null;
  private exterior: THREE.Group | null = null;
  private mode: Mode = 'outside';
  private lookInput: TruckLookInput = {};
  private readonly keys = new Set<string>();
  private cartoons: THREE.Mesh[] = [];
  /** The figure on the stage (customers, characters) and the turntable under it. */
  private figure: THREE.Object3D | null = null;
  /** True when the camera only turns round one thing (a figure): no sliding, no free flying. */
  private locked = false;
  autoTurn = false;
  private readonly offs: (() => void)[] = [];
  private readonly observer: ResizeObserver;
  private tween: { t: number; from: [THREE.Vector3, number, number, number]; to: [THREE.Vector3, number, number, number] } | null = null;
  private last = performance.now();
  /** Called each frame with the projected labels (px) so the page can draw them. */
  onLabels: (items: { text: string; x: number; y: number; sub: boolean; section: SectionId }[]) => void = () => {};
  active: SectionId = 'trucks';

  constructor(private readonly parent: HTMLElement) {
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.className = 'workshop-canvas';
    parent.appendChild(this.renderer.domElement);
    this.scene.background = inkColour('peach');
    this.sun.position.set(30, 60, 40);
    this.sun.shadow.mapSize.set(4096, 4096);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.radius = 3;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 400;
    this.scene.add(this.ambient, this.hemi, this.sun, this.sun.target);

    // The flat floor everything stands on.
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshLambertMaterial({ color: inkColour('concrete') }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.5;
    this.floor = floor;
    this.scene.add(floor);

    this.buildTrucks();
    this.buildStage();
    this.buildPlaces();
    this.buildGarage();
    this.buildCityModel();
    this.applyView();

    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(parent);
    this.resize();
    this.bind();
    this.goTo('trucks', false);
    this.loop();
  }

  // ── Building ────────────────────────────────────────────────────────────────────────

  private rebuildTruckModels(): void {
    for (const g of [this.truck, this.exterior]) {
      if (!g) continue;
      this.scene.remove(g);
      g.traverse((o) => ((o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined)?.dispose());
    }
    setTruckLook(this.lookInput);
    this.truck = buildTruck();
    lightFromLamps(this.truck, this.indoor); // lit by its lamps like in the game (in the in-game view)
    this.exterior = buildExterior();
    this.scene.add(this.truck, this.exterior);
    this.applyMode();
    this.applyView();
  }

  private buildTrucks(): void {
    this.rebuildTruckModels();
    this.labels.push({ section: 'trucks', text: 'Query Truck: outside / inside (buttons on the right)', pos: new THREE.Vector3(0, 6.2, 0) });
  }

  /** Outside: the shell only. Inside: the interior only (its roof is skipped by standing the camera inside). */
  private applyMode(): void {
    // In the in-game view the truck is whole, as in the game: the shell with its awning and the inside together.
    const whole = this.view === 'game';
    if (this.truck) this.truck.visible = whole || this.mode === 'inside';
    if (this.exterior) this.exterior.visible = whole || this.mode === 'outside';
  }

  /** Inside the truck the camera stands at the middle, eye height, and turns: `yaw` 0 = serving window, π = back counter, ±π/2 = the ends. */
  setMode(mode: Mode, yaw = Math.PI): void {
    this.mode = mode;
    this.applyMode();
    this.camera.fov = mode === 'inside' ? 80 : 55;
    this.camera.updateProjectionMatrix();
    if (mode === 'inside') this.flyTo(new THREE.Vector3(0, 1.6, 0), 0.1, yaw, 0.9, true);
    else this.goTo('trucks');
  }

  /** Plain design view or the in-game view (the game's own light, sky, shade and shadows). */
  setView(view: View, time = this.timeAt): void {
    this.view = view;
    this.timeAt = time;
    this.applyView();
  }

  /** Sets the lights, sky, shadows and the inside's light to the chosen view. Called again whenever something new is built. */
  private applyView(): void {
    const game = this.view === 'game';
    if (game) {
      const sky = skyAt(OPENING + this.timeAt * (CLOSING - OPENING));
      this.scene.background = new THREE.Color(sky.sky);
      this.scene.fog = new THREE.Fog(sky.sky, 18, 80); // the game's own haze
      this.ambient.intensity = sky.ambient * AMBIENT_SHARE * Math.PI;
      this.hemi.color.set(sky.sky);
      this.hemi.intensity = sky.ambient * HEMI_SHARE * Math.PI;
      this.sun.color.set(sky.sunColour);
      this.sun.intensity = sky.sunLight * 2.5 * Math.PI;
      const up = (Math.max(sky.elevation, 5) * Math.PI) / 180;
      this.sunDir.set(sky.across, Math.sin(up), -Math.cos(up)).normalize();
      this.sunPower = sky.elevation > -2 ? Math.min(1, sky.sunLight) : 0;
      this.sunColour.set(sky.sunColour);
      this.indoor.value = 0.35;
    } else {
      this.scene.background = inkColour('peach');
      this.scene.fog = null;
      this.ambient.intensity = 0.5 * Math.PI;
      this.hemi.color.set(0xcfe6ff);
      this.hemi.intensity = 0.38 * Math.PI;
      this.sun.color.set(0xffffff);
      this.sun.intensity = 0.7 * Math.PI;
      this.sunDir.set(30, 60, 40).normalize();
      this.sunPower = 0;
      this.indoor.value = 1;
    }
    this.floor.visible = !game;
    for (const g of this.placeRow) g.visible = !game;
    this.applyMode();
    if (game) this.showGamePlace(skyAtNow(this.timeAt));
    else this.hideGamePlace();
    this.sun.castShadow = game;
    this.shadowReach = 0;
    const night = game ? skyAt(OPENING + this.timeAt * (CLOSING - OPENING)).lamps : 0;
    this.scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && !o.userData.noShadow) {
        o.castShadow = game;
        o.receiveShadow = game;
      }
      const light = o as THREE.Light;
      if (light.isLight && light.userData.lamp) {
        const base = (light.userData.base as number) ?? 1;
        // The outdoor lights shine only when it is dark (or raining); the ceiling lamps switch themselves, as in the game.
        light.intensity = light.userData.night ? (game ? base * outdoorGlow(night, 0) * Math.PI * 2 : 0) : base * (game ? (1 + 0.5 * night) * lampsOn(night, 0) : 0.35) * Math.PI;
      }
    });
  }

  /** Parks the truck at another place (the in-game view). */
  setGamePlace(id: PlaceId): void {
    this.gamePlaceId = id;
    if (this.view === 'game') this.applyView();
  }

  /** The place round the truck, and a few customers in the queue at the window, as in the game. */
  private showGamePlace(sky: Sky): void {
    if (!this.gamePlace || this.gamePlace.userData.id !== this.gamePlaceId) {
      this.hideGamePlace();
      const place = buildPlace(this.gamePlaceId);
      place.userData.id = this.gamePlaceId;
      this.gamePlace = place;
      this.setPlaceSky = place.userData.setSky as (sky: Sky) => void;
      this.updatePlace = place.userData.update as (time: number, rain: number) => void;
      this.scene.add(place);
      const queue = new THREE.Group();
      const kinds: CustomerLook[] = ['student', 'runner', 'office'];
      QUEUE_SPOTS.forEach((spot, i) => {
        const model = buildCustomer(kinds[i % kinds.length], 11 + i * 7);
        model.root.position.set(spot.x, GROUND_Y + groundHeight(this.gamePlaceId, spot.x, spot.z), spot.z);
        model.root.rotation.y = Math.PI; // facing the window
        queue.add(model.root);
      });
      this.strolling = strollersAt(this.gamePlaceId).map((s) => {
        const model = buildCustomer((['student', 'runner', 'painter', 'office', 'grandpa'] as CustomerLook[])[s.seed % 5], s.seed);
        queue.add(model.root);
        return { s, model };
      });
      this.queue = queue;
      this.scene.add(queue);
    }
    this.setPlaceSky?.(sky);
  }

  private hideGamePlace(): void {
    for (const g of [this.gamePlace, this.queue]) {
      if (!g) continue;
      this.scene.remove(g);
      g.traverse((o) => ((o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined)?.dispose());
    }
    this.gamePlace = null;
    this.queue = null;
    this.strolling = [];
  }

  setLook(look: TruckLookInput): void {
    this.lookInput = look;
    this.rebuildTruckModels();
  }

  /** Grandpa's garage: the room, the truck and both people, as at the end of the story (the door shut). */
  private garage: GarageRoom | null = null;
  private buildGarage(): void {
    const root = new THREE.Group();
    root.position.z = GARAGE_SPOT.z;
    this.garage = buildGarageRoom();
    root.add(this.garage.group, buildTruck(), buildExterior());
    const grandpa = buildGrandpa();
    grandpa.position.set(-3.9, GROUND_Y, -4.4);
    grandpa.rotation.y = Math.PI * 0.12;
    const manager = buildManager();
    manager.position.set(-0.4, GROUND_Y, -4.6);
    manager.rotation.y = -Math.PI * 0.1;
    root.add(grandpa, manager);
    this.scene.add(root);
  }

  /** The morning map's city (cityMap.ts), seen as a model: every miniature can be checked against the real place. */
  private buildCityModel(): void {
    const city = buildCityMap();
    city.position.set(MAP_SPOT.x, 0, MAP_SPOT.z);
    this.scene.add(city);
  }

  /** The turntable the figures stand on (customers and characters are shown one at a time, on it). */
  private buildStage(): void {
    for (const spot of Object.values(FIGURE_SPOT)) {
      const disk = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.12, 32), new THREE.MeshLambertMaterial({ color: inkColour('inkSoft') }));
      disk.position.set(spot.x, -0.41, spot.z);
      this.scene.add(disk);
    }
  }

  private clearFigure(): void {
    if (!this.figure) return;
    this.scene.remove(this.figure);
    this.figure.traverse((o) => ((o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined)?.dispose());
    this.figure = null;
    this.cartoons = [];
  }

  private placeFigure(root: THREE.Object3D, spot: { x: number; z: number }): void {
    this.clearFigure();
    root.position.set(spot.x, 0, spot.z);
    root.rotation.y = Math.PI; // facing the camera, which starts at +z
    this.figure = root;
    this.scene.add(root);
    this.applyView();
  }

  /** Show one customer: the order's look and seed decide who it is (as in the game). Returns what was built. */
  showCustomer(kind: CustomerLook, seed: number): { figure: 'person' | 'cartoon'; look: Look | null } {
    this.active = 'customers';
    const model = buildCustomer(kind, seed);
    this.placeFigure(model.root, FIGURE_SPOT.customers);
    if (model.card) this.cartoons = [model.card.mesh];
    const figure = kindFor(seed);
    this.focusFigure('customers');
    return { figure, look: figure === 'person' ? lookFor(kind, seed) : null };
  }

  /** Show one of the story characters. */
  showCharacter(name: 'grandpa' | 'manager'): void {
    this.active = 'characters';
    this.placeFigure(name === 'grandpa' ? buildGrandpa() : buildManager(), FIGURE_SPOT.characters);
    this.focusFigure('characters');
  }

  private focusFigure(where: 'customers' | 'characters'): void {
    const spot = FIGURE_SPOT[where];
    this.locked = true;
    const target = new THREE.Vector3(spot.x, 1.0, spot.z);
    if (this.target.distanceTo(target) < 0.01) return; // already looking at it: keep the player's turn
    this.flyTo(target, 0.12, 0, 3.6, true);
  }

  private buildPlaces(): void {
    PLACES.forEach((place, i) => {
      const g = buildPlace(place.id);
      const spot = placeSpot(i);
      g.position.set(spot.x, 0, spot.z);
      this.placeRow.push(g);
      this.scene.add(g);
      this.labels.push({ section: 'places', text: `${place.icon} ${place.name.en}`, pos: new THREE.Vector3(spot.x, 12, spot.z - 40) });
    });
  }

  // ── Camera ──────────────────────────────────────────────────────────────────────────

  /** Fly to one of the five places (the places section's own list). */
  goToPlace(index: number): void {
    this.active = 'places';
    this.locked = false;
    if (this.view === 'game') {
      // In-game view: the row of places is hidden; the truck is parked at the chosen place, so look at it from the serving window.
      this.setGamePlace(PLACES[index].id);
      this.flyTo(new THREE.Vector3(0, 1.2, 0), 0.22, Math.PI, 17, true);
      return;
    }
    const spot = placeSpot(index);
    this.flyTo(new THREE.Vector3(spot.x, 0, spot.z - 30), 0.5, 0, 75, true);
  }

  goTo(id: SectionId, animate = true): void {
    this.active = id;
    this.locked = id === 'customers' || id === 'characters';
    const s = SECTIONS.find((x) => x.id === id);
    if (!s?.focus) return;
    if (this.mode === 'inside') this.setMode('outside');
    if (this.locked) return; // the figures are placed by showCustomer / showCharacter
    const cam = cameraFor(s);
    // The truck is first seen from its serving-window side (−z), where the awning is.
    this.flyTo(new THREE.Vector3(...cam.target), 0.3, id === 'trucks' ? Math.PI : 0, s.focus.distance, animate);
  }

  private flyTo(target: THREE.Vector3, pitch: number, yaw: number, dist: number, animate: boolean): void {
    if (!animate) {
      this.target.copy(target);
      [this.pitch, this.yaw, this.dist] = [pitch, yaw, dist];
      return;
    }
    this.tween = { t: 0, from: [this.target.clone(), this.pitch, this.yaw, this.dist], to: [target, pitch, yaw, dist] };
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (!paused) this.last = performance.now();
  }

  private bind(): void {
    const el = this.renderer.domElement;
    let drag: { x: number; y: number; pan: boolean } | null = null;
    const down = (e: PointerEvent) => {
      drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey };
      el.setPointerCapture(e.pointerId);
      this.tween = null;
    };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag.x = e.clientX;
      drag.y = e.clientY;
      // Like the in-game ghost (owner, 8 Dec 2026): dragging turns the view on the spot; only the figure stages orbit.
      this.turn(-dx * 0.005, dy * 0.005);
    };
    const up = () => (drag = null);
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (this.locked) this.dist = Math.max(1.6, Math.min(7, this.dist * Math.exp(e.deltaY * 0.0012)));
      // Free flying: the wheel sets how fast you fly.
      else this.flySpeed = Math.max(1, Math.min(80, this.flySpeed * Math.exp(-e.deltaY * 0.0012)));
    };
    const key = (e: KeyboardEvent, on: boolean) => {
      if ((e.target as HTMLElement)?.tagName === 'SELECT' || (e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (on) this.keys.add(e.key.toLowerCase());
      else this.keys.delete(e.key.toLowerCase());
    };
    const kd = (e: KeyboardEvent) => key(e, true);
    const ku = (e: KeyboardEvent) => key(e, false);
    const ctx = (e: Event) => e.preventDefault();
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('contextmenu', ctx);
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    this.offs.push(
      () => el.removeEventListener('pointerdown', down),
      () => el.removeEventListener('pointermove', move),
      () => el.removeEventListener('pointerup', up),
      () => el.removeEventListener('wheel', wheel),
      () => el.removeEventListener('contextmenu', ctx),
      () => window.removeEventListener('keydown', kd),
      () => window.removeEventListener('keyup', ku),
    );
  }

  /** How fast the free camera flies (m/s); the wheel changes it. */
  private flySpeed = 8;

  /**
   * Turn the view. Free flying turns on the spot (the camera stays where it is and the point it orbits moves); a figure on its stage
   * turns round the figure; inside the truck the camera is already at the target.
   */
  private turn(dyaw: number, dpitch: number): void {
    const inside = this.mode === 'inside' && this.active === 'trucks';
    const before = this.camera.position.clone();
    this.yaw += dyaw;
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch + dpitch));
    if (this.locked || inside) return;
    const cp = Math.cos(this.pitch);
    const offset = new THREE.Vector3(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp);
    this.target.copy(before).addScaledVector(offset, -this.dist);
  }

  /** Slide the target along the screen's right and forward directions. */
  private pan(right: number, forward: number): void {
    if (this.locked) return;
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    this.target.x += right * cos + forward * sin;
    this.target.z += -right * sin + forward * cos;
  }

  private resize(): void {
    const w = Math.max(1, this.parent.clientWidth);
    const h = Math.max(1, this.parent.clientHeight);
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.look.setSize(Math.round(w * this.renderer.getPixelRatio()), Math.round(h * this.renderer.getPixelRatio()), this.renderer.getPixelRatio());
  }

  // ── Frame ───────────────────────────────────────────────────────────────────────────

  private loop = (): void => {
    this.frame = requestAnimationFrame(this.loop);
    if (this.paused) return;
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    if (this.tween) {
      this.tween.t = Math.min(1, this.tween.t + dt / 0.9);
      const k = 1 - Math.pow(1 - this.tween.t, 3);
      const { from, to } = this.tween;
      this.target.lerpVectors(from[0], to[0], k);
      this.pitch = from[1] + (to[1] - from[1]) * k;
      this.yaw = from[2] + (to[2] - from[2]) * k;
      this.dist = from[3] * Math.pow(to[3] / from[3], k);
      if (this.tween.t >= 1) this.tween = null;
    }
    // Flying as in the game's ghost: WASD (or the arrows) walk along the view, Space (or E) up, Shift (or Q) down.
    const speed = this.flySpeed * dt;
    const k = this.keys;
    if (k.has('w') || k.has('arrowup')) this.pan(0, -speed);
    if (k.has('s') || k.has('arrowdown')) this.pan(0, speed);
    if (k.has('a') || k.has('arrowleft')) this.pan(-speed, 0);
    if (k.has('d') || k.has('arrowright')) this.pan(speed, 0);
    if (!this.locked && (k.has('shift') || k.has('q')) && this.camera.position.y > MIN_Y + 1e-3) this.target.y -= speed; // stops when the camera is on the ground
    if (!this.locked && (k.has(' ') || k.has('e'))) this.target.y += speed;
    if (this.autoTurn && this.locked) this.yaw += dt * 0.6;

    // Orbit: inside the truck the camera is at the target and looks outwards.
    const cp = Math.cos(this.pitch);
    const offset = new THREE.Vector3(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp);
    if (this.mode === 'inside' && this.active === 'trucks' && !this.tween) {
      this.camera.position.copy(this.target);
      this.camera.lookAt(this.target.clone().addScaledVector(offset, -1));
    } else {
      this.camera.position.copy(this.target).addScaledVector(offset, this.dist);
      if (this.camera.position.y < MIN_Y) {
        // On the ground: carry the target up with the camera, so Q stops at the ground instead of the orbit fighting it.
        this.target.y += MIN_Y - this.camera.position.y;
        this.camera.position.y = MIN_Y;
      }
      this.camera.lookAt(this.target);
    }
    // A near plane that grows with the distance keeps the depth precise, so flat patches on the ground do not shimmer.
    const near = this.mode === 'inside' ? 0.05 : this.locked ? Math.max(0.1, Math.min(4, this.dist * 0.02)) : 0.1;
    if (Math.abs(near - this.camera.near) > 1e-4) {
      this.camera.near = near;
      this.camera.far = 1500;
      this.camera.updateProjectionMatrix();
    }
    this.clock += dt;
    if (this.view === 'game') this.updatePlace?.(this.clock, 0);
    for (const { s, model } of this.strolling) {
      const p = strollerAt(s, this.clock);
      model.root.position.set(p.x, GROUND_Y + groundHeight(this.gamePlaceId, p.x, p.z), p.z);
      model.root.rotation.y = p.yaw;
      const swing = p.walking ? Math.sin(this.clock * 6 + s.seed) * 0.5 : 0;
      model.legs[0].rotation.x = swing;
      model.legs[1].rotation.x = -swing;
      model.arms[0].rotation.x = -swing * 0.8;
      model.arms[1].rotation.x = swing * 0.8;
      if (model.card) model.card.mesh.rotation.y = Math.atan2(this.camera.position.x - p.x, this.camera.position.z - p.z) - model.root.rotation.y;
    }
    this.garage?.update(this.clock, 0);
    // The sun's shadow window follows what is being looked at (a wide one for the rows of places).
    this.sun.position.copy(this.target).addScaledVector(this.sunDir, 120);
    this.sun.target.position.copy(this.target);
    if (this.view === 'game') {
      const reach = Math.round(Math.max(40, Math.min(90, this.dist * 0.9 + 30)) / 2) * 2;
      if (reach !== this.shadowReach) {
        const cam = this.sun.shadow.camera;
        [cam.left, cam.right, cam.top, cam.bottom] = [-reach, reach, reach, -reach];
        cam.updateProjectionMatrix();
        this.shadowReach = reach;
      }
      this.camera.updateMatrixWorld();
      const p = this.camera.position.clone().addScaledVector(this.sunDir, 300).project(this.camera);
      const edge = Math.max(Math.abs(p.x), Math.abs(p.y));
      const strength = p.z < 1 ? this.sunPower * (1 - Math.max(0, edge - 0.9) * 5) : 0;
      this.look.setSun(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5, Math.max(0, strength), this.sunColour);
    } else this.look.setSun(0.5, 0.5, 0);
    for (const card of this.cartoons) card.lookAt(this.camera.position.x, card.position.y, this.camera.position.z);
    this.look.render(this.renderer, this.scene, this.camera);
    this.emitLabels();
  };

  private emitLabels(): void {
    const w = this.parent.clientWidth;
    const h = this.parent.clientHeight;
    const out: { text: string; x: number; y: number; sub: boolean; section: SectionId }[] = [];
    const v = new THREE.Vector3();
    for (const l of this.labels) {
      if (l.section !== this.active) continue;
      if (l.section === 'places' && this.view === 'game') continue; // the row of places is hidden in-game
      v.copy(l.pos).project(this.camera);
      if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) continue;
      if (l.sub && this.camera.position.distanceTo(l.pos) > 14) continue;
      out.push({ text: l.text, x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, sub: !!l.sub, section: l.section });
    }
    this.onLabels(out);
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.offs.forEach((off) => off());
    this.look.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
