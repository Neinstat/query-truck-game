import * as THREE from 'three';

/**
 * Clouds (owner, 10 Dec 2026: the sky was empty). Low-poly puffs, flat-shaded in the game's style, in a ring around the camera so
 * they hang beyond the haze and are never passed. They drift slowly, take the sky's colour at dusk and night, and grey over in rain.
 */
const COUNT = 14;
const RING = [62, 98] as const;
const HEIGHT = [26, 46] as const;

/** A tiny seeded generator, so the sky is the same every time. */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class Clouds {
  readonly group = new THREE.Group();
  private readonly material = new THREE.MeshLambertMaterial({ color: 0xffffff, fog: false, flatShading: true });
  private readonly geometry = new THREE.IcosahedronGeometry(1, 1);
  private readonly puffs: { cloud: THREE.Group; angle: number; radius: number; speed: number }[] = [];
  private readonly white = new THREE.Color(0xffffff);
  private readonly tint = new THREE.Color();

  constructor() {
    const rand = seeded(610);
    for (let i = 0; i < COUNT; i++) {
      const cloud = new THREE.Group();
      const n = 4 + Math.floor(rand() * 3);
      const size = 4 + rand() * 4;
      for (let k = 0; k < n; k++) {
        const m = new THREE.Mesh(this.geometry, this.material);
        const r = size * (0.55 + rand() * 0.55) * (k === 0 || k === n - 1 ? 0.75 : 1);
        // A flat base and a rounded top: the puffs sit in a row, the middle ones bigger.
        const x = (k - (n - 1) / 2) * size * 0.95;
        m.scale.set(r * 1.25, r * 0.8, r * 0.9);
        m.position.set(x, r * 0.35 * (1 - Math.abs(k - (n - 1) / 2) / n), (rand() - 0.5) * size * 0.4);
        m.frustumCulled = true;
        cloud.add(m);
      }
      const angle = (i / COUNT) * Math.PI * 2 + rand() * 0.4;
      const radius = RING[0] + rand() * (RING[1] - RING[0]);
      cloud.position.y = HEIGHT[0] + rand() * (HEIGHT[1] - HEIGHT[0]);
      cloud.rotation.y = rand() * Math.PI;
      this.group.add(cloud);
      this.puffs.push({ cloud, angle, radius, speed: 0.0025 + rand() * 0.003 });
    }
    this.group.name = 'clouds';
    this.group.renderOrder = -1;
  }

  /** Drift, follow the camera, and take the sky's colour (`sky`) mixed with white by day; `wet` (0–1) greys them for rain. */
  update(seconds: number, camera: THREE.Vector3, sky: THREE.Color, daylight: number, wet: number): void {
    this.group.position.set(camera.x, 0, camera.z);
    for (const p of this.puffs) {
      p.angle += p.speed * seconds;
      p.cloud.position.x = Math.cos(p.angle) * p.radius;
      p.cloud.position.z = Math.sin(p.angle) * p.radius;
    }
    // White at noon; at dusk and night a darker version of the sky; rain greys and darkens them.
    this.tint.copy(this.white).lerp(sky, 0.15 + (1 - daylight) * 0.75);
    this.tint.multiplyScalar(0.7 + daylight * 0.3);
    this.tint.lerp(new THREE.Color(0.45, 0.48, 0.53), wet * 0.7);
    // Lit a little by the sun (flat facets) and self-lit enough that they stay pale and never go black.
    this.material.color.copy(this.tint).multiplyScalar(0.45);
    this.material.emissive.copy(this.tint).multiplyScalar(0.85);
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
