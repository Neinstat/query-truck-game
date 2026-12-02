import * as THREE from 'three';
import { inkColour } from '../truck/colour';
import { block, buildTruck } from '../truck/build';
import { buildGrandpa, buildManager } from '../truck/character';
import { buildExterior } from '../truck/exterior';
import { getLook } from '../truck/lookSettings';
import { GROUND_Y, TRUCK } from '../truck/world';
import { GARAGE, GARAGE_CAMERA, GRANDPA_SPOT, MANAGER_SPOT, lookAngles, type Focus } from './garageRules';

const DRAG_SENSITIVITY = 0.0035;
const MAX_PITCH = 0.9;
const HX = TRUCK.length / 2;
const HZ = TRUCK.depth / 2;

/** A flat sign with words on it (a canvas texture). */
function sign(text: string, w: number, h: number, bg: string, fg: string): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.round((1024 * h) / w);
  const c = canvas.getContext('2d');
  if (c) {
    c.fillStyle = bg;
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.strokeStyle = fg;
    c.lineWidth = 16;
    c.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);
    c.fillStyle = fg;
    c.font = `800 ${Math.round(canvas.height * 0.4)}px Fredoka, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, canvas.width / 2, canvas.height / 2 + 4);
  }
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas) }));
}

/**
 * Grandpa's garage (9.16, owner's request: indoors, not outside): the opening story's last scene. A warm,
 * closed room with the truck, Grandpa and The Manager. The player stands still; the camera turns to whoever
 * is talking (`focus`), and a drag looks around. Nothing to walk to and nothing to buy.
 */
export class GarageGame {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(62, 1, 0.1, 60);
  private readonly grandpa = buildGrandpa();
  private readonly manager = buildManager();
  private readonly observer: ResizeObserver;
  private readonly offs: (() => void)[] = [];
  private yaw: number;
  private pitch: number;
  private target: { yaw: number; pitch: number };
  private focus: Focus = 'truck';
  private dragging: number | null = null;
  private frame = 0;
  private last = performance.now();
  private time = 0;

  constructor(private readonly parent: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.domElement.className = 'garage-canvas';
    parent.appendChild(this.renderer.domElement);

    this.scene.background = inkColour('woodDark');
    // Soft light all round, a fill from behind the player, and the two warm lamps (below).
    this.scene.add(new THREE.AmbientLight(0xfff6ea, 1.7));
    const fill = new THREE.DirectionalLight(0xfff1dc, 1.9);
    fill.position.set(2, 6, -9);
    this.scene.add(fill);
    this.scene.add(this.camera);
    this.build();

    this.target = lookAngles(GARAGE_CAMERA, 'truck');
    this.yaw = this.target.yaw;
    this.pitch = this.target.pitch;
    this.camera.position.set(GARAGE_CAMERA.x, GARAGE_CAMERA.y, GARAGE_CAMERA.z);

    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(parent);
    this.resize();
    this.bind();
    this.loop();
  }

  /** Turn to whoever is talking now. */
  setFocus(focus: Focus): void {
    this.focus = focus;
    this.target = lookAngles(GARAGE_CAMERA, focus);
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    for (const off of this.offs) off();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  // ── The garage ──────────────────────────────────────────────────────────────────────

  private build(): void {
    const g = new THREE.Group();
    const { minX, maxX, minZ, maxZ, height } = GARAGE;
    const top = GROUND_Y + height;
    // Concrete floor with painted parking lines and an old oil stain.
    block(g, 'concrete', [minX, GROUND_Y - 0.1, minZ, maxX, GROUND_Y, maxZ]);
    for (const z of [-HZ - 0.5, HZ + 0.5]) block(g, 'mustard', [-HX - 1.6, GROUND_Y, z - 0.06, HX + 0.6, GROUND_Y + 0.004, z + 0.06]);
    const stain = new THREE.Mesh(new THREE.CircleGeometry(0.7, 14), new THREE.MeshLambertMaterial({ color: inkColour('inkSoft') }));
    stain.rotation.x = -Math.PI / 2;
    stain.position.set(1.8, GROUND_Y + 0.006, -HZ - 1.2);
    stain.scale.set(1.3, 0.8, 1);
    g.add(stain);
    // Walls: cream plaster over a wooden skirting band, and a dark ceiling with beams.
    block(g, 'paperShade', [minX, GROUND_Y, maxZ, maxX, top, maxZ + 0.2]);
    block(g, 'paperShade', [minX, GROUND_Y, minZ - 0.2, maxX, top, minZ]);
    block(g, 'paperShade', [maxX, GROUND_Y, minZ, maxX + 0.2, top, maxZ]);
    block(g, 'paperShade', [minX - 0.2, GROUND_Y, minZ, minX, top, maxZ]);
    block(g, 'wood', [minX, GROUND_Y, maxZ - 0.03, maxX, GROUND_Y + 0.9, maxZ]);
    block(g, 'wood', [minX, GROUND_Y, minZ, maxX, GROUND_Y + 0.9, minZ + 0.03]);
    block(g, 'wood', [maxX - 0.03, GROUND_Y, minZ, maxX, GROUND_Y + 0.9, maxZ]);
    block(g, 'woodDark', [minX, top, minZ, maxX, top + 0.1, maxZ]);
    for (let x = minX + 1.2; x < maxX; x += 2.4) block(g, 'wood', [x - 0.12, top - 0.22, minZ, x + 0.12, top, maxZ]);

    // The roller door in front of the car (the car tows the trailer out this way), with a hazard stripe.
    const doorZ = 2.7;
    block(g, 'inkSoft', [minX, GROUND_Y, -doorZ - 0.15, minX + 0.06, GROUND_Y + 4.4, doorZ + 0.15]);
    for (let y = GROUND_Y + 0.12; y < GROUND_Y + 4.25; y += 0.24) block(g, 'concrete', [minX + 0.06, y, -doorZ, minX + 0.1, y + 0.18, doorZ]);
    for (let z = -doorZ; z < doorZ; z += 0.5) block(g, 'mustard', [minX + 0.1, GROUND_Y + 0.02, z, minX + 0.12, GROUND_Y + 0.14, z + 0.25]);
    block(g, 'ink', [minX + 0.1, GROUND_Y + 0.02, -0.35, minX + 0.16, GROUND_Y + 0.1, 0.35]);

    // Back wall: the old sign, a pegboard of tools and shelves with paint cans and boxes.
    const since = sign('QUERY TRUCK · SINCE 1986', 4.2, 0.62, '#e4573d', '#fffaf0');
    since.position.set(0, GROUND_Y + 4.3, maxZ - 0.01);
    since.rotation.y = Math.PI;
    g.add(since);
    block(g, 'woodDark', [-4.6, GROUND_Y + 1.2, maxZ - 0.06, -1.8, GROUND_Y + 2.5, maxZ]);
    for (const [x, y, w, h, ink] of [[-4.3, 2.2, 0.08, 0.45, 'ink'], [-3.9, 2.0, 0.3, 0.06, 'red'], [-3.4, 1.6, 0.08, 0.6, 'inkSoft'], [-2.9, 2.1, 0.25, 0.25, 'teal'], [-2.4, 1.5, 0.08, 0.7, 'ink']] as [number, number, number, number, 'ink' | 'red' | 'inkSoft' | 'teal'][]) {
      block(g, ink, [x, GROUND_Y + y, maxZ - 0.1, x + w, GROUND_Y + y + h, maxZ - 0.06]);
    }
    for (const y of [0.9, 1.7, 2.5]) block(g, 'wood', [1.4, GROUND_Y + y, maxZ - 0.5, 4.8, GROUND_Y + y + 0.06, maxZ]);
    const can = (x: number, y: number, ink: 'red' | 'teal' | 'mustard' | 'white') => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.3, 10), new THREE.MeshLambertMaterial({ color: inkColour(ink) }));
      m.position.set(x, GROUND_Y + y + 0.21, maxZ - 0.25);
      g.add(m);
    };
    can(1.8, 0.9, 'red');
    can(2.2, 0.9, 'teal');
    can(3.9, 1.7, 'mustard');
    can(4.3, 1.7, 'white');
    block(g, 'wood', [2.6, GROUND_Y + 0.96, maxZ - 0.45, 3.4, GROUND_Y + 1.4, maxZ - 0.05]);
    block(g, 'woodDark', [1.6, GROUND_Y + 1.76, maxZ - 0.45, 2.5, GROUND_Y + 2.1, maxZ - 0.05]);
    block(g, 'paper', [3.0, GROUND_Y + 2.56, maxZ - 0.45, 4.0, GROUND_Y + 2.86, maxZ - 0.05]);

    // Back wall, car end: a tool chest, a spare wheel and a petrol can.
    block(g, 'red', [-9.4, GROUND_Y, maxZ - 0.7, -7.6, GROUND_Y + 1.0, maxZ - 0.05]);
    block(g, 'redDark', [-9.4, GROUND_Y + 0.9, maxZ - 0.7, -7.6, GROUND_Y + 1.0, maxZ - 0.05]);
    for (const y of [0.25, 0.5, 0.75]) block(g, 'inkSoft', [-9.38, GROUND_Y + y, maxZ - 0.72, -7.62, GROUND_Y + y + 0.03, maxZ - 0.7]);
    const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 14), new THREE.MeshLambertMaterial({ color: inkColour('ink') }));
    spare.rotation.x = Math.PI / 2;
    spare.position.set(-6.6, GROUND_Y + 0.4, maxZ - 0.2);
    g.add(spare);
    block(g, 'mustard', [-5.9, GROUND_Y, maxZ - 0.55, -5.5, GROUND_Y + 0.5, maxZ - 0.2]);

    // Right wall: a workbench under a small window with daylight, a stool.
    block(g, 'wood', [maxX - 0.8, GROUND_Y + 0.88, -5.2, maxX, GROUND_Y + 0.96, -2.2]);
    block(g, 'woodDark', [maxX - 0.8, GROUND_Y, -5.2, maxX - 0.7, GROUND_Y + 0.88, -5.1]);
    block(g, 'woodDark', [maxX - 0.8, GROUND_Y, -2.3, maxX - 0.7, GROUND_Y + 0.88, -2.2]);
    block(g, 'woodDark', [maxX - 0.8, GROUND_Y + 0.3, -5.2, maxX, GROUND_Y + 0.36, -2.2]);
    block(g, 'red', [maxX - 0.6, GROUND_Y + 0.96, -4.8, maxX - 0.2, GROUND_Y + 1.16, -4.3]);
    block(g, 'tealLight', [maxX - 0.02, GROUND_Y + 1.6, -4.4, maxX, GROUND_Y + 2.5, -3.0]);
    block(g, 'white', [maxX - 0.04, GROUND_Y + 1.55, -3.73, maxX - 0.02, GROUND_Y + 2.55, -3.67]);
    block(g, 'white', [maxX - 0.04, GROUND_Y + 2.02, -4.4, maxX - 0.02, GROUND_Y + 2.08, -3.0]);

    // Front wall (behind the player): the side door and a calendar.
    block(g, 'wood', [-1.2, GROUND_Y, minZ, -0.2, GROUND_Y + 2.1, minZ + 0.05]);
    block(g, 'mustard', [-0.38, GROUND_Y + 1.0, minZ + 0.05, -0.3, GROUND_Y + 1.08, minZ + 0.1]);
    block(g, 'white', [1.2, GROUND_Y + 1.5, minZ, 1.8, GROUND_Y + 2.2, minZ + 0.03]);
    block(g, 'red', [1.2, GROUND_Y + 2.05, minZ, 1.8, GROUND_Y + 2.2, minZ + 0.04]);

    // Two hanging lamps with warm bulbs.
    for (const x of [-6.8, -2.4, 2.4]) {
      block(g, 'ink', [x - 0.01, top - 0.9, -2.6, x + 0.01, top, -2.58]);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.26, 12, 1, true), new THREE.MeshLambertMaterial({ color: inkColour('tealDark'), side: THREE.DoubleSide }));
      shade.position.set(x, top - 1.0, -2.59);
      g.add(shade);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff2c4 }));
      bulb.position.set(x, top - 1.1, -2.59);
      g.add(bulb);
      const light = new THREE.PointLight(0xffd9a0, 3.2, 8, 1.4);
      light.position.set(x, top - 1.2, -2.59);
      g.add(light);
    }
    // Stacked tyres and a crate in the corner by the door.
    for (const [x, z, y] of [[minX + 0.7, minZ + 0.8, 0], [minX + 0.7, minZ + 0.8, 0.24], [minX + 1.5, minZ + 0.7, 0]]) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.24, 12), new THREE.MeshLambertMaterial({ color: inkColour('ink') }));
      t.position.set(x, GROUND_Y + 0.12 + y, z);
      g.add(t);
    }
    block(g, 'wood', [minX + 0.3, GROUND_Y, maxZ - 1.2, minX + 1.1, GROUND_Y + 0.7, maxZ - 0.4]);
    this.scene.add(g);

    // The truck, as every new player's truck starts (9.7): old but whole.
    this.scene.add(buildTruck(), buildExterior());

    this.grandpa.position.set(GRANDPA_SPOT.x, GROUND_Y, GRANDPA_SPOT.z);
    this.manager.position.set(MANAGER_SPOT.x, GROUND_Y, MANAGER_SPOT.z);
    this.scene.add(this.grandpa, this.manager);
  }

  // ── Input: drag to look ─────────────────────────────────────────────────────────────

  private bind(): void {
    const canvas = this.renderer.domElement;
    const down = (e: PointerEvent) => {
      this.dragging = e.pointerId;
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (this.dragging !== e.pointerId) return;
      const k = DRAG_SENSITIVITY * getLook();
      this.yaw -= e.movementX * k;
      this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.pitch - e.movementY * k));
      this.target = { yaw: this.yaw, pitch: this.pitch };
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
    );
  }

  // ── Frame ───────────────────────────────────────────────────────────────────────────

  private resize(): void {
    const w = Math.max(1, this.parent.clientWidth);
    const h = Math.max(1, this.parent.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // A tall, narrow screen (a phone held upright) widens the view so both people still fit.
    this.camera.fov = w / h < 1 ? 80 : 62;
    // On a short screen (a phone on its side) the story card stands at the right: frame the garage in the free left part.
    if (h < 520) this.camera.setViewOffset(w, h, w * 0.22, 0, w, h);
    else this.camera.clearViewOffset();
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
    // Ease the view towards the speaker (along the short way round).
    const k = Math.min(1, seconds * 3.2);
    const dy = Math.atan2(Math.sin(this.target.yaw - this.yaw), Math.cos(this.target.yaw - this.yaw));
    this.yaw += dy * k;
    this.pitch += (this.target.pitch - this.pitch) * k;
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');

    // Both turn to the player and sway a little; whoever talks nods.
    for (const [figure, spot, who] of [[this.grandpa, GRANDPA_SPOT, 'grandpa'], [this.manager, MANAGER_SPOT, 'manager']] as const) {
      const faceTo = Math.PI + Math.atan2(GARAGE_CAMERA.x - spot.x, GARAGE_CAMERA.z - spot.z);
      const d = Math.atan2(Math.sin(faceTo - figure.rotation.y), Math.cos(faceTo - figure.rotation.y));
      figure.rotation.y += d * Math.min(1, seconds * 3);
      const talking = this.focus === who;
      figure.position.y = GROUND_Y + (talking ? Math.abs(Math.sin(this.time * 7)) * 0.012 : Math.sin(this.time * 2 + spot.x) * 0.004);
    }
  }
}
