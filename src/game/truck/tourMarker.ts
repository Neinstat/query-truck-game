import * as THREE from 'three';
import { TRUCK, type Box3 } from './world';

/**
 * The tour's pointer (owner, 2 Dec 2026: show which object is being explained, the way games do at the start of a
 * tutorial; tidied 3 Dec 2026: lines behind the object must not show through it, and nothing may be drawn over it):
 * a flat 2D arrow (the white outline round the object itself is drawn by outline.ts) that always faces the player
 * and sits wherever there is room (above the object, or beside or below it when the ceiling or a wall is in the way). They are
 * depth-tested like everything else, so the back brackets hide behind the object and a lamp or shelf in front hides them
 * too; the full edge frame is gone (its front edges ran across the object). Hidden outside the tour.
 */
export class TourMarker {
  readonly group = new THREE.Group();
  private readonly outline = new THREE.Group();
  private readonly arrow = new THREE.Group();
  private readonly arrowShape = new THREE.Group();
  private readonly arrowFill = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
  private readonly arrowRim = new THREE.MeshBasicMaterial({ color: 0x2b1d19, depthTest: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
  private box: { x1: number; y1: number; z1: number; x2: number; y2: number; z2: number } | null = null;

  constructor() {
    this.group.visible = false;
    this.group.renderOrder = 50;
    this.group.add(this.outline, this.arrow);
  }

  /** Point at an object (its box in the truck) or, with null, hide. */
  show(box: Box3 | null): void {
    this.outline.clear();
    this.arrow.clear();
    if (!box) {
      this.group.visible = false;
      return;
    }
    const [x1, y1, z1] = [box.min.x, box.min.y, box.min.z];
    const [x2, y2, z2] = [box.max.x, box.max.y, box.max.z];
    // A flat arrow (white with a dark rim), drawn as a billboard in update().
    const shape = new THREE.Shape();
    shape.moveTo(0.2, 0);
    shape.lineTo(0.02, 0.1);
    shape.lineTo(0.02, 0.04);
    shape.lineTo(-0.2, 0.04);
    shape.lineTo(-0.2, -0.04);
    shape.lineTo(0.02, -0.04);
    shape.lineTo(0.02, -0.1);
    shape.closePath();
    const rim = new THREE.Mesh(new THREE.ShapeGeometry(shape), this.arrowRim);
    rim.scale.setScalar(1.22);
    rim.position.z = -0.002;
    this.arrowShape.clear();
    this.arrowShape.add(new THREE.Mesh(new THREE.ShapeGeometry(shape), this.arrowFill), rim);
    this.arrow.add(this.arrowShape);
    this.box = { x1, y1, z1, x2, y2, z2 };
    this.group.visible = true;
  }

  /**
   * Pulse the corner brackets and place the arrow: a flat shape turned to face the camera, standing above the object when
   * there is room under the ceiling, otherwise to its right, left or below (inside the truck), pointing at it and
   * bobbing towards it.
   */
  update(time: number, on: boolean, camera: THREE.Camera): void {
    this.group.visible = on && !!this.box;
    if (!this.group.visible || !this.box) return;
    const b = this.box;
    const c = new THREE.Vector3((b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2, (b.z1 + b.z2) / 2);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    const toCam = camera.position.clone().sub(c);
    toCam.y = 0;
    toCam.normalize();
    const gap = 0.3;
    const halfW = (b.x2 - b.x1) / 2;
    const halfH = (b.y2 - b.y1) / 2;
    const halfD = (b.z2 - b.z1) / 2;
    const hx = TRUCK.length / 2 - 0.12;
    const hz = TRUCK.depth / 2 - 0.12;
    // Candidate spots, best first: above, right, left, below (as the player sees them), each a little towards the player.
    const dirs: THREE.Vector3[] = [up.clone(), right.clone(), right.clone().negate(), up.clone().negate()];
    const inside = (p: THREE.Vector3) => p.y > 0.2 && p.y < TRUCK.height - 0.2 && Math.abs(p.x) < hx && Math.abs(p.z) < hz;
    const at = (d: THREE.Vector3) => {
      const reach = Math.abs(d.x) * halfW + Math.abs(d.y) * halfH + Math.abs(d.z) * halfD;
      return c.clone().addScaledVector(d, Math.max(reach, 0.1) + gap).addScaledVector(toCam, 0.14);
    };
    let from = dirs.find((d) => inside(at(d)));
    // Nowhere free all round (a tall object in a corner): stay above it, held under the ceiling.
    if (!from) from = dirs[0];
    const spot = at(from);
    spot.set(Math.min(hx - 0.02, Math.max(-hx + 0.02, spot.x)), Math.min(TRUCK.height - 0.2, Math.max(0.2, spot.y)), Math.min(hz - 0.02, Math.max(-hz + 0.02, spot.z)));
    // Bob towards the object, along the way it points.
    spot.addScaledVector(from, -Math.abs(Math.sin(time * 3.5)) * 0.07);
    this.arrow.position.copy(spot);
    this.arrow.quaternion.copy(camera.quaternion);
    // The arrow lies along +x of the screen; turn it about the view axis to point from `spot` at the object.
    const dir = c.clone().sub(spot);
    this.arrowShape.rotation.z = Math.atan2(dir.dot(up), dir.dot(right));
  }
}
