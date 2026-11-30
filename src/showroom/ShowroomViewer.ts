import * as THREE from 'three';
import { inkColour } from '../game/truck/colour';
import { buildCustomer, buildManager, buildTruck, block } from '../game/truck/build';
import { buildGrandpa } from '../game/truck/character';
import { buildExterior } from '../game/truck/exterior';
import { kindFor } from '../game/truck/looks';
import { LookPass } from '../game/truck/lookPass';
import { setTruckLook, type TruckLookInput } from '../game/truck/look';
import { buildPlace } from '../game/truck/scenery';
import { LOOKS } from '../sql-core/truck/orders';
import { PLACES } from '../sql-core/truck/places';
import { SECTIONS, cameraFor, customerSpot, placeSpot, type SectionId } from './showroom';

export const CUSTOMER_ROWS = 8;
export type Label = { section: SectionId; text: string; pos: THREE.Vector3; sub?: boolean };
type Mode = 'outside' | 'inside';

/**
 * The showroom's flat world: every 3D thing of the game laid out in rows on one floor, so the developer
 * can fly round and look at it without playing. It owns its renderer and stops drawing when paused
 * (the curriculum page) so nothing runs in the background.
 */
export class ShowroomViewer {
  readonly labels: Label[] = [];
  private readonly renderer = new THREE.WebGLRenderer({ antialias: false });
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(55, 1, 0.05, 600);
  private readonly look = new LookPass();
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
  private readonly cartoons: THREE.Mesh[] = [];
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
    this.renderer.domElement.className = 'showroom-canvas';
    parent.appendChild(this.renderer.domElement);
    this.scene.background = inkColour('peach');
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.5 * Math.PI), new THREE.HemisphereLight(0xcfe6ff, 0xb08a64, 0.38 * Math.PI));
    const sun = new THREE.DirectionalLight(0xffffff, 0.7 * Math.PI);
    sun.position.set(30, 60, 40);
    this.scene.add(sun);

    // The flat floor everything stands on.
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshLambertMaterial({ color: inkColour('concrete') }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.5;
    this.scene.add(floor);

    this.buildTrucks();
    this.buildCustomers();
    this.buildCharacters();
    this.buildPlaces();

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
    this.exterior = buildExterior();
    this.scene.add(this.truck, this.exterior);
    this.applyMode();
  }

  private buildTrucks(): void {
    this.rebuildTruckModels();
    this.labels.push({ section: 'trucks', text: 'Query Truck: outside / inside (buttons on the right)', pos: new THREE.Vector3(0, 6.2, 0) });
  }

  /** Outside: the shell only. Inside: the interior only (its roof is skipped by standing the camera inside). */
  private applyMode(): void {
    if (this.truck) this.truck.visible = this.mode === 'inside';
    if (this.exterior) this.exterior.visible = this.mode === 'outside';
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

  setLook(look: TruckLookInput): void {
    this.lookInput = look;
    this.rebuildTruckModels();
  }

  private buildCustomers(): void {
    const names: Record<string, string> = { student: 'student', runner: 'runner', painter: 'painter', office: 'office worker', grandpa: 'older customer' };
    LOOKS.forEach((kind, col) => {
      const head = customerSpot(col, 0);
      this.labels.push({ section: 'customers', text: names[kind] ?? kind, pos: new THREE.Vector3(head.x, 3.2, head.z - 2.2) });
      for (let row = 0; row < CUSTOMER_ROWS; row++) {
        const seed = row * 7 + col * 3 + 1;
        const model = buildCustomer(kind, seed);
        const spot = customerSpot(col, row);
        model.root.position.set(spot.x, 0, spot.z);
        model.root.rotation.y = Math.PI; // facing the camera, which stands at +z
        this.scene.add(model.root);
        if (model.card) this.cartoons.push(model.card.mesh);
        this.labels.push({ section: 'customers', text: `seed ${seed} · ${kindFor(seed)}`, pos: new THREE.Vector3(spot.x, 0.1, spot.z + 0.6), sub: true });
      }
    });
  }

  private buildCharacters(): void {
    const items: [string, THREE.Group, number][] = [['Grandpa', buildGrandpa(), -1.5], ['The Manager', buildManager(), 1.5]];
    for (const [name, model, x] of items) {
      model.position.set(x, 0, 80);
      model.rotation.y = Math.PI;
      this.scene.add(model);
      this.labels.push({ section: 'characters', text: name, pos: new THREE.Vector3(x, 2.1, 80) });
    }
    block(this.scene as unknown as THREE.Object3D, 'inkSoft', [-3, -0.35, 79, 3, -0.3, 81]);
  }

  private buildPlaces(): void {
    PLACES.forEach((place, i) => {
      const g = buildPlace(place.id);
      const spot = placeSpot(i);
      g.position.set(spot.x, 0, spot.z);
      this.scene.add(g);
      this.labels.push({ section: 'places', text: `${place.icon} ${place.name.en}`, pos: new THREE.Vector3(spot.x, 12, spot.z - 40) });
    });
  }

  // ── Camera ──────────────────────────────────────────────────────────────────────────

  /** Fly to one of the five places (the places section's own list). */
  goToPlace(index: number): void {
    this.active = 'places';
    const spot = placeSpot(index);
    this.flyTo(new THREE.Vector3(spot.x, 0, spot.z - 30), 0.5, 0, 75, true);
  }

  goTo(id: SectionId, animate = true): void {
    this.active = id;
    const s = SECTIONS.find((x) => x.id === id);
    if (!s?.focus) return;
    if (this.mode === 'inside') this.setMode('outside');
    const cam = cameraFor(s);
    this.flyTo(new THREE.Vector3(...cam.target), 0.35, 0, s.focus.distance, animate);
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
      if (drag.pan) this.pan(-dx * this.dist * 0.0016, dy * this.dist * 0.0016);
      else {
        this.yaw -= dx * 0.005;
        this.pitch = Math.max(-1.3, Math.min(1.45, this.pitch + dy * 0.005));
      }
    };
    const up = () => (drag = null);
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      this.dist = Math.max(0.8, Math.min(220, this.dist * Math.exp(e.deltaY * 0.0012)));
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

  /** Slide the target along the screen's right and forward directions. */
  private pan(right: number, forward: number): void {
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
    const speed = (this.keys.has('shift') ? 3 : 1) * this.dist * 0.6 * dt;
    const k = this.keys;
    if (k.has('w') || k.has('arrowup')) this.pan(0, -speed);
    if (k.has('s') || k.has('arrowdown')) this.pan(0, speed);
    if (k.has('a') || k.has('arrowleft')) this.pan(-speed, 0);
    if (k.has('d') || k.has('arrowright')) this.pan(speed, 0);
    if (k.has('q')) this.target.y = Math.max(0, this.target.y - speed);
    if (k.has('e')) this.target.y += speed;

    // Orbit: inside the truck the camera is at the target and looks outwards.
    const cp = Math.cos(this.pitch);
    const offset = new THREE.Vector3(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp);
    if (this.mode === 'inside' && this.active === 'trucks' && !this.tween) {
      this.camera.position.copy(this.target);
      this.camera.lookAt(this.target.clone().addScaledVector(offset, -1));
    } else {
      this.camera.position.copy(this.target).addScaledVector(offset, this.dist);
      this.camera.position.y = Math.max(0.2, this.camera.position.y);
      this.camera.lookAt(this.target);
    }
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
