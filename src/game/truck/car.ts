/**
 * The tow car (owner's request, 30 Nov 2026): a dark-blue Kia Carnival minivan from about 2010 that pulls the
 * food trailer. Our own low-poly model, made from boxes: a long cabin with a sloped windscreen, a short bonnet,
 * sliding-door lines, roof rails, a tow bar at the back, four wheels with silver hubs. It faces −x (towards the
 * garage door and the road), with its rear bumper at x = 0 and its tow ball at x = +0.5; `buildCar` returns it
 * in its own coordinates, and exterior.ts puts it in front of the trailer. ⚠ Placeholder model (docs/ASSETS.md).
 */
import * as THREE from 'three';
import { block, mat } from './build';
import { GROUND_Y } from './world';

/** The car's length (rear bumper to front bumper), width and height in metres. */
export const CAR = { length: 5.0, width: 1.96, height: 1.75, towBall: 0.5 } as const;

const L = CAR.length;
const W = CAR.width / 2;
const g = GROUND_Y;

function wheel(parent: THREE.Group, x: number, z: number): void {
  const r = 0.34;
  const side = Math.sign(z);
  const spin = (geometry: THREE.BufferGeometry, ink: Parameters<typeof mat>[0], dz: number) => {
    const m = new THREE.Mesh(geometry, mat(ink));
    m.rotation.x = Math.PI / 2;
    m.position.set(x, g + r, z + side * dz);
    parent.add(m);
  };
  spin(new THREE.CylinderGeometry(r, r, 0.24, 16), 'ink', 0);
  spin(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 14), 'concrete', 0.125);
  spin(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 8), 'white', 0.14);
  // Five spokes, as a small cross of thin boxes (low-poly).
  for (let i = 0; i < 3; i++) {
    const spoke = block(parent, 'white', [-0.2, -0.018, -0.004, 0.2, 0.018, 0.004]);
    spoke.position.set(x, g + r, z + side * 0.138);
    spoke.rotation.z = (i * Math.PI) / 3;
  }
}

export function buildCar(): THREE.Group {
  const car = new THREE.Group();
  const sill = g + 0.28;
  const belt = g + 1.0;
  const roof = g + CAR.height;

  // The lower body: sills to the beltline, rear to nose, with a lower bonnet at the front.
  block(car, 'ink', [-L + 1.15, sill, -W, 0, belt, W]);
  block(car, 'ink', [-L, sill + 0.08, -W + 0.02, -L + 1.15, g + 0.9, W - 0.02]);
  // The bonnet, sloping up to the windscreen, with a crease down the middle.
  const bonnet = block(car, 'inkSoft', [-0.62, -0.02, -W + 0.08, 0.62, 0.02, W - 0.08]);
  bonnet.position.set(-L + 1.0, g + 0.94, 0);
  bonnet.rotation.z = -0.1;
  block(car, 'ink', [-L + 0.4, g + 0.935, -0.03, -L + 1.55, g + 0.975, 0.03]);
  // Side skirts and the dark lower trim.
  for (const s of [-1, 1]) {
    const [z1, z2] = s < 0 ? [-W - 0.015, -W + 0.01] : [W - 0.01, W + 0.015];
    block(car, 'inkSoft', [-L + 0.5, sill - 0.03, z1, -0.3, sill + 0.12, z2]);
    // Door lines: front door, the sliding door and the rear quarter.
    for (const x of [-L + 1.95, -L + 3.3, -0.55]) block(car, 'inkSoft', [x - 0.008, sill + 0.12, s < 0 ? -W - 0.012 : W, x + 0.008, belt, s < 0 ? -W : W + 0.012]);
    // Door handles and a character line along the side.
    for (const x of [-L + 2.2, -L + 3.0]) block(car, 'concrete', [x, belt - 0.2, s < 0 ? -W - 0.02 : W, x + 0.16, belt - 0.17, s < 0 ? -W : W + 0.02]);
    block(car, 'inkSoft', [-L + 0.9, belt - 0.32, s < 0 ? -W - 0.008 : W, -0.2, belt - 0.3, s < 0 ? -W : W + 0.008]);
  }

  // The cabin: one long glasshouse with pillars, from the windscreen to the tailgate.
  const cabinFront = -L + 1.95;
  const cabinBack = -0.12;
  for (const s of [-1, 1]) {
    const z = s * (W - 0.05);
    const z1 = s < 0 ? z - 0.012 : z;
    const z2 = s < 0 ? z : z + 0.012;
    block(car, 'ink', [cabinFront, belt, z1, cabinBack, roof - 0.12, z2]);
    // Four side windows between the A, B, C and D pillars.
    const panes: [number, number][] = [[cabinFront + 0.12, -L + 2.9], [-L + 3.0, -L + 3.9], [-L + 4.0, -L + 4.55], [-L + 4.6, cabinBack - 0.05]];
    for (const [a, b] of panes) block(car, 'tealLight', [a, belt + 0.06, s < 0 ? z1 - 0.012 : z2, b, roof - 0.2, s < 0 ? z1 : z2 + 0.012]);
  }
  // The roof, a touch narrower than the body, with two rails and cross bars.
  block(car, 'ink', [cabinFront, roof - 0.14, -W + 0.06, cabinBack, roof, W - 0.06]);
  for (const s of [-1, 1]) block(car, 'inkSoft', [cabinFront + 0.2, roof, s * (W - 0.2) - 0.02, cabinBack - 0.15, roof + 0.05, s * (W - 0.2) + 0.02]);
  for (const x of [cabinFront + 0.9, -L + 3.1, -L + 4.2]) block(car, 'inkSoft', [x - 0.03, roof + 0.02, -W + 0.2, x + 0.03, roof + 0.06, W - 0.2]);
  // The windscreen, leaning back from the bonnet to the roof; the tailgate window leans the other way.
  const screen = block(car, 'tealLight', [-0.02, -0.5, -W + 0.12, 0.02, 0.5, W - 0.12]);
  screen.position.set(cabinFront - 0.02, g + 1.27, 0);
  screen.rotation.z = 0.78;
  screen.scale.set(1, 0.94, 1);
  const tail = block(car, 'tealLight', [-0.02, -0.4, -W + 0.2, 0.02, 0.4, W - 0.2]);
  tail.position.set(cabinBack + 0.02, g + 1.28, 0);
  tail.rotation.z = -0.25;
  // A-pillars frame the windscreen.
  for (const s of [-1, 1]) {
    const pillar = block(car, 'ink', [-0.03, -0.46, -0.03, 0.03, 0.46, 0.03]);
    pillar.position.set(cabinFront - 0.02, g + 1.27, s * (W - 0.1));
    pillar.rotation.z = 0.78;
  }

  // The front: a short nose with the grille, bumper, headlights and fog lights.
  block(car, 'inkSoft', [-L - 0.03, g + 0.42, -W + 0.18, -L + 0.02, g + 0.86, W - 0.18]);
  block(car, 'concrete', [-L - 0.045, g + 0.6, -0.55, -L - 0.03, g + 0.64, 0.55]);
  for (const y of [0.5, 0.56, 0.7, 0.76]) block(car, 'ink', [-L - 0.04, g + y, -0.5, -L - 0.03, g + y + 0.025, 0.5]);
  block(car, 'ink', [-L - 0.06, g + 0.28, -W + 0.04, -L + 0.18, g + 0.46, W - 0.04]);
  block(car, 'inkSoft', [-L - 0.075, g + 0.3, -0.55, -L - 0.05, g + 0.4, 0.55]);
  for (const s of [-1, 1]) {
    const lamp = s * (W - 0.3);
    block(car, 'white', [-L - 0.052, g + 0.7, lamp - 0.22, -L + 0.01, g + 0.88, lamp + 0.22]);
    block(car, 'mustard', [-L - 0.035, g + 0.46, s * 0.66 - 0.08, -L - 0.06, g + 0.54, s * 0.66 + 0.08]);
  }
  // The Kia-style badge on the grille.
  block(car, 'white', [-L - 0.05, g + 0.64, -0.1, -L - 0.04, g + 0.7, 0.1]);

  // The rear: a bumper, tail lights up the corners, and a plate.
  block(car, 'ink', [0.0, g + 0.28, -W + 0.04, 0.1, g + 0.5, W - 0.04]);
  for (const s of [-1, 1]) {
    block(car, 'red', [0.0, g + 0.78, s < 0 ? -W + 0.02 : W - 0.2, 0.025, g + 1.2, s < 0 ? -W + 0.2 : W - 0.02]);
    block(car, 'white', [0.0, g + 0.5, s * 0.6 - 0.07, 0.03, g + 0.56, s * 0.6 + 0.07]);
  }
  block(car, 'mustard', [0.025, g + 0.58, -0.25, 0.04, g + 0.7, 0.25]);
  block(car, 'ink', [0.03, g + 0.62, -0.2, 0.045, g + 0.66, 0.2]);
  // Wing mirrors on short arms, at the A pillars.
  for (const s of [-1, 1]) {
    block(car, 'ink', [cabinFront + 0.04, belt + 0.1, s * (W + 0.14) - 0.04, cabinFront + 0.2, belt + 0.28, s * (W + 0.14) + 0.04]);
    block(car, 'inkSoft', [cabinFront + 0.08, belt + 0.12, s * W - 0.02, cabinFront + 0.14, belt + 0.16, s * (W + 0.14) + 0.02]);
  }

  // The wheels, with dark arches over them.
  for (const x of [-0.85, -L + 1.1]) {
    for (const s of [-1, 1]) {
      block(car, 'inkSoft', [x - 0.42, g + 0.55, s < 0 ? -W - 0.012 : W - 0.1, x + 0.42, g + 0.78, s < 0 ? -W + 0.1 : W + 0.012]);
      wheel(car, x, s * (W - 0.1));
    }
  }
  // Under the body: a dark floor so nothing shows through, and the tow bar with its ball.
  block(car, 'inkSoft', [-L + 0.2, g + 0.2, -W + 0.1, -0.1, sill, W - 0.1]);
  block(car, 'inkSoft', [0.1, g + 0.38, -0.05, CAR.towBall - 0.08, g + 0.46, 0.05]);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mat('concrete'));
  ball.position.set(CAR.towBall, g + 0.52, 0);
  car.add(ball);
  block(car, 'ink', [CAR.towBall - 0.025, g + 0.43, -0.025, CAR.towBall + 0.025, g + 0.5, 0.025]);

  return car;
}
