import * as THREE from 'three';

/**
 * Clouds (owner, 10 Dec 2026: the sky was empty). Low-poly puffs, flat-shaded in the game's style, in a ring around the camera so
 * they hang beyond the haze and are never passed. They drift slowly, take the sky's colour at dusk and night, and grey over in rain.
 */
const COUNT = 12;
const SIZE = 7;
/** Every cloud is the same shape (five puffs on a flat base, the middle one biggest), placed at even steps round the ring. */
const PUFFS = [0.7, 1, 1.25, 1, 0.7];

export class Clouds {
  readonly group = new THREE.Group();
  private readonly material = new THREE.MeshLambertMaterial({ color: 0xffffff, fog: false, flatShading: true });
  private readonly geometry = new THREE.IcosahedronGeometry(1, 1);
  private readonly puffs: { cloud: THREE.Group; angle: number; radius: number; speed: number }[] = [];
  private readonly white = new THREE.Color(0xffffff);
  private readonly tint = new THREE.Color();
  private readonly grey = new THREE.Color(0.5, 0.53, 0.58);

  constructor() {
    for (let i = 0; i < COUNT; i++) {
      const cloud = new THREE.Group();
      PUFFS.forEach((k, n) => {
        const m = new THREE.Mesh(this.geometry, this.material);
        const r = SIZE * k * 0.55;
        m.scale.set(r * 1.2, r * 0.95, r);
        m.position.set((n - 2) * SIZE * 0.62, r * 0.4, 0);
        cloud.add(m);
      });
      const angle = (i / COUNT) * Math.PI * 2;
      const radius = i % 2 === 0 ? 74 : 88;
      cloud.position.y = i % 2 === 0 ? 34 : 40;
      // Long side along the ring.
      cloud.rotation.y = -angle + Math.PI / 2;
      this.group.add(cloud);
      this.puffs.push({ cloud, angle, radius, speed: 0.004 });
    }
    this.group.name = 'clouds';
  }

  /** Drift, follow the camera, and take the sky's own colour, a little lighter (so they melt into it); `wet` (0–1) greys them for rain. */
  update(seconds: number, camera: THREE.Vector3, sky: THREE.Color, daylight: number, wet: number): void {
    this.group.position.set(camera.x, 0, camera.z);
    for (const p of this.puffs) {
      p.angle += p.speed * seconds;
      p.cloud.position.x = Math.cos(p.angle) * p.radius;
      p.cloud.position.z = Math.sin(p.angle) * p.radius;
      p.cloud.rotation.y = -p.angle + Math.PI / 2;
    }
    // The sky's colour lifted toward white: pale blue by day, pink-orange at sunset, dark blue at night.
    this.tint.copy(sky).lerp(this.white, 0.2 + daylight * 0.3);
    this.tint.lerp(this.grey, wet * 0.5);
    // Mostly self-lit, with a touch of the sun's light for the facets.
    this.material.color.copy(this.tint).multiplyScalar(0.25);
    this.material.emissive.copy(this.tint).multiplyScalar(0.82);
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
