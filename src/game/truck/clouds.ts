import * as THREE from 'three';

/**
 * Clouds (owner, 10 Dec 2026: the sky was empty; then: not in a ring, natural and random, drifting in one direction like wind).
 * Low-poly puffs, flat-shaded in the game's style, scattered over the sky above the camera. They all drift the same way, slowly;
 * a cloud that leaves the area on one side shrinks away and comes back on the other. They take the sky's own colour, a little lighter.
 */
const COUNT = 18;
const HALF = 88;
const FADE = 22;
const WIND = new THREE.Vector2(0.9, 0.35);

/** A tiny seeded generator, so the sky is the same every time. */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** `v` wrapped into −HALF…HALF. */
const wrap = (v: number): number => ((((v + HALF) % (2 * HALF)) + 2 * HALF) % (2 * HALF)) - HALF;

export class Clouds {
  readonly group = new THREE.Group();
  private readonly geometry = new THREE.IcosahedronGeometry(1, 1);
  private readonly clouds: { cloud: THREE.Group; x: number; z: number; material: THREE.MeshLambertMaterial }[] = [];
  private readonly mixed = new THREE.Color();
  private readonly white = new THREE.Color(0xffffff);
  private readonly tint = new THREE.Color();
  private readonly grey = new THREE.Color(0.5, 0.53, 0.58);
  private drift = 0;

  constructor() {
    const rand = seeded(2026);
    for (let i = 0; i < COUNT; i++) {
      const cloud = new THREE.Group();
      // Each cloud has its own material: near the edge of the area it takes the sky's colour, so it melts into the sky instead of popping.
      const material = new THREE.MeshLambertMaterial({ color: 0xffffff, fog: false, flatShading: true });
      const puffs = 3 + Math.floor(rand() * 4);
      const size = 5 + rand() * 4.5;
      for (let n = 0; n < puffs; n++) {
        const m = new THREE.Mesh(this.geometry, material);
        // A heap: a bigger puff in the middle, smaller ones along its sides, each a little off in size and height.
        const mid = 1 - Math.abs(n - (puffs - 1) / 2) / puffs;
        const r = size * (0.45 + mid * 0.45) * (0.85 + rand() * 0.3);
        m.scale.set(r * (1.1 + rand() * 0.25), r * (0.8 + rand() * 0.2), r * (0.9 + rand() * 0.2));
        m.position.set((n - (puffs - 1) / 2) * size * 0.6 + (rand() - 0.5) * size * 0.3, r * 0.35 + rand() * size * 0.12, (rand() - 0.5) * size * 0.5);
        m.rotation.y = rand() * Math.PI;
        cloud.add(m);
      }
      cloud.position.y = 30 + rand() * 18;
      cloud.rotation.y = (rand() - 0.5) * 0.5;
      this.group.add(cloud);
      this.clouds.push({ cloud, x: (rand() * 2 - 1) * HALF, z: (rand() * 2 - 1) * HALF, material });
    }
    this.group.name = 'clouds';
  }

  /** Drift with the wind; `camera` keeps the sky overhead; `sky` is the sky's colour; `wet` (0–1) greys them for rain. */
  update(seconds: number, camera: THREE.Vector3, sky: THREE.Color, daylight: number, wet: number): void {
    this.drift += seconds;
    this.group.position.set(camera.x, 0, camera.z);
    // The sky's colour lifted toward white: pale blue by day, pink-orange at sunset, dark blue at night.
    this.tint.copy(sky).lerp(this.white, 0.2 + daylight * 0.3);
    this.tint.lerp(this.grey, wet * 0.5);
    for (const c of this.clouds) {
      // Their place in the world: they stay put when the player walks, and wrap round the edge of the area.
      const x = wrap(c.x + WIND.x * this.drift - camera.x);
      const z = wrap(c.z + WIND.y * this.drift - camera.z);
      c.cloud.position.x = x;
      c.cloud.position.z = z;
      const edge = Math.max(Math.abs(x), Math.abs(z));
      const k = Math.min(1, Math.max(0, (HALF - edge) / FADE));
      c.cloud.visible = k > 0.02;
      this.mixed.copy(sky).lerp(this.tint, k * k * (3 - 2 * k));
      // Mostly self-lit, with a touch of the sun's light for the facets.
      c.material.color.copy(this.mixed).multiplyScalar(0.25);
      c.material.emissive.copy(this.mixed).multiplyScalar(0.82);
    }
  }

  dispose(): void {
    this.geometry.dispose();
    for (const c of this.clouds) c.material.dispose();
  }
}
