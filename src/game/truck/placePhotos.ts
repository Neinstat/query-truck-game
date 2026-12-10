import * as THREE from 'three';
import { PLACES, type PlaceId } from '../../sql-core/truck/places';
import { skyAt, type Sky } from './sky';
import { buildPlace } from './scenery';
import { buildExterior } from './exterior';
import { buildCustomer } from './build';
import { LookPass } from './lookPass';
import { GROUND_Y } from './world';
import { groundHeight } from './terrain';
import { CLOSING, OPENING } from '../../sql-core/truck/day';

/**
 * A photo of each place (owner, 10 Dec 2026: the map's side picture shows the real place, lit and shaded like the game, taken at
 * the best light of the day from a chosen angle). The place as the game builds it, the truck parked at its window and a few
 * customers in the line, drawn through the game's own look pass (outlines, grading, sun glare), with the game's own sun, sky light
 * and shadows at a warm late-afternoon hour. Taken once each and kept; `preparePlacePhotos` takes all of them ahead of time, one
 * a moment apart, so the map never waits when a place is chosen. Needs WebGL; null without it (the map keeps its emoji).
 */
const cache = new Map<PlaceId, string>();
let failed = false;
let renderer: THREE.WebGLRenderer | null = null;
let look: LookPass | null = null;

// The same shares the game uses (TruckGame.ts), so a photo is lit like the game.
const AMBIENT_SHARE = 0.22;
const HEMI_SHARE = 0.45;
const GROUND_BOUNCE = 0x4a3a2a;

const QUEUE_SPOTS = [
  { x: 0.3, z: -1.8 },
  { x: 0.5, z: -2.85 },
  { x: 0.7, z: -3.9 },
];

/** The shot of each place: where the camera stands (m), what it looks at, and its lens. Low and close, with something in front. */
export type Shot = { at: [number, number, number]; look: [number, number, number]; fov: number };
export const PHOTO_CAMERA: Record<PlaceId, Shot> = {
  park: { at: [-4, 1.7, -9.5], look: [0.8, 1.5, 0], fov: 44 }, // (a tree trunk stands further left: keep clear of it)
  school: { at: [-7, 1.7, -9], look: [0.5, 1.4, 0], fov: 44 },
  skatepark: { at: [-7, 1.7, -9], look: [0.5, 1.4, 0], fov: 44 },
  harbour: { at: [-7, 1.7, -9], look: [0.5, 1.4, 0], fov: 44 },
  square: { at: [-4.5, 1.6, -9.5], look: [1, 1.4, 0], fov: 46 },
};

/** The hour of the photos: late morning: a clear blue sky, a high bright sun and soft shadows. */
export const PHOTO_MINUTES = OPENING + 0.27 * (CLOSING - OPENING);

function setup(width: number, height: number): boolean {
  if (failed) return false;
  if (!renderer) {
    try {
      renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
    } catch {
      failed = true;
      return false;
    }
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // colours as written, like the game
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    look = new LookPass();
  }
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  look!.setSize(width, height, 1.4);
  return true;
}

export function placePhoto(id: PlaceId, width = 960, height = 600, minutes = PHOTO_MINUTES): string | null {
  const hit = cache.get(id);
  if (hit) return hit;
  if (!setup(width, height) || !renderer || !look) return null;
  const sky: Sky = skyAt(minutes);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(sky.sky);
  scene.fog = new THREE.Fog(new THREE.Color(sky.sky), 18, 80);
  const place = buildPlace(id);
  (place.userData.setSky as ((s: Sky) => void) | undefined)?.(sky);
  scene.add(place, buildExterior());
  QUEUE_SPOTS.forEach((spot, i) => {
    const model = buildCustomer((['student', 'runner', 'office'] as const)[i], 11 + i * 7);
    model.root.position.set(spot.x, GROUND_Y + groundHeight(id, spot.x, spot.z), spot.z);
    model.root.rotation.y = Math.PI;
    scene.add(model.root);
  });
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && !mesh.userData.noShadow) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });
  // The sky's own light, exactly as the game works it out.
  const ambient = new THREE.AmbientLight(0xffffff, sky.ambient * AMBIENT_SHARE * Math.PI);
  const hemi = new THREE.HemisphereLight(new THREE.Color(sky.sky), GROUND_BOUNCE, sky.ambient * HEMI_SHARE * Math.PI);
  const sun = new THREE.DirectionalLight(new THREE.Color(sky.sunColour), sky.sunLight * 2.5 * Math.PI);
  const up = (Math.max(sky.elevation, 5) * Math.PI) / 180;
  sun.position.set(sky.across * 45, Math.sin(up) * 45, -Math.cos(up) * 45);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 44, bottom: -44, near: 1, far: 120 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 3;
  scene.add(ambient, hemi, sun);
  const c = PHOTO_CAMERA[id];
  const camera = new THREE.PerspectiveCamera(c.fov, width / height, 0.05, 100);
  camera.position.set(...c.at);
  camera.lookAt(...c.look);
  camera.updateMatrixWorld(true);
  // The sun's glare sits where the sun is on the picture.
  const p = camera.position.clone().addScaledVector(sun.position.clone().normalize(), 300).project(camera);
  const edge = Math.max(Math.abs(p.x), Math.abs(p.y));
  const glare = p.z < 1 ? Math.min(1, sky.sunLight) * (1 - Math.max(0, edge - 0.9) * 5) : 0;
  look.setSun(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5, Math.max(0, glare), new THREE.Color(sky.sunColour));
  look.render(renderer, scene, camera);
  const url = renderer.domElement.toDataURL('image/jpeg', 0.88);
  scene.traverse((o) => ((o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined)?.dispose());
  cache.set(id, url);
  return url;
}

/** Take every photo ahead of time, one per tick so the page stays alive; `done` once they are all there (or WebGL is missing). */
export function preparePlacePhotos(onEach?: (id: PlaceId, url: string | null) => void): Promise<void> {
  return new Promise((resolve) => {
    const queue = PLACES.map((p) => p.id);
    const next = () => {
      const id = queue.shift();
      if (!id) return resolve();
      const url = placePhoto(id);
      onEach?.(id, url);
      if (!url) return resolve();
      window.setTimeout(next, 30);
    };
    window.setTimeout(next, 30);
  });
}

export const placePhotosReady = (): boolean => failed || PLACES.every((p) => cache.has(p.id));
