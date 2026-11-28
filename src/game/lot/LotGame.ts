import * as THREE from 'three';
import { inkColour } from '../truck/colour';
import { block, buildTruck } from '../truck/build';
import { buildSeller } from '../truck/character';
import { buildExterior } from '../truck/exterior';
import type { TruckBridge } from '../truck/bridge';
import { getLook } from '../truck/lookSettings';
import { GROUND_Y, TRUCK } from '../truck/world';
import { canTalk, LOT_BOUNDS, LOT_START, resolveWalk, SELLER, sideOf, SIDES, type Spot } from './lotRules';

const EYE = 1.6;
const WALK_SPEED = 2.4;
const MOUSE_SENSITIVITY = 0.0024;
const TOUCH_SENSITIVITY = 0.005;
const MAX_PITCH = 1.1;

export type LotHooks = {
  /** The seller can be talked to now (or no longer). */
  onNear: (near: boolean) => void;
  /** Which sides of the truck have been looked at, in `SIDES` order. */
  onInspected: (visited: boolean[]) => void;
  /** E, Enter or the Use button. */
  onUse: () => void;
};

/** A small flat sign with words on it. */
function sign(text: string, w: number, h: number, bg: string, fg: string): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round((512 * h) / w);
  const c = canvas.getContext('2d');
  if (c) {
    c.fillStyle = bg;
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.strokeStyle = fg;
    c.lineWidth = 14;
    c.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);
    c.fillStyle = fg;
    c.font = `800 ${Math.round(canvas.height * 0.42)}px sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, canvas.width / 2, canvas.height / 2 + 4);
  }
  const texture = new THREE.CanvasTexture(canvas);
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture }));
}

/**
 * The truck lot (9.15b): a bare used-truck yard with the shabby truck, its seller, and a fence.
 * First person: WASD or the touch stick to walk, drag to look. Rules are in lotRules.ts.
 */
export class LotGame {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(70, 1, 0.1, 120);
  private readonly seller = buildSeller();
  private readonly observer: ResizeObserver;
  private readonly offs: (() => void)[] = [];
  private pos: Spot = { x: LOT_START.x, z: LOT_START.z };
  private yaw: number = LOT_START.yaw;
  private pitch = 0;
  private keys = { forward: false, back: false, left: false, right: false };
  private near = false;
  private visited = SIDES.map(() => false);
  private paused = false;
  private frame = 0;
  private last = performance.now();
  private time = 0;
  private dragging: number | null = null;

  constructor(
    private readonly parent: HTMLElement,
    private readonly bridge: TruckBridge,
    private readonly hooks: LotHooks,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.domElement.className = 'lot-canvas';
    parent.appendChild(this.renderer.domElement);

    this.scene.background = inkColour('peach');
    this.scene.fog = new THREE.Fog(inkColour('peach'), 16, 60);
    this.scene.add(new THREE.AmbientLight(0xffffff, 1.15 * Math.PI * 0.5));
    const sun = new THREE.DirectionalLight(0xfff0d8, 1.1 * Math.PI);
    sun.position.set(-6, 10, -8);
    this.scene.add(sun);
    this.scene.add(this.camera);
    this.buildLot();

    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(parent);
    this.resize();
    this.bind();
    this.loop();
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) this.keys = { forward: false, back: false, left: false, right: false };
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    for (const off of this.offs) off();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  // ── The lot ─────────────────────────────────────────────────────────────────────────

  private buildLot(): void {
    const g = new THREE.Group();
    // Packed dirt, with grass beyond the fence.
    const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 24), new THREE.MeshLambertMaterial({ color: inkColour('grass') }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = GROUND_Y - 0.01;
    g.add(ground);
    block(g, 'concrete', [LOT_BOUNDS.minX, GROUND_Y - 0.005, LOT_BOUNDS.minZ, LOT_BOUNDS.maxX, GROUND_Y + 0.005, LOT_BOUNDS.maxZ]);
    // The fence round the lot, with a gap at the gate where the player arrives.
    const post = (x: number, z: number) => block(g, 'woodDark', [x - 0.07, GROUND_Y, z - 0.07, x + 0.07, GROUND_Y + 1.3, z + 0.07]);
    for (let x = LOT_BOUNDS.minX; x <= LOT_BOUNDS.maxX; x += 2.2) {
      post(x, LOT_BOUNDS.maxZ + 0.2);
      if (Math.abs(x - LOT_START.x) > 1.8) post(x, LOT_BOUNDS.minZ - 0.2);
    }
    for (let z = LOT_BOUNDS.minZ; z <= LOT_BOUNDS.maxZ; z += 2.2) {
      post(LOT_BOUNDS.minX - 0.2, z);
      post(LOT_BOUNDS.maxX + 0.2, z);
    }
    block(g, 'wood', [LOT_BOUNDS.minX - 0.2, GROUND_Y + 0.5, LOT_BOUNDS.maxZ + 0.17, LOT_BOUNDS.maxX + 0.2, GROUND_Y + 0.75, LOT_BOUNDS.maxZ + 0.23]);
    block(g, 'wood', [LOT_BOUNDS.minX - 0.23, GROUND_Y + 0.5, LOT_BOUNDS.minZ, LOT_BOUNDS.minX - 0.17, GROUND_Y + 0.75, LOT_BOUNDS.maxZ]);
    block(g, 'wood', [LOT_BOUNDS.maxX + 0.17, GROUND_Y + 0.5, LOT_BOUNDS.minZ, LOT_BOUNDS.maxX + 0.23, GROUND_Y + 0.75, LOT_BOUNDS.maxZ]);
    // The gate sign on two posts.
    for (const dx of [-2.2, 2.2]) block(g, 'woodDark', [LOT_START.x + dx - 0.08, GROUND_Y, LOT_BOUNDS.minZ - 0.28, LOT_START.x + dx + 0.08, GROUND_Y + 2.6, LOT_BOUNDS.minZ - 0.12]);
    const gate = sign('USED TRUCKS', 4.2, 0.9, '#e4573d', '#fffaf0');
    gate.position.set(LOT_START.x, GROUND_Y + 2.35, LOT_BOUNDS.minZ - 0.3);
    gate.rotation.y = Math.PI;
    g.add(gate);
    // A "for sale" board standing by the truck.
    block(g, 'woodDark', [SELLER.x - 1.4 - 0.05, GROUND_Y, SELLER.z + 0.6, SELLER.x - 1.4 + 0.05, GROUND_Y + 1.1, SELLER.z + 0.7]);
    const forSale = sign('FOR SALE', 1.3, 0.55, '#fffaf0', '#e4573d');
    forSale.position.set(SELLER.x - 1.4, GROUND_Y + 1.1, SELLER.z + 0.58);
    forSale.rotation.y = Math.PI;
    g.add(forSale);
    // Tyres, crates and cones, so the yard feels lived in.
    const tyre = (x: number, z: number, y = 0) => {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.24, 10), new THREE.MeshLambertMaterial({ color: inkColour('ink') }));
      t.position.set(x, GROUND_Y + 0.12 + y, z);
      g.add(t);
    };
    for (const [x, z] of [[-6, -2], [-6.9, -1.4], [-6.3, -0.4]]) tyre(x, z);
    tyre(-6.4, -1.3, 0.24);
    block(g, 'wood', [6.2, GROUND_Y, 3.2, 7, GROUND_Y + 0.7, 4]);
    block(g, 'woodDark', [6.9, GROUND_Y, 2.6, 7.6, GROUND_Y + 0.5, 3.3]);
    for (const [x, z] of [[-3.3, -5.2], [4.6, -4.4], [-8.5, 5.2]]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.6, 8), new THREE.MeshLambertMaterial({ color: inkColour('mustard') }));
      cone.position.set(x, GROUND_Y + 0.3, z);
      g.add(cone);
    }
    this.scene.add(g);

    // The truck: shabby, as every new player's truck starts (9.7), with mud splashed on it.
    const truck = buildTruck();
    const exterior = buildExterior();
    this.scene.add(truck, exterior);
    const mud = (x: number, y: number, z: number, w: number, h: number) => block(this.scene, 'woodDark', [x, y, z, x + w, y + h, z + 0.012]);
    const front = -TRUCK.depth / 2 - 0.16;
    mud(-2.4, 0.1, front, 0.9, 0.35);
    mud(0.9, 0.05, front, 1.2, 0.25);
    mud(-0.4, 0.2, front, 0.3, 0.3);
    const back = TRUCK.depth / 2 + 0.15;
    mud(-1.8, 0.1, back - 0.012, 1.4, 0.3);
    mud(1.2, 0.2, back - 0.012, 0.8, 0.4);

    this.seller.position.set(SELLER.x, GROUND_Y, SELLER.z);
    this.seller.rotation.y = 0;
    this.scene.add(this.seller);
  }

  // ── Input ───────────────────────────────────────────────────────────────────────────

  private bind(): void {
    const key = (down: boolean) => (e: KeyboardEvent) => {
      const k = e.code;
      if (k === 'KeyW' || k === 'ArrowUp') this.keys.forward = down && !this.paused;
      else if (k === 'KeyS' || k === 'ArrowDown') this.keys.back = down && !this.paused;
      else if (k === 'KeyA' || k === 'ArrowLeft') this.keys.left = down && !this.paused;
      else if (k === 'KeyD' || k === 'ArrowRight') this.keys.right = down && !this.paused;
      else if (down && !e.repeat && (k === 'KeyE' || k === 'Enter') && !this.paused) this.hooks.onUse();
    };
    const kd = key(true);
    const ku = key(false);
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    this.offs.push(() => window.removeEventListener('keydown', kd), () => window.removeEventListener('keyup', ku));

    // Mouse: drag to look (the touch controls do their own looking through the bridge).
    const canvas = this.renderer.domElement;
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      this.dragging = e.pointerId;
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (this.dragging !== e.pointerId || this.paused) return;
      this.look(e.movementX * MOUSE_SENSITIVITY * getLook(), e.movementY * MOUSE_SENSITIVITY * getLook());
    };
    const up = (e: PointerEvent) => {
      if (this.dragging === e.pointerId) this.dragging = null;
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    this.offs.push(
      () => canvas.removeEventListener('pointerdown', down),
      () => canvas.removeEventListener('pointermove', move),
      () => canvas.removeEventListener('pointerup', up),
      () => canvas.removeEventListener('pointercancel', up),
      this.bridge.on('touchMove', ({ x, y }) => {
        this.keys = this.paused ? this.keys : { forward: y < -0.3, back: y > 0.3, left: x < -0.3, right: x > 0.3 };
      }),
      this.bridge.on('touchLook', ({ dx, dy }) => {
        if (!this.paused) this.look(dx * TOUCH_SENSITIVITY * getLook(), dy * TOUCH_SENSITIVITY * getLook());
      }),
      this.bridge.on('touchUse', () => !this.paused && this.hooks.onUse()),
    );
  }

  private look(dx: number, dy: number): void {
    this.yaw -= dx;
    this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.pitch - dy));
  }

  // ── Frame ───────────────────────────────────────────────────────────────────────────

  private resize(): void {
    const w = Math.max(1, this.parent.clientWidth);
    const h = Math.max(1, this.parent.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private loop = (): void => {
    const now = performance.now();
    const seconds = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.time += seconds;
    this.step(seconds);
    this.renderer.render(this.scene, this.camera);
    this.frame = requestAnimationFrame(this.loop);
  };

  private step(seconds: number): void {
    const forward = (this.keys.forward ? 1 : 0) - (this.keys.back ? 1 : 0);
    const strafe = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    if (forward || strafe) {
      const len = Math.hypot(forward, strafe) || 1;
      const fx = -Math.sin(this.yaw);
      const fz = -Math.cos(this.yaw);
      const rx = Math.cos(this.yaw);
      const rz = -Math.sin(this.yaw);
      this.pos = resolveWalk({
        x: this.pos.x + ((fx * forward + rx * strafe) / len) * WALK_SPEED * seconds,
        z: this.pos.z + ((fz * forward + rz * strafe) / len) * WALK_SPEED * seconds,
      });
    }
    this.camera.position.set(this.pos.x, GROUND_Y + EYE, this.pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');

    // The seller turns to whoever stands near, and sways a little.
    const toPlayer = Math.atan2(this.pos.x - SELLER.x, this.pos.z - SELLER.z);
    const faceTo = Math.PI + toPlayer; // the figure faces −z
    const d = Math.atan2(Math.sin(faceTo - this.seller.rotation.y), Math.cos(faceTo - this.seller.rotation.y));
    this.seller.rotation.y += d * Math.min(1, seconds * 3);
    this.seller.position.y = GROUND_Y + Math.sin(this.time * 2) * 0.004;

    const near = canTalk(this.pos, this.yaw);
    if (near !== this.near) {
      this.near = near;
      this.hooks.onNear(near);
    }
    const side = sideOf(this.pos);
    if (side) {
      const i = SIDES.indexOf(side);
      if (!this.visited[i]) {
        this.visited[i] = true;
        this.hooks.onInspected([...this.visited]);
      }
    }
  }
}
