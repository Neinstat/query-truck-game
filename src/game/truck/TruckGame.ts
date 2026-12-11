/**
 * The food truck (docs/GAME_DESIGN.md §14.8), first person in 3D:
 * WASD to walk inside the truck, the mouse to look (pointer lock; dragging also works), and E or a
 * click to use what the crosshair is on. Talks to React only through the TruckBridge.
 */
import { getLook } from './lookSettings';
import * as THREE from 'three';
import {
  arrivalTime,
  CLOSING,
  GAME_MINUTES_PER_SECOND,
  KNOCK_TIME,
  OPENING,
  QUIET_SPEEDUP,
} from '../../sql-core/truck/day';
import type { CustomerLook } from '../../sql-core/truck/orders';
import { inkColour } from './colour';
import type { DevCommand, HintGuide, HintTarget, TruckBridge } from './bridge';
import { Outline, meshesInBox, meshesOf } from './outline';
import { GIVE_UP_HOLD, patienceMinutes, TruckQueue, type QueueCustomer } from './queue';
import { inTruckZone, setSolids, personAt, strollerAt, strollersAt, type Stroller } from './strollers';
import { alongPath, ambientSeats, DineIn, stepAside, type Diner } from './dineIn';
import { filmAt, shotSpan } from './cinematic';
import { buildCustomer, buildManager, buildTruck, lightFromLamps, type CustomerModel } from './build';
import { articulate } from './character';
import { gaitFor } from './gait';
import { Clouds } from './clouds';
import { getGraphics, limitsFor, onGraphics } from './graphicsSettings';
import { mergeStatic } from './mergeStatic';
import { buildPlace } from './scenery';
import { buildExterior } from './exterior';
import { setTruckLook, type TruckLookInput } from './look';
import { Rain } from './rain';
import { PACE_RULES, type Pace } from '../../sql-core/truck/pace';
import { hashString, planShowers, rainAt, type Shower } from './weather';
import type { PlaceId } from '../../sql-core/truck/places';
import { LookPass } from './lookPass';
import { outdoorGlow, skyAt } from './sky';
import { groundHeight } from './terrain';

/**
 * People walking about in the background (owner, 11 Dec 2026: they still jumped when they neared objects and looked disordered, and
 * with the release this close the walkers were taken out). The seated people and the queue stay. Set to true to bring them back.
 */
const AMBIENT_WALKERS = false;

/** Where the Manager's walk starts (far along the yard), where he waits at the door, and how fast he walks (m/s). */
const MANAGER_FROM_X = TRUCK.length / 2 + 12;
const MANAGER_WAIT_X = TRUCK.length / 2 + 0.7;
/** Where he waits across the yard: level with the door's free edge, 0.85 m to the side (the hinge is on the other side). */
const MANAGER_SIDE_Z = 0.85;
const MANAGER_SPEED = 1.5;
import {
  aimedInteractable,
  CLOCK3D,
  pushFromDoor,
  walkable,
  rayBox,
  EYE_Y,
  FACING_TRUCK,
  GROUND_Y,
  lookAtAngles,
  lookDirection,
  queuePosition,
  TOUR_STOPS,
  START,
  TRUCK,
  walkStep,
  MANAGER_AT,
  eyeHeight,
  isOutside,
  type InteractableId,
  INTERACTABLE_BOXES,
  PLACE_PROPS,
  BACK_PROPS,
  propRadius,
} from './world';
import { TourMarker } from './tourMarker';

/** Around the wall clock's face, for "is the player looking at it?". */
const CLOCK_BOX = {
  min: { x: CLOCK3D.x - CLOCK3D.r, y: CLOCK3D.y - CLOCK3D.r, z: CLOCK3D.z - 0.06 },
  max: { x: CLOCK3D.x + CLOCK3D.r, y: CLOCK3D.y + CLOCK3D.r, z: CLOCK3D.z + 0.02 },
};
const lookingAt = (eye: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, box: typeof CLOCK_BOX, reach: number) => {
  const t = rayBox(eye, dir, box);
  return t !== null && t <= reach;
};

/** The grey-blue a rainy sky turns towards. */
const RAIN_SKY = new THREE.Color(0.5, 0.55, 0.62);

/** Sharp on high-density screens, but never more than 2× (light on the GPU). */
/** Behind a full-screen window the world is drawn about 4 times a second. */
const COVERED_FRAME_MS = 250;
/** Light shares (owner, 7 Dec 2026: shading looked flat). Less even ambient, more sky-over-ground light with a dark ground bounce, so faces
 * that look down (undersides of benches, tables, awnings) are clearly darker than faces that look up. Steady: no screen-space effect. */
const AMBIENT_SHARE = 0.22;
const HEMI_SHARE = 0.45;
const GROUND_BOUNCE = 0x4a3a2a;
const LOOKS_FOR_STROLL = ['student', 'runner', 'painter', 'office', 'grandpa'] as const;
const MOUSE_SENSITIVITY = 0.0024;
const TOUCH_SENSITIVITY = 0.005;
/** The camera's field of view: normally, zoomed in during the truck tour, and for the guide's pictures. */
const FOV = 70;
const TOUR_FOV = 62;
const PICTURE_FOV = 42;
const MAX_PITCH = 1.25;

type Pose = { x: number; y: number; z: number; yaw: number; pitch: number };

/** A stop of the truck tour as a camera pose. */
function stopPose(object: InteractableId): Pose | null {
  const stop = TOUR_STOPS.find((s) => s.object === object);
  if (!stop) return null;
  return { ...stop.eye, ...lookAtAngles(stop.eye, stop.target) };
}

/** The shortest way from one angle to another. */
const angleStep = (from: number, to: number) => {
  const d = (((to - from + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return d;
};

/** One of today's customers: their order id, and how they look. */
export type DayCustomer = { id: string; look: CustomerLook };

export class TruckGame {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.05, 120);
  /** A dark veil just in front of the camera, for the title film's fades between shots. */
  private readonly veil = new THREE.Mesh(
    new THREE.PlaneGeometry(4, 4),
    new THREE.MeshBasicMaterial({ color: '#1a2036', transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }),
  );
  /** The title film's view is pushed right, clear of the title card (0 = centred). */
  private filmOffset = 0;
  private readonly look = new LookPass();
  private readonly ambient = new THREE.AmbientLight(0xffffff, 0.8 * Math.PI);
  private readonly sun = new THREE.DirectionalLight(0xffffff, 0.4 * Math.PI);
  /** Sky above, warm ground below: shading that follows the surface instead of one flat light. */
  private readonly hemi = new THREE.HemisphereLight(0xcfe6ff, GROUND_BOUNCE, 0.3 * Math.PI);
  /** A warm light inside the truck that comes on as it gets dark. */
  private readonly inside = new THREE.PointLight(0xffd9a0, 0, 7, 1.2);
  private setSky: (sky: ReturnType<typeof skyAt>) => void = () => {};
  private updatePlace: (time: number, rain: number) => void = () => {};
  private readonly rain = new Rain();
  private readonly clouds = new Clouds();
  private skyLamps = 0;
  private showers: Shower[] = [];
  private rainAmount = 0;
  private lastWeather = -1;
  /** Seconds of real time since the game started (animations that run even while paused). */
  private time = 0;
  private flash = 0;
  private flashLight = 0;
  private nextThunder = 20;
  private lastStep = 0;
  // Developer mode (DevPanel): clock speed, forced rain, walking anywhere, and stats.
  private devSpeed = 1;
  private devRain: number | null = null;
  private devSpawn = false;
  private noclip = false;
  /** Developer ghost mode (see DevCommand 'ghost'): flying, and no duties. */
  private ghost = false;
  private ghostY = EYE_Y;
  private flying = { up: false, down: false };
  private statsOn = false;
  private panelOpen = false;
  private lookingAtClock = false;
  /** The title screen: the camera circles the truck outside. */
  private showcase = false;
  /** The hour of the title film's sky (see `rollFilmHour`). */
  private filmHour = OPENING;
  /** The film held on one shot (the backstory): where it starts, how long it is, and since when. */
  private filmPin: { start: number; seconds: number; since: number } | null = null;
  /** Where the truck parks today (its customers' route comes with it). */
  private place: PlaceId = 'park';
  private steam: THREE.Object3D[] = [];
  private setOpenSign: (open: boolean) => void = () => {};
  private signOpen = true;
  private statsClock = 0;
  private statsFrom = 0;
  private frames = 0;
  private lastSkyMinute = -1;
  /** The outdoor light switch: null = the lights decide by themselves (dark or rain), otherwise the player's choice. */
  private lampOverride: boolean | null = null;
  private lampLit = 0;
  /** Where the sun is (a direction from the world's middle), how hard it shines and its colour: for the glare in the picture. */
  private sunDir = new THREE.Vector3(0, 1, -1).normalize();
  private sunPower = 0;
  private readonly sunGlare = new THREE.Color(1, 0.86, 0.6);
  private readonly observer: ResizeObserver;
  private readonly offs: (() => void)[] = [];
  private frame = 0;
  private last = 0;
  /** The drawing resolution (device pixels per CSS pixel): it steps down by itself when the computer cannot keep 60 frames a second, and back up when there is room (see `adaptResolution`). */
  private ratio = limitsFor(getGraphics(), typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, typeof window !== 'undefined' && 'ontouchstart' in window).maxRatio;
  /** The most the graphics choice allows (graphicsSettings.ts): the resolution never goes above it, and the frames drawn a second never above `fpsCap`. */
  private maxRatio = this.ratio;
  /** What people must not walk into in this place (solids.ts). */
  private solids: ((x: number, z: number, margin?: number) => boolean) | undefined;
  /** Set when the computer stayed slow at the lowest resolution: rain and the shadow map are lightened (until the graphics choice changes). */
  private lite = false;
  private fpsCap = 60;
  private lastDrawn = 0;
  private frameMs = 16.7;
  private lastAdapt = 0;
  private noRaiseUntil = 0;
  private lastFrameAt = 0;
  private shadowDirty = true;
  private shadowFrame = 0;
  private shadowKey = '';
  private destroyed = false;

  private yaw: number = START.yaw;
  private pitch = -0.12;
  private at = { x: START.x as number, z: START.z as number };
  private keys = { forward: false, back: false, left: false, right: false };
  private dragging = false;
  private paused = false;
  /** A full-screen window hides the view (see bridge.ts 'cover'): draw rarely. */
  private covered = false;

  private showcaseShown = false;
  /** How busy the days are. */
  private pace: Pace = 'normal';
  private nextCoveredDraw = 0;
  /** The title film is showing the Manager shot: the back door is open and The Manager stands on the step. */
  private filmManager = false;
  /** The Manager's visit: he walks up from the yard, waits at the door (knocking), and walks off again. */
  private managerPhase: 'away' | 'coming' | 'waiting' | 'leaving' = 'away';
  /** How far along his walk he is (0 = at the far end of the yard, 1 = at the door). */
  private managerT = 0;
  /** The talk with him is on: the view turns to him (owner, 8 Dec 2026: show his scene before the SQL). */
  private focusManager = false;
  private wasOutside = false;
  /** How far back from the door he has stepped (he eases back to it when he leaves). */
  private aimed: InteractableId | null = null;
  /** A touch screen: no mouse capture; the on-screen controls drive the view. */
  private touch = false;

  private queue = new TruckQueue();
  private customers = new Map<QueueCustomer, CustomerModel>();
  /** Customers eating in (dineIn.ts), with their model and the cup on their table. */
  private dineIn = new DineIn('park');
  /** People already sitting on the place's benches when the day starts (dineIn.ts ambientSeats). */
  private sitters: { seat: ReturnType<typeof ambientSeats>[number]; model: CustomerModel }[] = [];
  /** People strolling about the place (strollers.ts), for life in the background. */
  private strollers: { s: Stroller; model: CustomerModel; person: number; born: number; sep: { x: number; z: number }; hidden?: boolean }[] = [];
  private strollTime = 0;
  private diners = new Map<Diner, { model: CustomerModel; cup: THREE.Object3D | null }>();
  /** Served customers who have already decided whether to sit down. */
  private decided = new WeakSet<QueueCustomer>();
  private nextOrder = 0;
  private frontOrderId: string | null = null;
  private hint: HintTarget[] | null = null;
  private lastHint = '';
  private readonly outline = new Outline();
  private outlineKey = '';
  private tourObject: InteractableId | null = null;
  /** The truck's clock: minutes since midnight. */
  private clock: number = OPENING;
  private lastClockMinute = -1;
  private lastPatience = '';
  private closed = false;
  private setWallClock: (minutes: number) => void = () => {};
  private setDoor: (open: number) => void = () => {};
  private manager!: THREE.Group;
  private truckGroup!: THREE.Group;
  private placeGroup!: THREE.Group;
  private lamps: THREE.Light[] = [];
  /** How much of the sky's soft light reaches the truck's inside (0 = only the lamps and the sun through the window light it). */
  private readonly indoor = { value: 0.35 };
  private exteriorGroup!: THREE.Group;
  private managerDone = false;
  private knocking = false;
  private doorTarget = 0;
  private doorAmount = 0;
  /** The window shutter (owner, 9 Dec 2026): a day starts with it down; rolling it up opens the shop, and the clock only runs then. */
  private shopOpened = false;
  private shutterAmount = 1;
  private shutterTarget = 1;
  private indoorOn = true;
  /** The lever was pulled to close up: the shutter comes down, the line walks away, then the summary. */
  private closingUp = false;
  /** The closing-up film has played: it plays once a day. */
  private closeFilmDone = false;
  private awningAmount = 1;
  private setAwning: (closed: number) => void = () => {};
  private closeDelay = 0;
  private setShutter: (closed: number) => void = () => {};
  private setSwitches: (indoorOn: boolean, outdoorOn: boolean) => void = () => {};
  private lastAnchor = '';
  private walkClock = 0;
  /**
   * The browser cannot capture the mouse at all here (e.g. an embedded preview): then moving the
   * mouse over the view looks around instead. Never used in a normal browser tab.
   */
  private lockUnavailable = typeof document !== 'undefined' && !('requestPointerLock' in HTMLElement.prototype);
  /**
   * The browser refused to capture the mouse (it does after Esc, which never counts as a click):
   * until the next click or key captures it, moving the mouse looks around anyway, with the
   * cursor hidden, so play feels the same.
   */
  private freeLook = false;
  /** The truck tour: where the camera is and where it is flying to (null: the player's own view). */
  private tourView: Pose | null = null;
  private tourTarget: Pose | null = null;
  private tourReturning = false;
  /** The white outline and arrow that point at the object the tour is explaining. */
  private readonly tourMarker = new TourMarker();

  /** All of today's customers, in the order they arrive (their place sets their arrival time). */
  private readonly allOrders: readonly DayCustomer[];
  /** Today's orders still to come (orders already served or missed today are skipped). */
  private readonly orders: readonly DayCustomer[];

  constructor(
    private readonly parent: HTMLElement,
    private readonly bridge: TruckBridge,
    /** Today's customers, and where the day stands on load: orders already handled, and the clock. */
    start: {
      orders: readonly DayCustomer[];
      handled: readonly string[];
      clock: number;
      managerDone?: boolean;
      /** Where the truck parks today (sql-core/truck/places.ts). */
      place?: PlaceId;
      /** Make it rain today whatever the day's weather (`?rain` in the address, for testing). */
      forceRain?: boolean;
      /** What the player's upgrades make the truck look like (7.2). */
      look?: TruckLookInput;
      /** How busy the days are (sql-core/truck/pace.ts); changes arrive on the bridge. */
      pace?: Pace;
    },
  ) {
    setTruckLook(start.look);
    this.managerDone = start.managerDone ?? false;
    this.allOrders = start.orders;
    this.orders = start.orders.filter((o) => !start.handled.includes(o.id));
    this.clock = Math.max(OPENING, start.clock);
    // A day already under way (a reload) has its window up; a fresh one starts with it down.
    this.shopOpened = start.clock > OPENING;
    this.bridge.emit('shopOpen', this.shopOpened);
    this.shutterTarget = this.shutterAmount = this.awningAmount = this.shopOpened ? 0 : 1;
    // The day's weather comes from its orders, so a reload brings the same showers.
    this.showers = planShowers(hashString(start.orders.map((o) => o.id).join('|')), start.forceRain);
    // Colours are used exactly as written (colour.ts); no conversion on output either.
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.domElement.className = 'truck-canvas';
    // Real shadows from the sun (9.21, owner: the game looked flat): the truck, the place and the people cast and receive them.
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // The sun's shadow map is redrawn a few times a second, not every frame (see `tickShadows`): it was half of all the drawing.
    this.renderer.shadowMap.autoUpdate = false;
    // Count every pass of a frame together (the developer panel shows draw calls).
    this.renderer.info.autoReset = false;
    parent.appendChild(this.renderer.domElement);

    this.scene.background = inkColour('peach');
    this.scene.fog = new THREE.Fog(inkColour('lilac'), 18, 80);
    // Neutral light so every colour stays itself at full light; the sky (sky.ts) changes the
    // light's colour and strength over the day. (Three.js lights are physical: × π gives a
    // surface its own colour at full light.)
    this.scene.add(this.ambient, this.sun, this.hemi);
    this.sun.castShadow = true;
    // The shadows cover a wide patch round the truck (1 Dec 2026: trees further than 11 m out had none), so the map is bigger.
    const touch = typeof window !== 'undefined' && 'ontouchstart' in window;
    const reach = touch ? 30 : 44; // wide enough that the edge of the shadow window is never seen
    this.sun.shadow.mapSize.set(2048, 2048);
    const cam = this.sun.shadow.camera;
    cam.left = -reach;
    cam.right = reach;
    cam.top = reach;
    cam.bottom = -reach;
    cam.near = 1;
    cam.far = 120;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.radius = 3;
    // The fade veil rides in front of the camera (so the camera joins the scene).
    this.veil.position.z = -0.1;
    this.veil.renderOrder = 999;
    this.veil.frustumCulled = false;
    this.camera.add(this.veil);
    this.scene.add(this.camera, this.tourMarker.group);
    const fill = new THREE.DirectionalLight(0xffffff, 0.08 * Math.PI);
    fill.position.set(3, 4, 8);
    this.scene.add(fill);
    this.inside.position.set(0, TRUCK.height - 0.15, 0);
    this.scene.add(this.inside);
    // The Manager waits on the ground outside the back door, facing in (−x), out of the door's swing (owner, 8 Dec 2026: he stood
    // inside it and floated at floor height); he steps up to where he stands as it opens.
    this.manager = buildManager();
    this.manager.position.set(MANAGER_AT.x, GROUND_Y, MANAGER_AT.z);
    this.manager.rotation.y = Math.PI / 2;
    this.manager.visible = false;
    this.place = start.place ?? 'park';
    this.dineIn = new DineIn(this.place);
    const place = this.makePlace();
    this.makeTruck();
    this.scene.add(place, this.manager, this.rain.group, this.clouds.group);
    this.shadowFlags(place);
    this.shadowFlags(this.manager);
    mergeStatic(place, place.userData.update as ((t: number, r: number) => void) | undefined);
    this.solids = place.userData.solids;
    setSolids(this.place, this.solids);
    this.applySky();
    this.spawnStrollers();
    this.spawnSitters();
    // Build the Manager's shaders now: the first time he appears would otherwise stall a frame just as the door opens.
    this.manager.visible = true;
    try {
      this.renderer.compile(this.scene, this.camera);
    } catch {
      // A renderer that cannot precompile simply compiles later.
    }
    this.manager.visible = false;
    this.warmUp();

    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(parent);
    this.resize();
    this.bindInput();

    this.offs.push(
      bridge.on('serve', () => this.queue.serveFront()),
      bridge.on('pause', (paused) => this.setPaused(paused)),
      bridge.on('cover', (covered) => (this.covered = covered)),
      bridge.on('pace', (pace) => (this.pace = pace)),
      bridge.on('door', (open) => (this.doorTarget = open ? 1 : 0)),
      bridge.on('look', (look) => this.rebuildTruck(look)),
      bridge.on('place', (id) => this.changePlace(id)),
      bridge.on('tour', (object) => this.setTour(object)),
      bridge.on('snapshotRequest', () => this.bridge.emit('snapshots', this.snapshots())),
      // Back to playing from a menu: capture the mouse again (called from a click, so allowed).
      bridge.on('lock', () => this.lockMouse()),
      bridge.on('touch', (on) => {
        this.touch = on;
        if (on) this.bridge.emit('locked', true);
      }),
      bridge.on('touchMove', ({ x, y }) => {
        // The stick's push (−1…1) becomes the same four keys the keyboard uses.
        this.keys = { forward: y < -0.3, back: y > 0.3, left: x < -0.3, right: x > 0.3 };
      }),
      bridge.on('touchLook', ({ dx, dy }) => {
        if (this.paused || this.panelOpen) return;
        const speed = TOUCH_SENSITIVITY * getLook();
        this.yaw -= dx * speed;
        this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.pitch - dy * speed));
      }),
      bridge.on('touchUse', () => this.use()),
      bridge.on('dev', (c) => this.devCommand(c)),
      bridge.on('hint', (h) => (this.hint = h && h.length ? h : null)),
      bridge.on('showcase', (on) => {
        this.showcase = on;
        if (on) this.rollFilmHour();
      }),
      bridge.on('filmShot', (name) => {
        if (name && this.showcase) this.rollFilmHour();
        const span = name ? shotSpan(name) : null;
        this.filmPin = span ? { ...span, since: this.time } : null;
      }),
      bridge.on('managerDone', () => {
        this.managerDone = true;
        this.knocking = false;
      }),
      bridge.on('managerFocus', (on) => {
        this.focusManager = on;
        // The talk is cheap to draw (owner, 10 Dec 2026: the first chat always showed about 10 fps). The cause was the talk's own
        // frame limiter (it held the world to a few frames a second, so the counter said 10 whatever the computer could do), and the
        // Manager's case being worked out from the database at the same moment. Now nothing limits the frames: the view cuts to the
        // Manager at once, the shadow map is frozen, the resolution is left alone (changing it reallocated every render target at the
        // moment of the talk), everything was uploaded by `warmUp`, and the case is worked out beforehand (useTruckShift).
        if (on) this.shadowDirty = true;
      }),
      bridge.on('closeUp', () => this.startClosingUp()),
    );
    // The app may have stopped time before the game existed (e.g. the title screen is open).
    this.paused = bridge.last('pause') ?? false;
    this.pace = start.pace ?? bridge.last('pace') ?? 'normal';
    this.touch = bridge.last('touch') ?? false;
    this.offs.push(onGraphics(() => {
      this.lite = false;
      this.applyGraphics();
    }));
    this.applyGraphics();
    this.loop(performance.now());
  }

  // ── Setup ────────────────────────────────────────────────────────────────────────────

  /** Short screens (phones on their side) have the tour's card at the side, not under the picture (styles.css). */
  private tourBesideCard(): boolean {
    return this.parent.clientHeight < 560;
  }

  /** Shifts the picture right by a share of the width (the title card covers the left). */
  private setFilmOffset(share: number, force = false): void {
    if (share === this.filmOffset && !force) return;
    this.filmOffset = share;
    const w = Math.max(1, this.parent.clientWidth);
    const h = Math.max(1, this.parent.clientHeight);
    if (share === 0) this.camera.clearViewOffset();
    else this.camera.setViewOffset(w, h, -share * w, 0, w, h);
  }

  private resize(): void {
    const w = Math.max(1, this.parent.clientWidth);
    const h = Math.max(1, this.parent.clientHeight);
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.camera.aspect = w / h;
    this.setFilmOffset(this.filmOffset, true);
    this.camera.updateProjectionMatrix();
    const ratio = this.renderer.getPixelRatio();
    this.look.setSize(Math.round(w * ratio), Math.round(h * ratio), ratio);
  }

  private bindInput(): void {
    const canvas = this.renderer.domElement;
    const keyMap: Record<string, keyof TruckGame['keys']> = {
      KeyW: 'forward',
      ArrowUp: 'forward',
      KeyS: 'back',
      ArrowDown: 'back',
      KeyA: 'left',
      ArrowLeft: 'left',
      KeyD: 'right',
      ArrowRight: 'right',
    };
    const onKey = (down: boolean) => (e: KeyboardEvent) => {
      if (this.paused) return;
      // With the developer panel open the mouse stays free for the panel, but the player can still walk (owner, 8 Dec 2026).
      if (this.panelOpen && !keyMap[e.code] && !(this.ghost && (e.code === 'Space' || e.code === 'KeyQ'))) return;
      // Any key but Esc counts as the player's action: capture the mouse again if it is free.
      if (down && !this.panelOpen && e.code !== 'Escape' && !this.lockUnavailable && document.pointerLockElement !== canvas) this.lockMouse();
      const key = keyMap[e.code];
      if (key) {
        this.keys[key] = down;
        e.preventDefault();
      } else if (this.ghost && (e.code === 'Space' || e.code === 'KeyQ')) {
        // Space flies up, Q flies down (owner, 8 Dec 2026: Shift is not used for going down).
        this.flying[e.code === 'Space' ? 'up' : 'down'] = down;
        e.preventDefault();
      } else if (down && e.code === 'KeyE' && !this.ghost) {
        this.use();
      }
    };
    const keydown = onKey(true);
    const keyup = onKey(false);
    window.addEventListener('keydown', keydown);
    window.addEventListener('keyup', keyup);

    const onMove = (e: MouseEvent) => {
      if (this.paused || this.closingUp || (this.panelOpen && !this.dragging)) return;
      // Captured mouse, dragging, or — only where the mouse can't be captured at all — simply
      // moving the mouse over the view.
      const free = (this.lockUnavailable && e.target === canvas) || this.freeLook;
      if (document.pointerLockElement === canvas || this.dragging || free) {
        const speed = MOUSE_SENSITIVITY * getLook();
        this.yaw -= e.movementX * speed;
        this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.pitch - e.movementY * speed));
      }
    };
    const onDown = (e: MouseEvent) => {
      if (this.touch || this.paused) return;
      // Developer panel open: drag the view to look round (no mouse capture, no using things).
      if (this.panelOpen) {
        this.dragging = true;
        return;
      }
      if (document.pointerLockElement === canvas) {
        this.use();
        return;
      }
      // The mouse is free (e.g. Esc closed a menu): the click captures the mouse again, and does
      // not use anything. Only where the mouse can't be captured at all does a click drag-look
      // and use what is aimed at.
      e.preventDefault();
      if (!this.lockUnavailable) {
        this.lockMouse();
        return;
      }
      this.dragging = true;
      this.use();
    };
    const onUp = () => (this.dragging = false);
    const onLockChange = () => {
      const locked = document.pointerLockElement === canvas;
      if (locked) this.setFreeLook(false);
      // A capture that was still on its way when a console or menu opened: let the mouse go
      // again, so the cursor is there to use the console (no Esc needed).
      if (locked && this.paused) {
        document.exitPointerLock();
        return;
      }
      this.bridge.emit('locked', locked);
    };
    // Older browsers report a refused capture with an event instead of a rejected promise.
    const onLockError = () => {
      if (!this.lockUnavailable) this.lockRefused();
    };
    document.addEventListener('pointerlockerror', onLockError);
    canvas.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('mousemove', onMove);
    document.addEventListener('pointerlockchange', onLockChange);
    this.offs.push(() => {
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('keyup', keyup);
      canvas.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('pointerlockchange', onLockChange);
      document.removeEventListener('pointerlockerror', onLockError);
    });
  }

  /**
   * Capture the mouse for looking around. Browsers may refuse (e.g. right after Esc, or in an
   * embedded preview); then dragging still looks around and "click to look around" shows.
   */
  private lockMouse(): void {
    if (this.touch) {
      this.bridge.emit('locked', true);
      return;
    }
    if (this.lockUnavailable || document.pointerLockElement === this.renderer.domElement) return;
    const failed = (error?: unknown) => {
      const name = error instanceof Error || error instanceof DOMException ? error.name : '';
      // Not possible here at all (embedded page): fall back to looking with the free mouse.
      if (name === 'WrongDocumentError' || name === 'NotSupportedError') this.lockUnavailable = true;
      // Refused this time (e.g. right after Esc): look around with the free mouse meanwhile.
      else this.lockRefused();
    };
    try {
      const result = this.renderer.domElement.requestPointerLock?.() as unknown;
      if (result instanceof Promise) result.catch(failed);
    } catch (error) {
      failed(error);
    }
  }

  /** The mouse could not be captured: look around with it anyway (cursor hidden) until it can. */
  private lockRefused(): void {
    if (!this.paused && !this.panelOpen && !this.destroyed) this.setFreeLook(true);
    this.bridge.emit('lockFailed', true);
  }

  private setFreeLook(on: boolean): void {
    this.freeLook = on;
    this.renderer.domElement.classList.toggle('truck-canvas-free-look', on);
  }

  private setPaused(paused: boolean): void {
    const resuming = this.paused && !paused;
    this.paused = paused;
    // Back from a console or a menu (just after the player's click or key): capture the mouse
    // again straight away, so nobody has to click into the game first.
    if (resuming) this.lockMouse();
    this.keys = { forward: false, back: false, left: false, right: false };
    this.dragging = false;
    if (paused) this.setFreeLook(false);
    if (paused && document.pointerLockElement) document.exitPointerLock();
  }

  /** Where feet stand at (x, z): the place's ground, which rises and falls in the park (owner, 8 Dec 2026: people floated). */
  private floor(x: number, z: number): number {
    return GROUND_Y + groundHeight(this.place, x, z);
  }

  /**
   * Draw everything once with the camera's culling off, so every buffer and texture is on the graphics card before the player sees
   * the first frame (owner, 10 Dec 2026: the first chat with the Manager stalled, when the camera first turned to him and the door).
   */
  private warmUp(): void {
    const flagged: THREE.Object3D[] = [];
    this.scene.traverse((o) => {
      if (o.frustumCulled) {
        o.frustumCulled = false;
        flagged.push(o);
      }
    });
    const wasVisible = this.manager.visible;
    this.manager.visible = true;
    try {
      this.renderer.shadowMap.needsUpdate = true;
      this.look.render(this.renderer, this.scene, this.camera);
    } catch {
      // Nothing to warm up on a renderer that cannot draw yet.
    }
    this.manager.visible = wasVisible;
    for (const o of flagged) o.frustumCulled = true;
    this.shadowDirty = true;
  }

  /** The Manager sets out for the truck: he comes up the yard on foot and knocks when he gets to the door. */
  private callManager(): void {
    if (this.managerDone || this.knocking || this.managerPhase !== 'away') return;
    this.managerPhase = 'coming';
    this.managerT = 0;
    // Compile his shaders now, while he is still walking up the yard, so the first talk does not stall on them.
    this.manager.visible = true;
    this.renderer.compile(this.scene, this.camera);
  }

  /** His walk, the knock on arrival, and his leaving once he has been answered or it is closing time. */
  private updateManager(seconds: number): void {
    const walk = MANAGER_FROM_X - MANAGER_WAIT_X;
    if (this.managerPhase === 'coming') {
      this.managerT = Math.min(1, this.managerT + (seconds * MANAGER_SPEED) / walk);
      if (this.clock >= CLOSING) this.managerPhase = 'leaving';
      else if (this.managerT >= 1) {
        this.managerPhase = 'waiting';
        if (!this.managerDone) {
          this.knocking = true;
          this.bridge.emit('knock', true);
        }
      }
    } else if (this.managerPhase === 'waiting') {
      if (!this.knocking) this.managerPhase = 'leaving';
    } else if (this.managerPhase === 'leaving') {
      this.managerT = Math.max(0, this.managerT - (seconds * MANAGER_SPEED * 0.9) / walk);
      if (this.managerT <= 0) this.managerPhase = 'away';
    }
    const film = this.filmManager;
    this.manager.visible = film || this.managerPhase !== 'away';
    const walking = !film && (this.managerPhase === 'coming' || this.managerPhase === 'leaving');
    // He waits beside the door, on the side away from its hinge, so the leaf never swings into him and he never has to step
    // back (owner, 10 Dec 2026: he seemed to teleport). The title film still shoots him at the open door.
    const x = film ? MANAGER_AT.x : MANAGER_WAIT_X + walk * (1 - (this.managerPhase === 'waiting' ? 1 : this.managerT));
    const z = film ? MANAGER_AT.z : MANAGER_SIDE_Z;
    this.manager.position.set(x, this.floor(x, z) + (walking ? Math.abs(Math.sin(this.walkClock * 9)) * 0.03 : 0), z);
    // He faces the truck as he comes and waits, and his back when he goes.
    // Talking, he turns to the player, wherever they stand; otherwise he faces the truck.
    // Waiting at the door he stands the way a person does when someone comes to the door: the body a little turned towards the
    // door (not square to the truck's wall), and the head turned to the player wherever they are (owner, 10 Dec 2026).
    const waiting = this.managerPhase === 'waiting' && !film;
    const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
    const toPlayer = Math.atan2(-(this.at.x - x), -(this.at.z - z));
    const toDoor = Math.atan2(-(TRUCK.length / 2 - x), z);
    const slant = toDoor + wrap(toPlayer - toDoor) * 0.3;
    const want = this.managerPhase === 'leaving' ? -Math.PI / 2 : waiting ? slant : Math.PI / 2;
    const diff = Math.atan2(Math.sin(want - this.manager.rotation.y), Math.cos(want - this.manager.rotation.y));
    this.manager.rotation.y += diff * Math.min(1, seconds * 6);
    const rig = this.manager.userData.rig as { legs: THREE.Object3D[]; arms: THREE.Object3D[]; head?: THREE.Object3D } | undefined;
    if (rig?.head) {
      const headWant = waiting ? Math.max(-1.1, Math.min(1.1, wrap(toPlayer - this.manager.rotation.y))) : 0;
      rig.head.rotation.y += (headWant - rig.head.rotation.y) * Math.min(1, seconds * 6);
    }
    if (rig) {
      const swing = walking ? Math.sin(this.walkClock * 8) * 0.55 : 0;
      rig.legs[0].rotation.x = swing;
      rig.legs[1].rotation.x = -swing;
      rig.arms[0].rotation.x = 0.12 - swing * 0.8;
      rig.arms[1].rotation.x = 0.12 + swing * 0.8;
    }
  }

  private use(): void {
    if (this.paused || !this.aimed) return;
    // The back door is the player's own door too (owner, 8 Dec 2026): E opens it to step out and shuts it again. While the
    // Manager is knocking it is his door, and the app handles it.
    if (this.aimed === 'back-door') {
      const open = this.doorTarget === 0;
      this.bridge.emit('door', open);
      return;
    }
    if (this.aimed === 'switch-inside') {
      this.indoorOn = !this.indoorOn;
      this.applySwitches();
      this.bridge.emit('lights', this.indoorOn);
      return;
    }
    if (this.aimed === 'switch-outside') {
      this.lampOverride = this.lampLit < 0.5;
      this.lastSkyMinute = -1;
      this.applySwitches();
      this.bridge.emit('lights', this.lampOverride);
      return;
    }
    if (this.aimed === 'shutter-lever') {
      if (this.shutterTarget === 1) {
        // Roll the shutter up: the shop is open and the day starts.
        this.shutterTarget = 0;
        this.shopOpened = true;
        this.bridge.emit('shopOpen', true);
        this.bridge.emit('lights', true);
      } else if (this.clock < CLOSING && !this.closed && !this.closingUp) {
        // Pulling it down closes up for the day, but the app asks first (owner, 9 Dec 2026).
        this.bridge.emit('closeShopAsk', true);
      }
      return;
    }
    this.bridge.emit('use', this.aimed);
  }

  /** The player confirmed closing up: the line walks away, the awning folds down and the shutter rolls. */
  private startClosingUp(): void {
    if (this.closingUp || this.closeFilmDone) return;
    this.closingUp = true;
    this.closeDelay = 0;
    this.shutterTarget = 1;
    this.bridge.emit('packing', true);
    // The line simply walks away: this is not a customer's patience running out, so no "tired of waiting" message and nothing
    // counted twice (closing the day marks what is left as missed anyway).
    for (const customer of [...this.queue.line]) this.queue.giveUp(customer);
  }

  private applySwitches(): void {
    this.setSwitches(this.indoorOn, this.lampOverride ?? this.lampLit > 0.5);
  }

  // ── Developer mode ───────────────────────────────────────────────────────────────

  private devCommand(c: DevCommand): void {
    switch (c.cmd) {
      case 'clock': {
        // Only forward: the day log keeps the latest time.
        this.clock = Math.min(CLOSING, Math.max(this.clock, c.minutes));
        this.lastSkyMinute = -1;
        this.lastClockMinute = Math.floor(this.clock);
        this.setWallClock(this.clock);
        this.bridge.emit('clock', Math.floor(this.clock));
        break;
      }
      case 'speed':
        this.devSpeed = Math.max(0, c.factor);
        break;
      case 'rain':
        this.devRain = c.amount;
        break;
      case 'spawn':
        this.devSpawn = true;
        break;
      case 'knock':
        this.callManager();
        break;
      case 'ghost':
        this.ghost = c.on;
        this.noclip = c.on;
        this.ghostY = EYE_Y;
        this.flying = { up: false, down: false };
        if (!c.on) this.at = walkStep(this.at, this.yaw, { forward: false, back: false, left: false, right: false }, 0, false, this.place, this.doorAmount > 0.6);
        break;
      case 'noclip':
        this.noclip = c.on || this.ghost;
        if (!c.on) this.at = walkStep(this.at, this.yaw, { forward: false, back: false, left: false, right: false }, 0, false, this.place, this.doorAmount > 0.6);
        break;
      case 'stats':
        this.statsOn = c.on;
        break;
      case 'panel':
        this.panelOpen = c.open;
        this.keys = { forward: false, back: false, left: false, right: false };
        if (c.open) {
          this.setFreeLook(false);
          if (document.pointerLockElement) document.exitPointerLock();
        } else this.lockMouse();
        break;
    }
  }

  /** Twice a second, while the developer panel is open: what the game is doing. */
  private devStats(): void {
    if (!this.statsOn) return;
    // The real time between readings, not the (capped) game seconds: behind a console only a few frames a second are drawn.
    const now = performance.now();
    if (this.statsFrom === 0) this.statsFrom = now;
    this.frames++;
    this.statsClock = (now - this.statsFrom) / 1000;
    if (this.statsClock < 0.5) return;
    const info = this.renderer.info;
    this.bridge.emit('devStats', {
      fps: Math.round(this.frames / this.statsClock),
      drawCalls: info.render.calls,
      scale: this.renderer.getPixelRatio(),
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      clock: this.clock,
      speed: this.devSpeed,
      rain: this.rainAmount,
      rainForced: this.devRain !== null,
      queue: this.queue.line.length,
      ordersLeft: this.orders.length - this.nextOrder,
      knocking: this.knocking,
      managerDone: this.managerDone,
      noclip: this.noclip,
      ghost: this.ghost,
      position: { x: Math.round(this.at.x * 10) / 10, z: Math.round(this.at.z * 10) / 10 },
    });
    this.frames = 0;
    this.statsClock = 0;
    this.statsFrom = 0;
  }

  /**
   * The title film's hour (owner, 10 Dec 2026: mostly the morning, when the low sun rakes across everything and it looks cinematic;
   * only now and then noon or afternoon). Picked again with every shot.
   */
  private rollFilmHour(): void {
    const hours: [number, number][] = [[OPENING, 0.27], [OPENING + 25, 0.27], [OPENING + 50, 0.2], [OPENING + 80, 0.07], [13 * 60 + 30, 0.07], [15 * 60 + 30, 0.07], [16 * 60 + 30, 0.05]];
    let r = Math.random();
    this.filmHour = hours[0][0];
    for (const [hour, share] of hours) {
      this.filmHour = hour;
      r -= share;
      if (r <= 0) break;
    }
    this.lastSkyMinute = -1;
  }

  /** The sky, the sun and the lamps for the clock's time (changes once a game minute). */
  private applySky(): void {
    // The title film is never shot at night (owner, 9 Dec 2026: it was dark and unseen), and mostly in the morning (10 Dec 2026).
    const minute = this.showcase ? -7 - this.filmHour : Math.floor(this.clock);
    if (minute === this.lastSkyMinute) return;
    this.lastSkyMinute = minute;
    const sky = skyAt(this.showcase ? this.filmHour : this.clock);
    (this.scene.background as THREE.Color).set(sky.sky);
    this.scene.fog?.color.set(sky.sky);
    // Rain greys the sky, dims the light and pulls the haze in closer; lightning flashes.
    const wet = this.rainAmount;
    (this.scene.background as THREE.Color).lerp(RAIN_SKY, wet * 0.6);
    this.scene.fog?.color.copy(this.scene.background as THREE.Color);
    const fog = this.scene.fog as THREE.Fog;
    fog.near = 18 - wet * 10;
    fog.far = 80 - wet * 35;
    // Less flat fill, more direct light: surfaces facing the sun are bright, the rest fall into shade.
    this.ambient.intensity = (sky.ambient * AMBIENT_SHARE * (1 - wet * 0.2) + this.flashLight * 0.9) * Math.PI;
    this.hemi.color.set(sky.sky);
    this.hemi.intensity = sky.ambient * HEMI_SHARE * Math.PI;
    this.sun.color.set(sky.sunColour);
    this.sun.intensity = sky.sunLight * 2.5 * (1 - wet * 0.6) * Math.PI;
    const up = (Math.max(sky.elevation, 5) * Math.PI) / 180;
    // Far away on purpose: the shadow camera sits here, and anything on the sun's side of it (the park's trees) would get no shadow.
    this.sun.position.set(sky.across * 45, Math.sin(up) * 45, -Math.cos(up) * 45);
    this.sunDir.copy(this.sun.position).normalize();
    this.sunPower = sky.elevation > -2 ? Math.min(1, sky.sunLight) * (1 - wet) : 0;
    this.sunGlare.set(sky.sunColour);
    this.skyLamps = sky.lamps;
    // The lamps hang where their bulbs are (build.ts): each one glows warmer as it gets dark or rains.
    const dark = Math.max(sky.lamps, wet * 0.5);
    // The ceiling lamps are always on (owner, 8 Dec 2026: the inside must never go dark). The OUTDOOR lights come on by themselves
    // in the dark and in rain; L is their switch and overrides that.
    const lit = this.indoorOn ? 1 : 0;
    this.inside.intensity = dark * 0.5 * Math.PI * lit;
    const autoOutside = outdoorGlow(sky.lamps, wet);
    const outside = this.lampOverride === null ? autoOutside : this.lampOverride ? 1 : 0;
    this.lampLit = outside;
    for (const lamp of this.lamps) {
      const base = (lamp.userData.base as number) ?? 1;
      // The outdoor lights (exterior.ts yardLights) are off by day; the inside lamps are always on and glow warmer in the dark.
      lamp.intensity = lamp.userData.night ? base * outside * Math.PI * 2 : base * (1 + 0.5 * dark) * Math.PI * lit;
    }
    for (const { material, on } of (this.truckGroup?.userData.bulbs as { material: THREE.MeshBasicMaterial; on: number }[] | undefined) ?? []) material.color.setHex(on).multiplyScalar(0.3 + 0.7 * lit);
    for (const { material } of (this.exteriorGroup?.userData.glow as { material: THREE.MeshBasicMaterial }[] | undefined) ?? []) material.color.setHex(outside > 0.05 ? 0xfff0c0 : 0x4a4638).multiplyScalar(0.35 + 0.65 * outside);
    this.setSky(sky);
  }

  /** Tell the picture where the sun is on the screen, so the glare sits on it (and fades when it is behind us or off to the side). */
  private updateGlare(): void {
    if (this.sunPower <= 0) return this.look.setSun(0.5, 0.5, 0);
    this.camera.updateMatrixWorld();
    const p = this.camera.position.clone().addScaledVector(this.sunDir, 300).project(this.camera);
    const edge = Math.max(Math.abs(p.x), Math.abs(p.y));
    const strength = p.z < 1 ? this.sunPower * (1 - Math.max(0, edge - 0.9) * 5) : 0;
    this.look.setSun(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5, Math.max(0, strength), this.sunGlare);
  }

  /**
   * The weather for the clock's time: how hard it rains, the rain itself, and now and then (in
   * heavy rain) a flash of lightning. Runs every frame; the rain keeps falling while paused.
   */
  private updateWeather(seconds: number): void {
    this.time += seconds;
    const target = this.devRain ?? rainAt(this.showers, this.clock);
    // Follow the plan smoothly (a reload mid-shower fades the rain in).
    this.rainAmount += (target - this.rainAmount) * Math.min(1, seconds * 0.8);
    if (Math.abs(this.rainAmount - this.lastWeather) > 0.02 || (target === 0 && this.rainAmount < 0.005 && this.lastWeather !== 0)) {
      if (target === 0 && this.rainAmount < 0.005) this.rainAmount = 0;
      this.lastWeather = this.rainAmount;
      this.lastSkyMinute = -1; // the sky's light depends on the rain
      this.bridge.emit('weather', this.rainAmount);
    }
    this.rain.update(this.time, this.rainAmount, this.renderer.getPixelRatio());
    this.clouds.update(seconds, this.camera.position, this.scene.background as THREE.Color, 1 - this.skyLamps, this.rainAmount);
    this.updatePlace(this.time, this.rainAmount);
    // Lightning: only in heavy rain, and not while the game is paused.
    if (!this.paused && this.rainAmount > 0.65) {
      this.nextThunder -= seconds;
      if (this.nextThunder <= 0) {
        this.flash = 1;
        this.nextThunder = 18 + Math.random() * 30;
        this.bridge.emit('thunder', true);
      }
    }
    if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - seconds * 2.5);
      // A double flicker as it fades.
      this.flashLight = this.flash * (Math.sin(this.flash * 30) > -0.3 ? 1 : 0.3);
      this.lastSkyMinute = -1;
    }
  }

  // ── The truck tour and the guide's pictures ──────────────────────────────────────────

  /** Where the camera is now, as a pose. */
  private cameraPose(): Pose {
    const e = new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ');
    return { x: this.camera.position.x, y: this.camera.position.y, z: this.camera.position.z, yaw: e.y, pitch: e.x };
  }

  private playerPose(): Pose {
    return { x: this.at.x, y: EYE_Y, z: this.at.z, yaw: this.yaw, pitch: this.pitch };
  }

  /** Fly the camera to an object's tour stop, or (null) back to where the player stands. */
  private setTour(object: InteractableId | null): void {
    const stop = object ? stopPose(object) : null;
    // Look straight at the object, a touch low, so it sits in the middle of the view just above
    // the tour's card (owner's feedback: it used to sit too high).
    this.tourObject = object;
    this.tourMarker.show(object ? INTERACTABLE_BOXES.find((b) => b.id === object)?.box ?? null : null);
    const pose = stop ? { ...stop, pitch: stop.pitch - (this.tourBesideCard() ? 0.02 : 0.12) } : null;
    if (pose) {
      // From the title screen the tour starts where the camera is (outside, circling the truck).
      this.tourView ??= this.showcase ? this.cameraPose() : this.playerPose();
      this.tourTarget = pose;
      this.tourReturning = false;
    } else if (this.tourView && this.showcase) {
      // Back on the title screen: no flight back to where the player stands inside the truck
      // (owner's bug report: a pause inside the truck before the title view came back).
      this.tourView = null;
      this.tourTarget = null;
      this.tourReturning = false;
    } else if (this.tourView) {
      this.tourTarget = this.playerPose();
      this.tourReturning = true;
    }
  }

  /** Moves the tour camera a little closer to its target; ends the tour once back with the player. */
  private updateTour(seconds: number): void {
    if (!this.tourView || !this.tourTarget) return;
    const k = 1 - Math.exp(-seconds * 4.5);
    const v = this.tourView;
    const t = this.tourTarget;
    v.x += (t.x - v.x) * k;
    v.y += (t.y - v.y) * k;
    v.z += (t.z - v.z) * k;
    v.yaw += angleStep(v.yaw, t.yaw) * k;
    v.pitch += (t.pitch - v.pitch) * k;
    const near = Math.hypot(t.x - v.x, t.z - v.z) < 0.01 && Math.abs(angleStep(v.yaw, t.yaw)) < 0.01;
    if (this.tourReturning && near) {
      this.tourView = null;
      this.tourTarget = null;
      this.tourReturning = false;
    }
  }

  /**
   * A small picture of every object, from its tour stop, in the game's own look (so the guide
   * always matches the game). Drawn straight after rendering, then the normal view comes back.
   */
  private snapshots(): Record<string, string> {
    const pictures: Record<string, string> = {};
    const canvas = this.renderer.domElement;
    const out = document.createElement('canvas');
    out.width = 320;
    out.height = 200;
    const ctx = out.getContext('2d');
    if (!ctx) return pictures;
    const knocked = this.manager.visible;
    this.manager.visible = false;
    const fov = this.camera.fov;
    this.camera.fov = PICTURE_FOV;
    this.camera.updateProjectionMatrix();
    // The guide's pictures are always lit like a bright, normal day with the lamps on (owner, 10 Dec 2026: they were dark),
    // whatever the time, weather or lamp switch of the game: lights are lifted while drawing, then put back.
    const saved = { indoor: this.indoor.value, ambient: this.ambient.intensity, hemi: this.hemi.intensity, inside: this.inside.intensity, lamps: this.lamps.map((l) => l.intensity) };
    this.indoor.value = 1;
    // Lifted only as far as a bright day (owner, 10 Dec 2026: first too dark, then washed out white), and without the sun's glare.
    this.ambient.intensity = 0.45 * Math.PI;
    this.hemi.intensity = Math.max(saved.hemi, 0.4 * Math.PI);
    this.inside.intensity = 0.5 * Math.PI;
    this.look.setSun(0.5, 0.5, 0);
    this.lamps.forEach((l, i) => {
      if (!l.userData.night) l.intensity = (l.userData.base as number) * 1.0 * Math.PI;
      else l.intensity = saved.lamps[i];
    });
    for (const stop of TOUR_STOPS) {
      const pose = stopPose(stop.object)!;
      this.camera.position.set(pose.x, pose.y, pose.z);
      this.camera.rotation.set(pose.pitch, pose.yaw, 0, 'YXZ');
      this.camera.updateMatrixWorld();
      this.look.render(this.renderer, this.scene, this.camera, this.outline.active ? this.outline.group : undefined);
      // The middle of the view, at the picture's shape (16:10).
      const w = Math.min(canvas.width, (canvas.height * out.width) / out.height);
      const h = (w * out.height) / out.width;
      ctx.drawImage(canvas, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h, 0, 0, out.width, out.height);
      pictures[stop.object] = out.toDataURL('image/jpeg', 0.85);
    }
    this.manager.visible = knocked;
    this.indoor.value = saved.indoor;
    this.ambient.intensity = saved.ambient;
    this.hemi.intensity = saved.hemi;
    this.inside.intensity = saved.inside;
    this.lamps.forEach((l, i) => (l.intensity = saved.lamps[i]));
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
    return pictures;
  }

  // ── Every frame ──────────────────────────────────────────────────────────────────────

  private loop = (now: number): void => {
    if (this.destroyed) return;
    this.frame = requestAnimationFrame(this.loop);
    // Behind a full-screen window nobody sees the world: a few frames a second keep the page responsive for the window on top.
    if (this.covered && now < this.nextCoveredDraw) return;
    // Battery saver: only every other frame is drawn (30 a second), so the processor and the graphics card rest in between.
    if (this.fpsCap < 60 && now - this.lastDrawn < 1000 / this.fpsCap - 4) return;
    this.lastDrawn = now;
    // While the Manager talks the world is drawn at a lower resolution and leaves the page a share of every frame, so the talk box stays quick.
    const seconds = Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    this.adaptResolution(now);
    const began = performance.now();
    this.step(seconds);
    // The slower a frame is on this computer, the longer the wait: the world never takes more than about 1/7 of the time.
    if (this.covered) this.nextCoveredDraw = now + Math.max(COVERED_FRAME_MS, (performance.now() - began) * 6);
  };

  /**
   * Who throws and who receives shadows. Things too small to throw a visible shadow (grass, flowers, pebbles, bulbs) do not cast one:
   * that is hundreds of drawing jobs a frame for nothing (performance pass, 10 Dec 2026). They still receive shadows.
   */
  private shadowFlags(group: THREE.Object3D): void {
    group.updateMatrixWorld(true);
    const world = new THREE.Vector3();
    group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || o.userData.noShadow) return;
      const g = m.geometry as THREE.BufferGeometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      m.getWorldScale(world);
      m.castShadow = (g.boundingSphere?.radius ?? 1) * Math.max(world.x, world.y, world.z) >= 0.14;
      m.receiveShadow = true;
    });
  }

  /**
   * The sun's shadow map is drawn again every third frame (about 20 times a second) and at once when the place, the truck's look or
   * the talk changes: people's shadows follow them a hair late, nothing else moves, and about a third of the drawing is saved.
   */
  private tickShadows(): void {
    const key = `${this.place}|${this.truckGroup?.uuid ?? ''}`;
    if (key !== this.shadowKey) {
      this.shadowKey = key;
      this.shadowDirty = true;
    }
    this.shadowFrame++;
    if (this.shadowDirty || (!this.focusManager && this.shadowFrame % 3 === 0)) {
      this.renderer.shadowMap.needsUpdate = true;
      this.shadowDirty = false;
    }
  }

  /**
   * Keep the game at 60 frames a second (owner, 10 Dec 2026: it fell to 30 on a Retina screen, where it draws four times the pixels).
   * A moving average of the real frame time decides: slower than about 55 fps for a second and a half, the drawing resolution steps
   * down a notch (never below 1); with plenty of room and no recent drop it steps back up. Nothing else changes: same world, same lights.
   */
  private adaptResolution(now: number): void {
    const dt = now - this.lastFrameAt;
    this.lastFrameAt = now;
    if (this.paused || this.covered || this.focusManager || this.showcase || dt <= 0 || dt > 250) return;
    this.frameMs += (dt - this.frameMs) * 0.08;
    if (now - this.lastAdapt < 1500) return;
    this.lastAdapt = now;
    let next = this.ratio;
    if (this.frameMs > 22 && this.ratio <= 1 && !this.lite) {
      // Already at the lowest resolution and still slow: the weight is in the scene (rain, shadows), so lighten those for this visit.
      this.lite = true;
      this.applyGraphics();
      return;
    }
    if (this.frameMs > 18.2 && this.ratio > 1) {
      next = Math.max(1, this.ratio - 0.25);
      this.noRaiseUntil = now + 25000;
    } else if (this.frameMs < 16.9 && this.ratio < this.maxRatio && now > this.noRaiseUntil) next = Math.min(this.maxRatio, this.ratio + 0.25);
    if (next !== this.ratio) {
      this.ratio = next;
      this.renderer.setPixelRatio(next);
      this.resize();
      this.shadowDirty = true;
    }
  }

  /** Take the graphics choice (graphicsSettings.ts): how sharp the world may be, and how many frames a second. */
  private applyGraphics(): void {
    const limits = limitsFor(getGraphics(), window.devicePixelRatio || 1, this.touch || 'ontouchstart' in window);
    this.maxRatio = limits.maxRatio;
    this.fpsCap = limits.fps;
    const shadow = this.lite ? Math.min(limits.shadow, 1024) : limits.shadow;
    this.rain.setShare(this.lite ? Math.min(limits.rain, 0.35) : limits.rain);
    if (this.sun.shadow.mapSize.x !== shadow) {
      // A new size needs a new shadow map: let go of the old one, the next shadow pass makes it.
      this.sun.shadow.mapSize.set(shadow, shadow);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
      this.shadowDirty = true;
    }
    if (this.ratio > this.maxRatio) {
      this.ratio = this.maxRatio;
      this.renderer.setPixelRatio(this.ratio);
      this.resize();
      this.shadowDirty = true;
    }
    this.noRaiseUntil = 0;
  }

  /** One frame (also used by tests in the browser to move time forward). */
  step(seconds: number): void {
    // Closing up is a scene: the player stands still and the view is held on the window (below).
    if (this.closingUp) this.keys = { forward: false, back: false, left: false, right: false };
    const dt = this.paused || this.closingUp ? 0 : seconds;
    this.at = walkStep(this.at, this.yaw, this.keys, dt, this.noclip, this.place, this.doorAmount > 0.6);
    if (this.ghost) {
      const lift = (this.flying.up ? 1 : 0) - (this.flying.down ? 1 : 0);
      this.ghostY = Math.max(0.3, Math.min(40, this.ghostY + lift * 4 * dt));
    }
    this.devStats();
    // A gentle head bob while walking.
    const moving = Object.values(this.keys).some(Boolean) && dt > 0;
    this.walkClock += this.paused ? 0 : seconds; // the line's walk cycle keeps going while closing up
    const bob = moving ? Math.sin(this.walkClock * 9) * 0.025 : 0;
    // A footstep at the bottom of each bob.
    const stepPhase = Math.floor((this.walkClock * 9) / Math.PI);
    if (moving && stepPhase !== this.lastStep) this.bridge.emit('step', true);
    this.lastStep = stepPhase;
    this.updateTour(seconds);
    this.tourMarker.update(this.time, !!this.tourView && !this.tourReturning, this.camera);
    // Zoom in a little while touring, smoothly.
    const fovTarget = this.tourView && !this.tourReturning ? TOUR_FOV : FOV;
    if (Math.abs(this.camera.fov - fovTarget) > 0.05) {
      this.camera.fov += (fovTarget - this.camera.fov) * (1 - Math.exp(-seconds * 4.5));
      this.camera.updateProjectionMatrix();
    }
    // The steam over the roof's coffee cup drifts up and round.
    this.steam.forEach((puff, i) => {
      const t = (this.time * 0.35 + i / 3) % 1;
      puff.position.y = TRUCK.height + 1.6 + t * 0.9;
      puff.scale.setScalar(0.7 + t * 0.6);
    });
    const filming = this.showcase && !this.tourView;
    // On a wide screen the title card covers the left third: frame the film to its right.
    // On a short (phone) screen the tour's card stands at the right, so the object is framed in the free left part.
    this.setFilmOffset(filming && this.parent.clientWidth >= 800 ? 0.17 : this.tourView && !this.tourReturning && this.tourBesideCard() ? -0.23 : 0);
    (this.veil.material as THREE.MeshBasicMaterial).opacity = 0;
    this.filmManager = false;
    if (filming) {
      // The title film: slow shots round the world, with a fade between them (cinematic.ts).
      const pin = this.filmPin;
      const film = filmAt(pin ? pin.start + ((this.time - pin.since) % pin.seconds) : this.time);
      this.filmManager = film.shot === 'manager';
      this.camera.position.set(film.at.x, film.at.y, film.at.z);
      this.camera.lookAt(film.look.x, film.look.y, film.look.z);
      (this.veil.material as THREE.MeshBasicMaterial).opacity = film.dark * 0.92;
    } else if (this.tourView) {
      this.camera.position.set(this.tourView.x, this.tourView.y, this.tourView.z);
      this.camera.rotation.set(this.tourView.pitch, this.tourView.yaw, 0, 'YXZ');
    } else {
      this.camera.position.set(this.at.x, this.ghost ? this.ghostY : eyeHeight(this.at.x, this.at.z) + bob, this.at.z);
      // During the talk the view eases round to the Manager (his head), so the player sees him and the door before any SQL.
      if (this.focusManager && this.manager.visible) {
        const dx = this.manager.position.x - this.at.x;
        const dz = this.manager.position.z - this.at.z;
        const wantYaw = Math.atan2(-dx, -dz);
        const wantPitch = Math.atan2(this.manager.position.y + 1.55 - this.camera.position.y, Math.hypot(dx, dz));
        this.yaw += Math.atan2(Math.sin(wantYaw - this.yaw), Math.cos(wantYaw - this.yaw));
        this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, wantPitch));
      }
      if (this.closingUp) {
        // The view eases round to the window and stays there while the awning folds and the shutter rolls.
        const want = lookAtAngles({ x: this.at.x, y: eyeHeight(this.at.x, this.at.z), z: this.at.z }, { x: 0, y: 1.55, z: -TRUCK.depth / 2 });
        const k = Math.min(1, seconds * 2.5);
        this.yaw += Math.atan2(Math.sin(want.yaw - this.yaw), Math.cos(want.yaw - this.yaw)) * k;
        this.pitch += (Math.max(-MAX_PITCH, Math.min(MAX_PITCH, want.pitch)) - this.pitch) * k;
      }
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    }

    const eye = { x: this.at.x, y: eyeHeight(this.at.x, this.at.z), z: this.at.z };
    let aimed = this.paused || this.ghost ? null : aimedInteractable(eye, lookDirection(this.yaw, this.pitch), this.doorAmount, this.shutterAmount > 0.5);
    // Outside, only the back door can be used (the rest is behind walls).
    if (aimed && aimed !== 'back-door' && isOutside(this.at.x, this.at.z)) aimed = null;
    // The Manager waiting at the door can be talked to directly, from outside as well (the talk does not need the door).
    if (!aimed && !this.paused && !this.ghost && this.knocking && this.manager.visible) {
      const m = this.manager.position;
      const hit = rayBox(eye, lookDirection(this.yaw, this.pitch), { min: { x: m.x - 0.4, y: m.y, z: m.z - 0.4 }, max: { x: m.x + 0.4, y: m.y + 1.9, z: m.z + 0.4 } });
      // From inside he can only be spoken to through an open door.
      if (hit !== null && hit <= 3.4 && (isOutside(this.at.x, this.at.z) || this.doorAmount > 0.5)) aimed = 'manager';
    }
    const outside = isOutside(this.at.x, this.at.z);
    if (outside !== this.wasOutside) {
      this.wasOutside = outside;
      this.bridge.emit('outside', outside);
    }
    if (aimed !== this.aimed) {
      this.aimed = aimed;
      this.bridge.emit('hover', aimed);
    }
    // Looking at the wall clock (from anywhere in the truck): the app shows the time.
    const atClock = !this.paused && !this.ghost && !this.tourView && lookingAt(eye, lookDirection(this.yaw, this.pitch), CLOCK_BOX, 5);
    if (atClock !== this.lookingAtClock) {
      this.lookingAtClock = atClock;
      this.bridge.emit('lookClock', atClock);
    }

    // While closing up, time stands still (no clock, no new arrivals) but the line still walks away.
    this.updateCustomers(this.paused ? 0 : seconds);
    // The back door: opens for the Manager (even while time is stopped), stays still while they knock (the knock is a sound only: a rattling door tilted its outline).
    this.doorAmount = Math.min(1, Math.max(0, this.doorAmount + (this.doorTarget || this.filmManager ? 1 : -1) * seconds * 2.2));
    this.setDoor(this.doorAmount);
    // Shutting the door on someone in the doorway moves them to the nearer side (the leaf itself passes through bodies).
    if (!this.ghost && !this.noclip && this.doorTarget === 0) {
      const pushed = pushFromDoor(this.at, this.doorAmount);
      if (pushed !== this.at && walkable(pushed.x, pushed.z, this.place, this.doorAmount > 0.6)) this.at = pushed;
    }
    if (this.showcase) {
      // The title film shows the truck open for business, standing still: the awning is out and the shutter is up whatever the day was.
      if (!this.showcaseShown) {
        this.setShutter(0);
        this.setAwning(0);
        this.showcaseShown = true;
      }
    } else {
      if (this.showcaseShown) {
        this.showcaseShown = false;
        this.setShutter(this.shutterAmount);
        this.setAwning(this.awningAmount);
      }
      // The window stays open until the player closes up (the film below): the day never ends by itself with the shutter slamming down.
      if (this.closingUp) {
        // Closing up takes about 8 seconds, so there is time to see the awning fold down and the shutter roll, and the line walk off.
        this.closeDelay += seconds;
        this.shutterAmount = Math.min(1, this.closeDelay / 6.5);
        this.awningAmount = Math.min(1, Math.max(0, (this.closeDelay - 1) / 5));
        this.setShutter(this.shutterAmount);
        this.setAwning(this.awningAmount);
        if (this.closeDelay >= 8.5) {
          this.closingUp = false;
          this.closeFilmDone = true;
          this.bridge.emit('packing', false);
          this.bridge.emit('closeShopDone', true);
        }
      } else if (this.awningAmount !== this.shutterTarget) {
        this.awningAmount += Math.sign(this.shutterTarget - this.awningAmount) * Math.min(Math.abs(this.shutterTarget - this.awningAmount), seconds * 0.8);
        this.setAwning(this.awningAmount);
      }
      if (this.closingUp) {
        // (the shutter follows the clock above)
      } else     if (this.shutterAmount !== this.shutterTarget) {
        this.shutterAmount += Math.sign(this.shutterTarget - this.shutterAmount) * Math.min(Math.abs(this.shutterTarget - this.shutterAmount), seconds * 1.6);
        this.setShutter(this.shutterAmount);
      }
    }
    this.updateManager(seconds);
    // Knees and elbows follow the hips and shoulders for everyone in the scene.
    for (const model of this.customers.values()) articulate(model, seconds);
    for (const { model } of this.strollers) articulate(model, seconds);
    for (const { model } of this.sitters) articulate(model, seconds);
    for (const { model } of this.diners.values()) articulate(model, seconds);
    articulate(this.manager.userData.rig as Parameters<typeof articulate>[0], seconds);
    // The OPEN sign turns to CLOSED at closing time.
    const open = this.showcase || this.clock < CLOSING;
    if (open !== this.signOpen) {
      this.signOpen = open;
      this.setOpenSign(open);
    }
    this.updateWeather(seconds);
    this.applySky();
    this.renderer.info.reset();
    this.updateGlare();
    this.tickShadows();
    this.look.render(this.renderer, this.scene, this.camera, this.outline.active ? this.outline.group : undefined);
    this.emitAnchor();
    this.emitHints();
  }

  /**
   * The truck's clock: runs while no console is open, faster when nobody is waiting, and stops at
   * closing time. Customers' patience runs on the same clock.
   */
  private updateClock(seconds: number): number {
    if (seconds <= 0 || this.clock >= CLOSING || !this.shopOpened) return 0;
    const quiet = this.queue.line.length === 0;
    const minutes = Math.min(CLOSING - this.clock, seconds * GAME_MINUTES_PER_SECOND * (quiet ? QUIET_SPEEDUP : 1) * this.devSpeed);
    this.clock += minutes;
    const whole = Math.floor(this.clock);
    if (whole !== this.lastClockMinute) {
      this.lastClockMinute = whole;
      this.setWallClock(this.clock);
      this.bridge.emit('clock', whole);
    }
    return minutes;
  }

  /**
   * Eating in (dineIn.ts): a served customer stepping aside may sit down on a free seat for a
   * while, then walks back and on out. Flat cartoons have no legs to sit with and take it away.
   */
  private updateDiners(seconds: number, gameMinutes: number): void {
    const aside = stepAside(this.place);
    for (const customer of [...this.queue.leaving]) {
      if (customer.walkOff !== 'on' || customer.x < aside.at || this.decided.has(customer)) continue;
      this.decided.add(customer);
      const model = this.customers.get(customer);
      const choose = (hashString(`${customer.orderId}:eat-in`) % 1000) / 1000;
      const canSit = !!model?.hipY && this.clock < CLOSING - 30;
      const diner = model ? this.dineIn.tryToSit(customer.orderId, choose, canSit) : null;
      if (!diner || !model) continue;
      this.queue.release(customer);
      this.customers.delete(customer);
      this.diners.set(diner, { model, cup: null });
    }
    for (const done of this.dineIn.update(seconds, gameMinutes)) {
      const entry = this.diners.get(done);
      this.diners.delete(done);
      if (!entry) continue;
      if (entry.cup) this.scene.remove(entry.cup);
      this.resetPose(entry.model);
      const walker = this.queue.walkOn(done.orderId, aside.at);
      this.decided.add(walker);
      this.customers.set(walker, entry.model);
    }
    for (const [diner, entry] of this.diners) {
      const { model } = entry;
      if (diner.state === 'sitting') {
        const seat = diner.seat;
        const hip = model.hipY ?? 0.86;
        const seatTop = seat.height + 0.03;
        model.root.position.set(seat.x, this.floor(seat.x, seat.z) + seatTop - hip, seat.z);
        const diff = Math.atan2(Math.sin(seat.yaw - model.root.rotation.y), Math.cos(seat.yaw - model.root.rotation.y));
        model.root.rotation.y += diff * Math.min(1, seconds * 10);
        // Thighs forward, feet down towards the ground; one hand lifts the cup now and then.
        const bend = Math.max(1.0, Math.acos(Math.min(1, seatTop / hip)));
        model.legs[0].rotation.x = bend;
        model.legs[1].rotation.x = bend;
        const sip = Math.max(0, Math.sin(this.walkClock * 0.9 + seat.x * 3) - 0.85) / 0.15;
        model.arms[0].rotation.x = 0.55 + sip * 1.1;
        model.arms[1].rotation.x = 0.4;
        if (!entry.cup && seat.cup) {
          entry.cup = this.takeawayCup();
          entry.cup.position.set(seat.cup.x, this.floor(seat.cup.x, seat.cup.z) + seat.cup.y, seat.cup.z);
          this.scene.add(entry.cup);
        }
        continue;
      }
      const p = alongPath(diner.path, diner.walked);
      model.root.position.set(p.x, this.floor(p.x, p.z), p.z);
      const diff = Math.atan2(Math.sin(p.yaw - model.root.rotation.y), Math.cos(p.yaw - model.root.rotation.y));
      model.root.rotation.y += diff * Math.min(1, seconds * 8);
      this.gait(model, p.x, p.z, seconds);
      if (entry.cup && diner.state === 'leaving') {
        this.scene.remove(entry.cup);
        entry.cup = null;
      }
    }
  }

  /** Gait state per person: where they were last frame, how fast they really go (smoothed) and how far through their stride they are. */
  private readonly gaits = new WeakMap<object, { x: number; z: number; speed: number; phase: number }>();

  /**
   * Walk, jog or run by the distance really covered (gait.ts): the legs follow the ground, so a person who slows down or stops slows
   * down or stops their stride, and a fast one reaches further, leans forward, bobs and keeps the elbows bent.
   */
  private gait(model: CustomerModel, x: number, z: number, seconds: number): void {
    let g = this.gaits.get(model.root);
    if (!g) this.gaits.set(model.root, (g = { x, z, speed: 0, phase: ((x * 7.3 + z * 3.1) % 6.28) + 1 }));
    const d = Math.hypot(x - g.x, z - g.z);
    g.x = x;
    g.z = z;
    const jump = d > 1; // a teleport (a new place, sitting down) is not a run
    g.speed += ((seconds > 0 && !jump ? d / seconds : 0) - g.speed) * Math.min(1, seconds * 5);
    const p = gaitFor(g.speed);
    if (!jump) g.phase += (d * Math.PI * 2) / p.cycle;
    const swing = Math.sin(g.phase) * p.hip;
    model.legs[0].rotation.x = swing;
    model.legs[1].rotation.x = -swing;
    model.arms[0].rotation.x = -swing * p.arm;
    model.arms[1].rotation.x = swing * p.arm;
    model.run = p.run;
    model.root.rotation.x += (-p.lean - model.root.rotation.x) * Math.min(1, seconds * 8);
    model.root.position.y += Math.abs(Math.sin(g.phase)) * p.bob;
  }

  /**
   * Body language of someone who ran out of patience (owner, 10 Dec 2026: the walk away looked bad): standing, they shake their head,
   * shrug with both arms out and slump; then they trudge off with the head down, arms hanging, and one look back over the shoulder.
   */
  private disappointed(model: CustomerModel, held: boolean, since: number, x: number, seconds: number): void {
    const t = this.time;
    if (held) {
      const k = Math.min(1, since / GIVE_UP_HOLD);
      if (model.head) {
        model.head.rotation.y += (Math.sin(since * 11) * 0.6 * (1 - k * 0.4) - model.head.rotation.y) * 0.3;
        model.head.rotation.x += (0.15 - model.head.rotation.x) * 0.1;
      }
      // A shrug: both arms out and up a little, then down.
      const shrug = Math.sin(Math.min(1, since / 0.9) * Math.PI);
      model.arms[0].rotation.x = -0.5 * shrug;
      model.arms[1].rotation.x = -0.5 * shrug;
      model.root.rotation.z = Math.sin(since * 11) * 0.03;
      return;
    }
    model.root.rotation.z *= 0.9;
    if (model.head) {
      // Head down while trudging, and one look back at the truck a little way along.
      const glance = Math.max(0, Math.sin((since - 1.8) * 1.6)) > 0 && since < 3.8 ? 0.9 : 0;
      model.head.rotation.y += (glance - model.head.rotation.y) * Math.min(1, seconds * 6);
      model.head.rotation.x += (0.35 - model.head.rotation.x) * Math.min(1, seconds * 4);
    }
    // Shoulders slumped: arms hang forward a little, the body bobs lower with every heavy step.
    model.arms[0].rotation.x += 0.12;
    model.arms[1].rotation.x += 0.12;
    model.root.position.y -= Math.abs(Math.sin(this.walkClock * 6 + x)) * 0.012;
    void t;
  }

  /** A waiting customer's small movements: breathing, a sway, a fidget of the arms, and the head turning to the player now and then looking away. */
  private idle(model: CustomerModel, x: number, z: number, seed: number): void {
    const t = this.time + (seed % 97);
    const breathe = Math.sin(t * 2.1) * 0.006;
    model.root.position.y = this.floor(x, z) + breathe;
    model.root.rotation.z = Math.sin(t * 0.8) * 0.012;
    if (model.card) {
      model.card.mesh.position.y = 0.855 + breathe * 2.5;
      model.card.mesh.rotation.z = Math.sin(t * 0.9) * 0.025;
      return;
    }
    model.arms[0].rotation.x = Math.sin(t * 1.1) * 0.05;
    model.arms[1].rotation.x = Math.sin(t * 1.1 + 2.4) * 0.05;
    if (!model.head) return;
    // Towards the player (the head's front is −z), glancing aside for a moment every few seconds.
    const toPlayer = Math.atan2(this.camera.position.x - x, this.camera.position.z - z) - model.root.rotation.y - Math.PI;
    let want = Math.atan2(Math.sin(toPlayer), Math.cos(toPlayer));
    want = Math.max(-0.75, Math.min(0.75, want));
    const phase = (t * 0.17) % 1;
    if (phase > 0.82) want = Math.sin(seed) > 0 ? 0.55 : -0.55; // a glance aside at the street
    const dip = Math.sin(t * 1.3) * 0.03;
    model.head.rotation.y += (want - model.head.rotation.y) * 0.08;
    model.head.rotation.x += (dip - model.head.rotation.x) * 0.1;
  }

  /** Put the place's strollers in the scene (and take the old ones out). */
  private spawnStrollers(): void {
    for (const { model } of this.strollers) this.scene.remove(model.root);
    this.strollers = (AMBIENT_WALKERS ? strollersAt(this.place) : []).map((s) => {
      const person = personAt(s, this.strollTime);
      return { s, model: this.strollerModel(s, person), person, born: -10, sep: { x: 0, z: 0 } };
    });
  }

  /** The person `person` of a stroller's slot: a runner slot is always a runner; the others are anyone else, a different one each time round. */
  private strollerModel(s: Stroller, person: number): CustomerModel {
    const others = LOOKS_FOR_STROLL.filter((l) => l !== 'runner');
    const look = s.jogger ? 'runner' : others[(s.seed + person) % others.length];
    const model = buildCustomer(look, s.seed + person * 31);
    this.scene.add(model.root);
    model.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
    return model;
  }

  /** Someone sitting on the seat, thighs forward and feet down, with a hand that lifts now and then. */
  private sitOn(model: CustomerModel, seat: { x: number; z: number; yaw: number; height: number }, seconds: number): void {
    const hip = model.hipY ?? 0.86;
    const seatTop = seat.height + 0.03;
    model.root.position.set(seat.x, this.floor(seat.x, seat.z) + seatTop - hip, seat.z);
    const diff = Math.atan2(Math.sin(seat.yaw - model.root.rotation.y), Math.cos(seat.yaw - model.root.rotation.y));
    model.root.rotation.y += diff * Math.min(1, seconds * 10);
    const bend = Math.max(1.0, Math.acos(Math.min(1, seatTop / hip)));
    model.legs[0].rotation.x = bend;
    model.legs[1].rotation.x = bend;
    const sip = Math.max(0, Math.sin(this.walkClock * 0.9 + seat.x * 3) - 0.85) / 0.15;
    model.arms[0].rotation.x = 0.55 + sip * 1.1;
    model.arms[1].rotation.x = 0.4;
  }

  private spawnSitters(): void {
    for (const { model } of this.sitters) this.scene.remove(model.root);
    this.sitters = ambientSeats(this.place).map((seat, i) => {
      // Only people with legs sit (a flat cartoon has none).
      const look = LOOKS_FOR_STROLL[(i + 2) % LOOKS_FOR_STROLL.length];
      const model = buildCustomer(look, 200 + i * 13);
      model.root.rotation.y = seat.yaw;
      this.scene.add(model.root);
      model.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
      return { seat, model };
    });
  }

  private updateStrollers(seconds: number): void {
    for (const { seat, model } of this.sitters) {
      this.sitOn(model, seat, seconds);
      if (model.head) model.head.rotation.y = Math.sin(this.time * 0.3 + seat.x) * 0.4;
    }
    this.strollTime += seconds;
    this.separateStrollers(seconds);
    for (const entry of this.strollers) {
      const { s } = entry;
      const base = strollerAt(s, this.strollTime);
      // Where they really stand: their route, nudged aside so nobody stands in anyone else (`separateStrollers`).
      const p = { ...base, x: base.x + entry.sep.x, z: base.z + entry.sep.z };
      // A new person takes the slot each round (the last one has left from the far end of the place); they come in growing from nothing.
      const person = personAt(s, this.strollTime);
      if (person !== entry.person) {
        this.scene.remove(entry.model.root);
        entry.model = this.strollerModel(s, person);
        entry.person = person;
        entry.born = this.strollTime;
        this.shadowDirty = true;
      }
      const { model } = entry;
      const grow = Math.min(1, (this.strollTime - entry.born) / 0.9);
      model.root.scale.setScalar(grow * grow * (3 - 2 * grow));
      model.root.visible = !entry.hidden;
      model.root.position.set(p.x, this.floor(p.x, p.z), p.z);
      const diff = Math.atan2(Math.sin(p.yaw - model.root.rotation.y), Math.cos(p.yaw - model.root.rotation.y));
      model.root.rotation.y += diff * Math.min(1, seconds * 6);
      // Standing at the end of the walk they idle (breathe, look about) instead of freezing.
      if (!p.walking) this.idle(model, p.x, p.z, s.seed);
      if (!model.card) this.gait(model, p.x, p.z, seconds);
      if (model.card) {
        model.card.mesh.rotation.y = Math.atan2(this.camera.position.x - p.x, this.camera.position.z - p.z) - model.root.rotation.y;
        this.showCard(model, p.x, p.z, p.walking && Math.sin(this.strollTime * 6 + s.seed) > 0 ? 1 : 0);
      }
    }
  }

  /**
   * Nobody walks into anybody (owner, 11 Dec 2026: people overlapped, two on the same spot). Each person keeps an offset from their
   * route: other strollers, the line at the window and the Manager push it, so people pass and stand beside one another; the offset
   * fades away when they are apart. It never takes anyone into a prop or the truck.
   */
  private separateStrollers(seconds: number): void {
    const R = 0.85;
    const k = Math.min(1, seconds * 8);
    const others: { x: number; z: number; r: number }[] = [];
    for (const customer of this.queue.line) {
      const q = queuePosition(customer.x, this.place);
      others.push({ x: q.x, z: q.z, r: 1.0 });
    }
    if (this.manager.visible) others.push({ x: this.manager.position.x, z: this.manager.position.z, r: 1.1 });
    for (const { seat } of this.sitters) others.push({ x: seat.x, z: seat.z, r: 0.8 });
    const spots = this.strollers.map((e) => {
      const b = strollerAt(e.s, this.strollTime);
      return { x: b.x + e.sep.x, z: b.z + e.sep.z, base: b };
    });
    this.strollers.forEach((entry, i) => {
      let px = 0;
      let pz = 0;
      const push = (ox: number, oz: number, r: number) => {
        let dx = spots[i].x - ox;
        let dz = spots[i].z - oz;
        let d = Math.hypot(dx, dz);
        if (d >= r) return;
        if (d < 0.01) {
          const a = entry.s.seed * 2.399; // exactly on top of each other: each goes its own way
          dx = Math.cos(a);
          dz = Math.sin(a);
          d = 1;
        }
        px += (dx / d) * (r - d) * 0.5;
        pz += (dz / d) * (r - d) * 0.5;
      };
      spots.forEach((o, j) => j !== i && push(o.x, o.z, R));
      for (const o of others) push(o.x, o.z, o.r);
      // Take the push, and let the old offset fade when nothing pushes.
      let sx = entry.sep.x * (1 - Math.min(1, seconds * 0.6)) + px * k * 2;
      let sz = entry.sep.z * (1 - Math.min(1, seconds * 0.6)) + pz * k * 2;
      const len = Math.hypot(sx, sz);
      if (len > 1.6) {
        sx *= 1.6 / len;
        sz *= 1.6 / len;
      }
      // Never into a prop or the truck: a push that would end there is halved, then dropped.
      for (let tries = 0; tries < 3 && this.blockedSpot(spots[i].base.x + sx, spots[i].base.z + sz); tries++) {
        sx *= 0.5;
        sz *= 0.5;
      }
      let stuck = false;
      if (this.blockedSpot(spots[i].base.x + sx, spots[i].base.z + sz)) {
        sx = 0;
        sz = 0;
        if (this.blockedSpot(spots[i].base.x, spots[i].base.z)) {
          // Their route itself touches something: step aside to the nearest free spot, or stay out of sight until it is clear.
          stuck = true;
          search: for (const r of [0.5, 1, 1.5, 2.2]) {
            for (let a = 0; a < 8; a++) {
              const cx = Math.cos((a * Math.PI) / 4) * r;
              const cz = Math.sin((a * Math.PI) / 4) * r;
              if (!this.blockedSpot(spots[i].base.x + cx, spots[i].base.z + cz)) {
                sx = cx;
                sz = cz;
                stuck = false;
                break search;
              }
            }
          }
        }
      }
      entry.hidden = stuck;
      // Never a jump (owner, 11 Dec 2026: people teleported when a push was halved or dropped): the offset moves towards where it
      // should be at a walking pace at most, unless that slow way would put the person inside something.
      const mx = sx - entry.sep.x;
      const mz = sz - entry.sep.z;
      const md = Math.hypot(mx, mz);
      const maxStep = 1.1 * seconds;
      if (md > maxStep) {
        const ex = entry.sep.x + (mx / md) * maxStep;
        const ez = entry.sep.z + (mz / md) * maxStep;
        if (!this.blockedSpot(spots[i].base.x + ex, spots[i].base.z + ez)) {
          sx = ex;
          sz = ez;
        }
      }
      entry.sep.x = sx;
      entry.sep.z = sz;
    });
  }

  /** Is this spot inside a prop of the place, or in the truck's way? (People may not stand there.) */
  private blockedSpot(x: number, z: number): boolean {
    if (inTruckZone(x, z)) return true;
    return this.solids?.(x, z, 0.35) === true || PLACE_PROPS[this.place].concat(BACK_PROPS[this.place]).some((p) => Math.hypot(x - p.x, z - p.z) < propRadius(p) + 0.3);
  }

  /** A flat cartoon steps between two frames, and shows its back when it walks away from the player. */
  private showCard(model: CustomerModel, x: number, z: number, step: 0 | 1): void {
    const card = model.card;
    if (!card) return;
    // Where the cartoon looks (yaw 0 = −z) against where the player is.
    const yaw = model.root.rotation.y;
    const away = -Math.sin(yaw) * (this.camera.position.x - x) - Math.cos(yaw) * (this.camera.position.z - z) < 0;
    const material = card.mesh.material as THREE.MeshLambertMaterial;
    const map = (away ? card.back : card.frames)[step];
    if (material.map !== map) {
      material.map = map;
      material.needsUpdate = true;
    }
  }

  /** Standing again after sitting. */
  private resetPose(model: CustomerModel): void {
    model.root.position.y = this.floor(model.root.position.x, model.root.position.z);
    for (const limb of [...model.legs, ...model.arms]) limb.rotation.x = 0;
  }

  /** A paper cup with the truck's red band, set on a diner's table. */
  private takeawayCup(): THREE.Object3D {
    const cup = new THREE.Group();
    const paper = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.11, 8), new THREE.MeshLambertMaterial({ color: inkColour('white'), flatShading: true }));
    paper.position.y = 0.055;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0395, 0.035, 0.035, 8), new THREE.MeshLambertMaterial({ color: inkColour('red'), flatShading: true }));
    band.position.y = 0.05;
    band.scale.setScalar(1.03);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.043, 0.015, 8), new THREE.MeshLambertMaterial({ color: inkColour('ink'), flatShading: true }));
    lid.position.y = 0.117;
    cup.add(paper, band, lid);
    return cup;
  }

  private updateCustomers(seconds: number): void {
    const gameMinutes = this.closingUp ? 0 : this.updateClock(seconds);
    // Customers arrive at their time of day, until closing.
    const next = this.orders[this.nextOrder];
    const due = this.devSpawn || this.clock >= arrivalTime(this.allOrders.indexOf(next), PACE_RULES[this.pace].arrival);
    if (next && this.shopOpened && this.clock < CLOSING && due && this.queue.canJoin() && seconds > 0 && !this.closingUp) {
      this.devSpawn = false;
      const order = this.orders[this.nextOrder++];
      const customer = this.queue.join(order.id);
      if (customer) {
        this.bridge.emit('arrive', true);
        // The order decides who comes: a low-poly person or a 2D cartoon.
        const model = buildCustomer(order.look, hashString(order.id));
        this.scene.add(model.root);
        model.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
        this.customers.set(customer, model);
      }
    }
    // Patience starts when the customer reaches the window (owner, 28 Nov 2026: it was already 3/4 gone on arrival).
    if (!this.ghost) {
      for (const customer of this.queue.tickPatience(patienceMinutes(gameMinutes, seconds, this.clock, CLOSING, GAME_MINUTES_PER_SECOND * this.devSpeed), PACE_RULES[this.pace].patience)) this.bridge.emit('gaveUp', customer.orderId);
    }
    for (const gone of this.queue.update(seconds)) {
      const model = this.customers.get(gone);
      if (model) this.scene.remove(model.root);
      this.customers.delete(gone);
    }
    this.updateDiners(seconds, gameMinutes);
    this.updateStrollers(seconds);
    for (const [customer, model] of this.customers) {
      const p = queuePosition(customer.x, this.place);
      const walking = customer.state !== 'waiting';
      // Someone who gave up walks the way they came, facing where they go and beside the line, never through it (owner, 8 Dec 2026).
      const back = customer.state === 'leaving' && customer.walkOff === 'back';
      // They first stand and react where they are, then step out of the line sideways while they begin to walk (never a jump to the side).
      const held = back && (customer.hold ?? 0) > 0;
      const since = customer.leftFor ?? 0;
      const ease = Math.min(1, Math.max(0, (since - GIVE_UP_HOLD * 0.55) / 1.3));
      const side = back ? 0.85 * ease * ease * (3 - 2 * ease) : 0;
      const qx = p.x + Math.cos(p.yaw) * side;
      const qz = p.z - Math.sin(p.yaw) * side;
      model.root.position.set(qx, this.floor(qx, qz), qz);
      // Turn smoothly towards where they walk, or towards the truck while waiting.
      // Someone who gave up turns slowly: first a half turn while they shake their head, then away.
      const target = held ? FACING_TRUCK + Math.PI * 0.35 * Math.min(1, since / GIVE_UP_HOLD) : walking ? (back ? p.yaw + Math.PI : p.yaw) : FACING_TRUCK;
      const diff = Math.atan2(Math.sin(target - model.root.rotation.y), Math.cos(target - model.root.rotation.y));
      model.root.rotation.y += diff * Math.min(1, seconds * (back ? 3.5 : 8));
      if (!model.card) this.gait(model, qx, qz, seconds);
      // A flat cartoon always turns its card to the player, and steps between two frames.
      if (model.card) {
        const toCamera = Math.atan2(this.camera.position.x - p.x, this.camera.position.z - p.z);
        model.card.mesh.rotation.y = toCamera - model.root.rotation.y;
        this.showCard(model, p.x, p.z, walking && Math.sin(this.walkClock * 8 + p.x) > 0 ? 1 : 0);
        model.card.mesh.position.y = 0.855 + (walking ? Math.abs(Math.sin(this.walkClock * 8 + p.x)) * 0.05 : 0);
      }
      // Waiting is not standing like a statue: they breathe, shift, fidget and look at the player.
      if (!walking) this.idle(model, p.x, p.z, hashString(customer.orderId));
      else if (model.head && !back) model.head.rotation.set(0, 0, 0);
      if (back && !model.card) this.disappointed(model, held, since, p.x, seconds);
    }

    // A ghost has no duties: whoever reaches the window takes their order and walks on.
    if (this.ghost && this.queue.front()) this.queue.serveFront();
    const front = this.queue.front();
    const frontId = front?.orderId ?? null;
    if (frontId !== this.frontOrderId) {
      this.frontOrderId = frontId;
      this.bridge.emit('front', front ? { orderId: front.orderId } : null);
    }
    const patience = front ? { orderId: front.orderId, left: Math.max(0, 1 - front.waited / PACE_RULES[this.pace].patience) } : null;
    const patienceKey = patience ? `${patience.orderId}:${patience.left.toFixed(2)}` : '';
    if (patienceKey !== this.lastPatience) {
      this.lastPatience = patienceKey;
      this.bridge.emit('patience', patience);
    }
    // The Manager knocks once a day: at their time, or as soon as every customer has been handled.
    const noneToCome = this.clock >= CLOSING || this.nextOrder >= this.orders.length;
    const quietForGood = noneToCome && this.queue.line.length === 0;
    if (!this.ghost && this.clock < CLOSING && (this.clock >= KNOCK_TIME || quietForGood)) this.callManager();
    // At closing time an unanswered Manager gives up too.
    if (this.clock >= CLOSING && this.knocking && this.doorTarget === 0) this.knocking = false;
    // The day is over once nobody else will come, the line is empty, and the Manager has been seen to.
    if (!this.closed && quietForGood && (this.managerDone || this.clock >= CLOSING)) {
      this.closed = true;
      this.bridge.emit('closed', true);
    }
  }

  /** Where the front customer's head is on screen, for the speech bubble. */
  private emitAnchor(): void {
    const front = this.queue.front();
    let anchor: { x: number; y: number } | null = null;
    if (front) {
      const p = queuePosition(front.x, this.place);
      const head = new THREE.Vector3(p.x, GROUND_Y + 1.95, p.z).project(this.camera);
      if (head.z < 1 && Math.abs(head.x) < 1.1 && Math.abs(head.y) < 1.1) {
        anchor = { x: (head.x + 1) / 2, y: (1 - head.y) / 2 };
      }
    }
    const key = anchor ? `${anchor.x.toFixed(3)},${anchor.y.toFixed(3)}` : '';
    if (key !== this.lastAnchor) {
      this.lastAnchor = key;
      this.bridge.emit('anchor', anchor);
    }
  }

  /**
   * The white outline round what is being pointed at (the tour's object, or the hint's customer and object) and, for the
   * object to use, where to look (owner, 3 Dec 2026). The outline follows the shape of the thing itself.
   */
  private emitHints(): void {
    const managerHere = this.manager.visible && this.doorAmount > 0.5; // door open: the guide leads to him, not to the door
    const ids: HintTarget[] = this.tourView ? (this.tourObject ? [this.tourObject] : []) : this.hint && !this.paused && !this.panelOpen && !this.closingUp ? this.hint.map((id) => (id === 'back-door' && managerHere ? 'manager' : id)) : [];
    const front = this.queue.front();
    const key = ids.map((id) => (id === 'customer' ? `customer:${front ? front.orderId : ''}` : id)).join('|') + (this.truckGroup ? this.truckGroup.uuid : '');
    if (key !== this.outlineKey) {
      this.outlineKey = key;
      const meshes: THREE.Mesh[] = [];
      for (const id of ids) {
        if (id === 'customer') {
          const model = front ? this.customers.get(front) : undefined;
          if (model) meshes.push(...meshesOf(model.root));
        } else if (id === 'manager') {
          meshes.push(...meshesOf(this.manager));
        } else {
          const b = INTERACTABLE_BOXES.find((x) => x.id === id)?.box;
          if (b) meshes.push(...meshesInBox([this.truckGroup, this.exteriorGroup].filter(Boolean), b));
        }
      }
      this.outline.set(meshes);
    }
    this.outline.update(this.time);

    // Where to look: the object to use (not the customer), while playing.
    let guide: HintGuide | null = null;
    const target = this.tourView || this.paused || this.panelOpen || this.closingUp ? null : ids.find((id) => id !== 'customer');
    const mp = this.manager.position;
    const box = target === 'manager' ? { min: { x: mp.x - 0.3, y: mp.y + 1.0, z: mp.z - 0.3 }, max: { x: mp.x + 0.3, y: mp.y + 1.5, z: mp.z + 0.3 } } : target ? INTERACTABLE_BOXES.find((x) => x.id === target)?.box : undefined;
    if (target && box) {
      const c = new THREE.Vector3((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, (box.min.z + box.max.z) / 2);
      const cs = c.clone().applyMatrix4(this.camera.matrixWorldInverse);
      const p = c.clone().project(this.camera);
      const front = cs.z < 0;
      const onScreen = front && Math.abs(p.x) < 0.88 && Math.abs(p.y) < 0.85;
      let dx = cs.x;
      let dy = cs.y;
      if (!front && Math.abs(dx) < 0.2) dx = 1; // straight behind: turn either way
      const len = Math.hypot(dx, dy) || 1;
      guide = { id: target, onScreen, x: (p.x + 1) / 2, y: (1 - p.y) / 2, dx: dx / len, dy: dy / len, centred: onScreen && Math.abs(p.x) < 0.1 && Math.abs(p.y) < 0.18 };
    }
    const gkey = guide ? `${guide.id}${guide.onScreen}${guide.x.toFixed(2)}${guide.y.toFixed(2)}${guide.dx.toFixed(2)}${guide.dy.toFixed(2)}${guide.centred}` : '';
    if (gkey !== this.lastHint) {
      this.lastHint = gkey;
      this.bridge.emit('hintGuide', guide);
    }
  }

  /** The place around the truck (the park, the harbour…), for `this.place`. */
  private makePlace(): THREE.Group {
    const place = buildPlace(this.place);
    this.setSky = place.userData.setSky as typeof this.setSky;
    this.updatePlace = place.userData.update as typeof this.updatePlace;
    this.placeGroup = place;
    return place;
  }

  /** Park somewhere else (9.22): swap the place in the same page. Only used on the morning map, before anyone is queuing. */
  private changePlace(id: PlaceId): void {
    if (id === this.place) return;
    this.scene.remove(this.placeGroup);
    this.placeGroup.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
    });
    this.place = id;
    this.dineIn = new DineIn(id);
    const place = this.makePlace();
    this.scene.add(place);
    this.shadowFlags(place);
    mergeStatic(place, place.userData.update as ((t: number, r: number) => void) | undefined);
    this.lastSkyMinute = -1;
    this.solids = place.userData.solids;
    setSolids(this.place, this.solids);
    this.applySky();
    this.spawnStrollers();
    this.spawnSitters();
  }

  /** The truck's inside and outside, built from the current look (also called again when an upgrade is bought). */
  private makeTruck(): void {
    const truck = buildTruck();
    this.setWallClock = truck.userData.setClock as (minutes: number) => void;
    this.setWallClock(this.clock);
    this.setDoor = truck.userData.setDoor as (open: number, knockTime?: number) => void;
    this.setShutter = truck.userData.setShutter as (closed: number) => void;
    this.setSwitches = truck.userData.setSwitches as (indoorOn: boolean, outdoorOn: boolean) => void;
    this.setShutter(this.shutterAmount);
    this.applySwitches();
    const exterior = buildExterior();
    this.steam = (exterior.userData.steam as THREE.Object3D[]) ?? [];
    this.setOpenSign = (exterior.userData.setOpen as (open: boolean) => void) ?? (() => {});
    this.truckGroup = truck;
    this.exteriorGroup = exterior;
    this.setAwning = (exterior.userData.setAwning as (closed: number) => void) ?? (() => {});
    this.setAwning(this.awningAmount);
    this.scene.add(truck, exterior);
    this.lamps = [];
    lightFromLamps(truck, this.indoor);
    for (const group of [truck, exterior]) {
      group.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
        const light = o as THREE.PointLight;
        if ((light as unknown as THREE.Light).isLight && light.userData.lamp) this.lamps.push(light);
      });
    }
    this.lastSkyMinute = -1;
  }

  /** An upgrade was bought or put on (9.20): build the truck again in place, with no reload. */
  private rebuildTruck(look: TruckLookInput): void {
    setTruckLook(look);
    for (const group of [this.truckGroup, this.exteriorGroup]) {
      this.scene.remove(group);
      group.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
      });
    }
    this.makeTruck();
    this.setOpenSign(this.signOpen);
  }

  destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.offs.forEach((off) => off());
    if (document.pointerLockElement) document.exitPointerLock();
    this.look.dispose();
    this.rain.dispose();
    this.clouds.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
