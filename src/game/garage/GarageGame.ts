import * as THREE from 'three';
import { inkColour } from '../truck/colour';
import { buildTruck } from '../truck/build';
import { buildGrandpa, buildManager } from '../truck/character';
import { buildExterior } from '../truck/exterior';
import { getLook } from '../truck/lookSettings';
import { GROUND_Y } from '../truck/world';
import { anglesTo, GARAGE_CAMERA, DOOR, GRANDPA_START, MANAGER_START, lookAngles, standAt, type Focus, type Stage } from './garageRules';
import { buildGarageRoom, type GarageRoom } from './garageRoom';

const DRAG_SENSITIVITY = 0.0035;
const MAX_PITCH = 0.9;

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
  private stage: Stage = 'start';
  private room!: GarageRoom;
  private doorOpen = 0;
  private since = 0; // seconds in the current stage
  private readonly actors: Record<'grandpa' | 'manager', Actor>;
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
    this.scene.add(new THREE.AmbientLight(0xeadcc6, 1.35));
    const fill = new THREE.DirectionalLight(0xffe6c4, 1.1);
    fill.position.set(2, 6, -9);
    this.scene.add(fill);
    this.scene.add(this.camera);
    this.actors = { grandpa: new Actor(this.grandpa, GRANDPA_START, 1.05), manager: new Actor(this.manager, MANAGER_START, 1.5) };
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

  /** Turn to whoever is talking now (`free`: stay wherever the player has looked). */
  setFocus(focus: Focus): void {
    this.focus = focus;
    if (focus === 'free') this.target = { yaw: this.yaw, pitch: this.pitch };
  }

  /** Move the meeting on: Grandpa walks up, shows the truck, the door opens, The Manager comes in. */
  setStage(stage: Stage): void {
    if (stage === this.stage) return;
    this.stage = stage;
    this.since = 0;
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
    this.room = buildGarageRoom();
    this.scene.add(this.room.group);
    // The truck, as every new player's truck starts (9.7): old but whole.
    // In the garage the truck is shut up: the window shutter is down, so nothing inside shows.
    const truck = buildTruck();
    (truck.userData.setShutter as ((closed: number) => void) | undefined)?.(1);
    this.scene.add(truck, buildExterior());
    this.grandpa.position.set(GRANDPA_START.x, GROUND_Y, GRANDPA_START.z);
    this.manager.position.set(MANAGER_START.x, GROUND_Y, MANAGER_START.z);
    this.manager.visible = false;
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

  /** The point on a person's head the camera looks at (they move, so it is read every frame). */
  private headOf(who: 'grandpa' | 'manager') {
    const a = this.actors[who];
    return { x: a.x, y: GROUND_Y + 1.5, z: a.z };
  }

  private step(seconds: number): void {
    this.since += seconds;
    // Ease the view towards the speaker (along the short way round), following them while they walk.
    if (this.focus !== 'free' && this.dragging === null) {
      // Whoever is walking is followed at once, whatever the story card points at (owner, 9 Dec 2026: the camera must not wait for Next).
      // Once The Manager is through the door the camera stays on him (it used to swing back to the door when he stopped, 11 Dec 2026).
      const managerIn = this.manager.visible && this.actors.manager.x < DOOR.x + 0.3;
      const walker = this.manager.visible && (this.actors.manager.moving || managerIn) && (this.focus === 'door' || this.focus === 'manager' || this.actors.manager.moving) ? 'manager' : this.actors.grandpa.moving ? 'grandpa' : null;
      if (walker) this.target = anglesTo(GARAGE_CAMERA, this.headOf(walker));
      else this.target = this.focus === 'grandpa' || this.focus === 'manager' ? anglesTo(GARAGE_CAMERA, this.headOf(this.focus)) : lookAngles(GARAGE_CAMERA, this.focus);
    }
    const k = Math.min(1, seconds * 3.2);
    const dy = Math.atan2(Math.sin(this.target.yaw - this.yaw), Math.cos(this.target.yaw - this.yaw));
    this.yaw += dy * k;
    this.pitch += (this.target.pitch - this.pitch) * k;
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');

    // The people: where they walk to, which way they face and what their arms do, by stage.
    const g = this.actors.grandpa;
    const m = this.actors.manager;
    const st = this.stage;
    const cam = GARAGE_CAMERA;
    g.goTo(standAt('grandpa', st));
    m.goTo(standAt('manager', st));
    this.manager.visible = st === 'door' || st === 'meet';
    const toward = (a: Actor, x: number, z: number) => Math.atan2(-(x - a.x), -(z - a.z));
    const talkingG = this.focus === 'grandpa';
    const talkingM = this.focus === 'manager';
    if (!g.moving) {
      if (st === 'present') g.face(toward(g, -1.5, 0) + 0.7);
      else if (st === 'door') g.face(toward(g, DOOR.x, DOOR.z));
      else if (st === 'meet') g.face(toward(g, (cam.x + m.x) / 2, (cam.z + m.z) / 2));
      else g.face(toward(g, cam.x, cam.z));
    }
    if (!m.moving) m.face(toward(m, cam.x, cam.z));
    // Arms. Rotation about x swings an arm forward (people face −z), about z out to the side (arm 0 is on the left, −x).
    const open = 1.15 + Math.sin(this.time * 2.4) * 0.08;
    const pose = {
      grandpa: ((): [[number, number], [number, number]] => {
        if (g.moving) return [[Math.sin(g.walk) * 0.5, -0.05], [-Math.sin(g.walk) * 0.5, 0.05]];
        if (st === 'greet') return [[0.55, -open], [0.55, open]]; // arms wide open, a welcome
        if (st === 'present') return [[0.1, -0.1], [1.45 + Math.sin(this.time * 1.6) * 0.1, 0.35]]; // an arm out towards the truck
        if (st === 'door') return [[0.1, -0.1], [0.1, 0.1]];
        if (st === 'meet') return [[0.1, -0.1], [talkingG ? 0.9 + Math.sin(this.time * 4) * 0.12 : 0.15, 0.5]]; // a hand towards The Manager
        return [[0.1 + (talkingG ? Math.sin(this.time * 3) * 0.12 : 0), -0.12], [0.1, 0.12]];
      })(),
      manager: ((): [[number, number], [number, number]] => {
        if (m.moving) return [[Math.sin(m.walk) * 0.55, -0.05], [-Math.sin(m.walk) * 0.55, 0.05]];
        // At first a handshake (right arm out, shaking), then hands at his sides, a finger raised when he gets down to business.
        if (st === 'meet' && this.since - m.arrivedAt < 4) return [[0.12, -0.05], [1.35 + Math.sin(this.time * 9) * 0.07, 0.1]];
        return [[0.12, -0.05], [talkingM ? 0.5 + Math.sin(this.time * 3.4) * 0.15 : 0.12, 0.05]];
      })(),
    };
    for (const [who, a] of [['grandpa', g], ['manager', m]] as const) {
      const rig = this.rigOf(who);
      a.update(seconds, this.time);
      if (rig) {
        const swing = a.moving ? Math.sin(a.walk) * 0.6 : 0;
        rig.legs[0].rotation.x += (swing - rig.legs[0].rotation.x) * Math.min(1, seconds * 12);
        rig.legs[1].rotation.x += (-swing - rig.legs[1].rotation.x) * Math.min(1, seconds * 12);
        for (const i of [0, 1] as const) {
          const [ax, az] = pose[who][i];
          rig.arms[i].rotation.x += (ax - rig.arms[i].rotation.x) * Math.min(1, seconds * 6);
          rig.arms[i].rotation.z += (az - rig.arms[i].rotation.z) * Math.min(1, seconds * 6);
        }
      }
      const talking = (who === 'grandpa' ? talkingG : talkingM) && !a.moving;
      a.root.position.set(a.x, GROUND_Y + (a.moving ? Math.abs(Math.sin(a.walk)) * 0.03 : talking ? Math.abs(Math.sin(this.time * 7)) * 0.012 : Math.sin(this.time * 2 + a.x) * 0.004), a.z);
      a.root.rotation.y = a.heading;
    }
    m.arrive(this.since);
    // The side door swings open while The Manager is on his way in, and shuts behind him.
    const comingIn = st === 'door' && m.x > this.room.door.position.x - 1.6;
    this.doorOpen = Math.min(1, Math.max(0, this.doorOpen + (comingIn ? 1 : -1) * seconds * 1.2));
    this.room.door.rotation.y = -this.doorOpen * 1.65;
    this.room.update(this.time, this.doorOpen);
  }

  private rigOf(who: 'grandpa' | 'manager'): { legs: [THREE.Object3D, THREE.Object3D]; arms: [THREE.Object3D, THREE.Object3D] } | undefined {
    return (who === 'grandpa' ? this.grandpa : this.manager).userData.rig;
  }
}

/** A person who walks to a spot, turns to face a direction and keeps count of their steps. */
class Actor {
  x: number;
  z: number;
  heading = 0;
  walk = 0;
  moving = false;
  /** When (seconds into the stage) they last stopped walking. */
  arrivedAt = 0;
  private goal: { x: number; z: number };
  private wasMoving = false;
  private faceTo: number | null = null;

  constructor(
    readonly root: THREE.Group,
    start: { x: number; z: number },
    private readonly speed: number,
  ) {
    this.x = start.x;
    this.z = start.z;
    this.goal = { ...start };
  }

  goTo(spot: { x: number; z: number }): void {
    this.goal = spot;
  }

  /** Face a direction (yaw) once they have stopped. */
  face(yaw: number): void {
    this.faceTo = yaw;
  }

  update(seconds: number, _time: number): void {
    const dx = this.goal.x - this.x;
    const dz = this.goal.z - this.z;
    const d = Math.hypot(dx, dz);
    this.moving = d > 0.06;
    let want = this.heading;
    if (this.moving) {
      const step = Math.min(d, this.speed * seconds);
      this.x += (dx / d) * step;
      this.z += (dz / d) * step;
      this.walk += seconds * 7.5;
      want = Math.atan2(-dx, -dz);
    } else if (this.faceTo !== null) want = this.faceTo;
    const turn = Math.atan2(Math.sin(want - this.heading), Math.cos(want - this.heading));
    this.heading += turn * Math.min(1, seconds * (this.moving ? 7 : 3.5));
  }

  /** Remember the moment they stopped (to time a handshake). */
  arrive(sinceStage: number): void {
    if (this.wasMoving && !this.moving) this.arrivedAt = sinceStage;
    this.wasMoving = this.moving;
  }
}
