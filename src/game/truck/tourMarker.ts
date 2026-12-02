import * as THREE from 'three';
import type { Box3 } from './world';

/**
 * The tour's pointer (owner, 2 Dec 2026: show which object is being explained, the way games do at the start of a
 * tutorial): a white outline round the object that pulses, four bright corner brackets, and a white arrow bobbing above
 * it. Drawn over everything (no depth test) so the object is findable even behind a lamp or a shelf; hidden outside the tour.
 */
export class TourMarker {
  readonly group = new THREE.Group();
  private readonly outline = new THREE.Group();
  private readonly arrow = new THREE.Group();
  private readonly materials: THREE.MeshBasicMaterial[] = [];
  private top = 0;

  constructor() {
    this.group.visible = false;
    this.group.renderOrder = 50;
    this.group.add(this.outline, this.arrow);
  }

  private material(opacity = 1): THREE.MeshBasicMaterial {
    const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity, depthTest: false, depthWrite: false, fog: false });
    this.materials.push(m);
    return m;
  }

  private bar(parent: THREE.Group, size: [number, number, number], at: [number, number, number], material: THREE.Material): void {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.position.set(...at);
    mesh.renderOrder = 50;
    parent.add(mesh);
  }

  /** Point at an object (its box in the truck) or, with null, hide. */
  show(box: Box3 | null): void {
    this.outline.clear();
    this.arrow.clear();
    this.materials.length = 0;
    if (!box) {
      this.group.visible = false;
      return;
    }
    const pad = 0.05;
    const [x1, y1, z1] = [box.min.x - pad, box.min.y - pad, box.min.z - pad];
    const [x2, y2, z2] = [box.max.x + pad, box.max.y + pad, box.max.z + pad];
    const [w, h, d] = [x2 - x1, y2 - y1, z2 - z1];
    const t = 0.01;
    const line = this.material(0.95);
    // The twelve edges of the box.
    for (const y of [y1, y2]) for (const z of [z1, z2]) this.bar(this.outline, [w, t, t], [(x1 + x2) / 2, y, z], line);
    for (const x of [x1, x2]) for (const z of [z1, z2]) this.bar(this.outline, [t, h, t], [x, (y1 + y2) / 2, z], line);
    for (const x of [x1, x2]) for (const y of [y1, y2]) this.bar(this.outline, [t, t, d], [x, y, (z1 + z2) / 2], line);
    // Thicker corner brackets.
    const bracket = this.material(1);
    const l = Math.min(0.16, w / 3 || 0.16, h / 3 || 0.16);
    for (const x of [x1, x2]) for (const y of [y1, y2]) for (const z of [z1, z2]) {
      const sx = x === x1 ? 1 : -1;
      const sy = y === y1 ? 1 : -1;
      const sz = z === z1 ? 1 : -1;
      this.bar(this.outline, [l, t * 2.4, t * 2.4], [x + (sx * l) / 2, y, z], bracket);
      this.bar(this.outline, [t * 2.4, l, t * 2.4], [x, y + (sy * l) / 2, z], bracket);
      this.bar(this.outline, [t * 2.4, t * 2.4, l], [x, y, z + (sz * l) / 2], bracket);
    }
    // An arrow above the object, pointing down at it.
    const arrowMaterial = this.material(1);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 4), arrowMaterial);
    cone.rotation.x = Math.PI;
    cone.position.y = 0.1;
    cone.renderOrder = 51;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.05), arrowMaterial);
    shaft.position.y = 0.28;
    shaft.renderOrder = 51;
    this.arrow.add(cone, shaft);
    this.top = Math.min(y2 + 0.12, 2.2);
    this.arrow.position.set((x1 + x2) / 2, this.top, (z1 + z2) / 2);
    this.group.visible = true;
  }

  /** Pulse the outline and bob the arrow. */
  update(time: number, on: boolean): void {
    this.group.visible = on && this.materials.length > 0;
    if (!this.group.visible) return;
    const pulse = 0.55 + 0.45 * Math.sin(time * 5);
    for (const m of this.materials) m.opacity = m === this.materials[0] ? 0.22 + 0.4 * pulse : 1;
    this.arrow.position.y = this.top + Math.abs(Math.sin(time * 3.5)) * 0.1;
  }
}
