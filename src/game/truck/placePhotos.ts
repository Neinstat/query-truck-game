import * as THREE from 'three';
import type { PlaceId } from '../../sql-core/truck/places';
import { skyAt } from './sky';
import { buildPlace } from './scenery';
import { buildExterior } from './exterior';
import { buildCustomer } from './build';
import { GROUND_Y } from './world';
import { groundHeight } from './terrain';

/**
 * A photo of each place (owner, 10 Dec 2026: the map's side picture should show the real place, not an emoji): the place as the
 * game builds it, with the truck parked at its window and a few customers in the line, lit by a bright afternoon, taken once
 * from a three-quarter view and kept. Needs WebGL; returns null where it is missing so the map falls back to its emoji.
 */
const cache = new Map<PlaceId, string>();
let failed = false;
let renderer: THREE.WebGLRenderer | null = null;

const QUEUE_SPOTS = [
  { x: 0.3, z: -1.8 },
  { x: 0.5, z: -2.85 },
  { x: 0.7, z: -3.9 },
];

/** The camera for a place's photo: from the customers' side, a little above, looking at the truck and what is round it. */
export const PHOTO_CAMERA: Record<PlaceId, { at: [number, number, number]; look: [number, number, number] }> = {
  park: { at: [-4, 2.4, -12], look: [0.5, 1.4, 0] },
  school: { at: [-8.5, 3.2, -11], look: [0, 1.3, -1] },
  skatepark: { at: [-8.5, 3.2, -11], look: [0, 1.3, -1] },
  harbour: { at: [-8.5, 3.2, -11], look: [0, 1.3, -1] },
  square: { at: [-8.5, 3.2, -11], look: [0, 1.3, -1] },
};

export function placePhoto(id: PlaceId, width = 640, height = 400): string | null {
  const hit = cache.get(id);
  if (hit) return hit;
  if (failed) return null;
  try {
    renderer ??= new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  } catch {
    failed = true;
    return null;
  }
  const sky = skyAt(12 * 60 + 30);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(sky.sky);
  scene.fog = new THREE.Fog(new THREE.Color(sky.sky), 30, 110);
  const place = buildPlace(id);
  (place.userData.setSky as ((s: typeof sky) => void) | undefined)?.(sky);
  scene.add(place, buildExterior());
  QUEUE_SPOTS.slice(0, 3).forEach((spot, i) => {
    const model = buildCustomer((['student', 'runner', 'office'] as const)[i], 11 + i * 7);
    model.root.position.set(spot.x, GROUND_Y + groundHeight(id, spot.x, spot.z), spot.z);
    model.root.rotation.y = Math.PI;
    scene.add(model.root);
  });
  scene.add(new THREE.HemisphereLight(0xeaf4ff, 0x8a7a5a, 1.5), new THREE.AmbientLight(0xffffff, 0.5));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
  sun.position.set(-18, 28, -16);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 120 });
  sun.shadow.bias = -0.0006;
  scene.add(sun);
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const c = PHOTO_CAMERA[id];
  const camera = new THREE.PerspectiveCamera(46, width / height, 0.3, 300);
  camera.position.set(...c.at);
  camera.lookAt(...c.look);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/jpeg', 0.85);
  scene.traverse((o) => ((o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined)?.dispose());
  cache.set(id, url);
  return url;
}
