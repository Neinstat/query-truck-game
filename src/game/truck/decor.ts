/**
 * The things on the truck's walls and counters that a player looks at first (owner, 10 Dec 2026: nothing may be a flat
 * plate stuck on a wall; every object is a real one with thickness, a frame, hooks or rings, and text drawn into a lit
 * texture so it never glows in the dark). Each builder adds to the truck group and keeps every layer on its own plane,
 * so nothing flickers (overlaps.test.ts).
 */
import * as THREE from 'three';
import type { Ink } from '../art/riso';
import { block, mat } from './build';
import { LAYOUT, TRUCK } from './world';

const HZ = TRUCK.depth / 2;

type Ctx = CanvasRenderingContext2D;

/** A lit plane with something drawn on it. Faces +z (rotate the group for the other walls). */
function plate(w: number, h: number, px: number, draw: (ctx: Ctx, cw: number, ch: number) => void, glow = 0): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * px);
  canvas.height = Math.round(h * px);
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  // `glow`: how much of the picture shows by itself, so a board's writing stays readable in a dim corner of the truck.
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial(glow > 0 ? { map: texture, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: glow } : { map: texture }));
}

const cyl = (parent: THREE.Object3D, ink: Ink, r: number, h: number, x: number, y: number, z: number, axis: 'x' | 'y' | 'z' = 'y', seg = 12): THREE.Mesh => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat(ink));
  if (axis === 'x') m.rotation.z = Math.PI / 2;
  if (axis === 'z') m.rotation.x = Math.PI / 2;
  m.position.set(x, y, z);
  parent.add(m);
  return m;
};

const ball = (parent: THREE.Object3D, ink: Ink, r: number, x: number, y: number, z: number): THREE.Mesh => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), mat(ink));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
};

/**
 * The how-to-play book on a wooden reading stand (replaces the little "GUIDE ?" sign): two side panels hold a sloping
 * plank, a lip at its foot keeps the open book from sliding, and a red ribbon hangs from its spine.
 */
export function guideStand(g: THREE.Group): void {
  const gb = LAYOUT.guideBook;
  const cx = (gb.min.x + gb.max.x) / 2;
  const cz = gb.min.z + 0.2;
  const y0 = gb.min.y;
  const stand = new THREE.Group();
  stand.position.set(cx, y0, cz);
  stand.rotation.y = 0.1;
  g.add(stand);
  const theta = 0.78;
  const run = 0.24 * Math.cos(theta);
  const rise = 0.24 * Math.sin(theta);
  const base = 0.045; // the plank's low edge above the counter
  // The two side panels: a wedge as tall at the back as the plank is high, drawn in the (z, y) plane and extruded along x.
  const shape = new THREE.Shape();
  shape.moveTo(-run / 2, 0);
  shape.lineTo(run / 2 + 0.02, 0);
  shape.lineTo(run / 2 + 0.02, base + rise);
  shape.lineTo(-run / 2, base);
  shape.closePath();
  for (const x of [-0.2, 0.19]) {
    const side = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false }), mat('woodDark'));
    side.rotation.y = -Math.PI / 2; // shape x → +z, extrusion → −x
    side.position.set(x + 0.012, 0, 0);
    stand.add(side);
  }
  // A cross rail at the back keeps the panels square.
  block(stand, 'woodDark', [-0.19, 0.02, run / 2 - 0.02, 0.19, 0.06, run / 2 + 0.02 - 0.004]);
  // The sloping plank, with the book lying on it (built flat, then tipped back).
  const plank = new THREE.Group();
  plank.position.set(0, base + rise / 2, 0);
  plank.rotation.x = -theta;
  stand.add(plank);
  block(plank, 'wood', [-0.215, -0.007, -0.13, 0.215, 0.007, 0.13]);
  block(plank, 'woodDark', [-0.215, 0.007, -0.13, 0.215, 0.034, -0.11]); // the lip at the foot
  // The open book: a red cover wider than the pages, a stack of pages each side, a spine and a ribbon.
  block(plank, 'redDark', [-0.185, 0.007, -0.1, 0.185, 0.019, 0.115]);
  block(plank, 'red', [-0.012, 0.019, -0.1, 0.012, 0.022, 0.115]); // the spine's inside
  for (const side of [-1, 1]) {
    const x1 = side === 1 ? 0.012 : -0.171;
    block(plank, 'paperShade', [x1, 0.019, -0.088, x1 + 0.159, 0.026, 0.103]); // the lower pages' edge
    block(plank, 'paper', [x1 + (side === 1 ? 0 : 0.012), 0.026, -0.086, x1 + 0.147 + (side === 1 ? 0 : 0.012), 0.034, 0.101]); // the page block
    const page = plate(0.14, 0.18, 360, (ctx, w, h) => {
      ctx.fillStyle = '#fffaf0';
      ctx.fillRect(0, 0, w, h);
      // The plane lies on a plank that tips back, so its top is towards the wall: draw upside down to read the right way up.
      ctx.translate(w, h);
      ctx.rotate(Math.PI);
      ctx.fillStyle = '#25304f';
      if (side === 1) {
        ctx.font = `bold ${h * 0.11}px system-ui, sans-serif`;
        ctx.fillText('HOW TO', w * 0.1, h * 0.17);
        ctx.fillText('PLAY', w * 0.1, h * 0.3);
        ctx.fillStyle = '#e4573d';
        ctx.fillRect(w * 0.1, h * 0.35, w * 0.3, h * 0.025);
        ctx.fillStyle = '#4a5878';
        for (let k = 0; k < 6; k++) ctx.fillRect(w * 0.1, h * (0.46 + k * 0.08), w * (0.8 - (k % 3) * 0.12), h * 0.02);
      } else {
        ctx.fillStyle = '#4a5878';
        for (let k = 0; k < 4; k++) ctx.fillRect(w * 0.1, h * (0.1 + k * 0.07), w * (0.8 - (k % 2) * 0.15), h * 0.02);
        ctx.fillStyle = '#9ad6c8';
        ctx.fillRect(w * 0.1, h * 0.42, w * 0.8, h * 0.28);
        ctx.fillStyle = '#25304f';
        ctx.font = `${h * 0.09}px monospace`;
        ctx.fillText('SELECT *', w * 0.16, h * 0.55);
        ctx.fillText('FROM menu;', w * 0.16, h * 0.65);
        ctx.fillStyle = '#4a5878';
        for (let k = 0; k < 3; k++) ctx.fillRect(w * 0.1, h * (0.78 + k * 0.07), w * (0.8 - (k % 2) * 0.2), h * 0.02);
      }
    });
    page.rotation.x = -Math.PI / 2;
    page.position.set(x1 + 0.0735 + (side === 1 ? 0 : 0.012), 0.0345, 0.0075);
    plank.add(page);
  }
  // The ribbon: from the spine over the foot of the pages and down the plank.
  block(plank, 'red', [-0.005, 0.0345, -0.1, 0.005, 0.0365, -0.086]);
  block(plank, 'red', [-0.005, 0.0185, -0.13 - 0.0, 0.005, 0.0195, -0.1]);
}

/**
 * The menu board (a chalkboard, or tier 0 a worn one, tier 3 a screen): a thick frame, a chalk ledge with chalk and a
 * duster, and a menu with real item names and prices drawn on a lit face.
 */
export function menuBoardFace(g: THREE.Group, tier: number): void {
  const m = LAYOUT.menuBoard;
  const w = m.max.x - m.min.x;
  const h = m.max.y - m.min.y;
  const cx = (m.min.x + m.max.x) / 2;
  const cy = (m.min.y + m.max.y) / 2;
  const frame: Ink = tier === 3 ? 'white' : 'woodDark';
  const board = new THREE.Group();
  board.position.set(cx, cy, HZ); // local +z points out of the wall; the board faces −z (into the room)
  board.rotation.y = Math.PI;
  g.add(board);
  // Local z grows away from the wall (towards the room). The frame stands 5 cm off the wall.
  block(board, frame, [-w / 2 - 0.045, -h / 2 - 0.045, 0.0, w / 2 + 0.045, h / 2 + 0.045, 0.025]);
  block(board, tier === 3 ? 'inkSoft' : 'ink', [-w / 2, -h / 2, 0.025, w / 2, h / 2, 0.04]);
  // The inner lip of the frame.
  for (const [x1, y1, x2, y2] of [
    [-w / 2 - 0.045, h / 2, w / 2 + 0.045, h / 2 + 0.045],
    [-w / 2 - 0.045, -h / 2 - 0.045, w / 2 + 0.045, -h / 2],
    [-w / 2 - 0.045, -h / 2, -w / 2, h / 2],
    [w / 2, -h / 2, w / 2 + 0.045, h / 2],
  ] as const) block(board, tier === 3 ? 'paperShade' : 'wood', [x1, y1, 0.025, x2, y2, 0.05]);
  const face = plate(w, h, 900, (ctx, cw, ch) => {
    ctx.fillStyle = tier === 0 ? '#343b55' : tier === 3 ? '#1c2a3a' : '#24304a';
    ctx.fillRect(0, 0, cw, ch);
    const chalk = tier === 3 ? '#9ad6c8' : tier === 0 ? '#e2dccb' : '#f4ead5';
    const rows: [string, string][] = [['Espresso', '2.50'], ['Latte', '3.50'], ['Mocha', '4.00'], ['Croissant', '3.00']];
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f2b234';
    ctx.font = `bold ${ch * 0.15}px "Segoe Print", "Comic Sans MS", cursive`;
    ctx.textAlign = 'center';
    ctx.fillText('MENU', cw / 2, ch * 0.15);
    ctx.fillRect(cw * 0.3, ch * 0.25, cw * 0.4, ch * 0.012);
    ctx.textAlign = 'left';
    rows.forEach(([name, price], i) => {
      const y = ch * (0.4 + i * 0.16);
      ctx.fillStyle = chalk;
      ctx.font = `${ch * 0.1}px "Segoe Print", "Comic Sans MS", cursive`;
      ctx.fillText(name, cw * 0.12, y);
      ctx.fillStyle = tier === 3 ? '#f2b234' : '#f3a59a';
      ctx.textAlign = 'right';
      ctx.fillText('$' + price, cw * 0.88, y);
      ctx.textAlign = 'left';
      ctx.fillStyle = chalk;
      for (let d = cw * 0.45; d < cw * 0.68; d += cw * 0.03) ctx.fillRect(d, y + ch * 0.035, cw * 0.01, ch * 0.01);
    });
    if (tier === 0) {
      // Smudges where the board was wiped, and a crack.
      ctx.strokeStyle = '#5a6180';
      ctx.lineWidth = ch * 0.008;
      ctx.beginPath();
      ctx.moveTo(cw * 0.62, 0);
      ctx.lineTo(cw * 0.58, ch * 0.3);
      ctx.lineTo(cw * 0.64, ch * 0.5);
      ctx.stroke();
    }
  }, 0.5);
  face.position.set(0, 0, 0.0405);
  board.add(face);
  if (tier === 3) {
    block(board, 'tealLight', [w / 2 - 0.1, -h / 2 + 0.012, 0.05, w / 2 - 0.07, -h / 2 + 0.03, 0.055]); // power light
    block(board, 'white', [-0.06, -h / 2 - 0.1, 0.005, 0.06, -h / 2 - 0.045, 0.02]); // a slim stand below the screen
    return;
  }
  if (tier === 0) {
    block(board, 'woodDark', [w / 2 - 0.12, h / 2 - 0.12, 0.04, w / 2, h / 2, 0.052]); // a curling corner, torn off
    return;
  }
  if (tier === 1) return; // a plain clean board: nothing on it but the menu
  // The chalk ledge, with a stick of chalk in each of three colours and a duster.
  block(board, 'woodDark', [-w / 2 - 0.045, -h / 2 - 0.085, 0.0, w / 2 + 0.045, -h / 2 - 0.045 + 0.0, 0.085]);
  block(board, 'wood', [-w / 2 - 0.045, -h / 2 - 0.1, 0.0, w / 2 + 0.045, -h / 2 - 0.085, 0.085]);
  const ledgeTop = -h / 2 - 0.045;
  block(board, 'woodDark', [-w / 2 - 0.045, ledgeTop, 0.07, w / 2 + 0.045, ledgeTop + 0.02, 0.085]); // the front rail
  const sticks: [number, Ink][] = [[-0.2, 'white'], [-0.15, 'pink'], [-0.1, 'tealLight']];
  for (const [x, ink] of sticks) {
    const c = cyl(board, ink, 0.007, 0.07, w / 2 - 0.35 + x, ledgeTop + 0.007, 0.045, 'x', 8);
    c.rotation.y = 0.3 + x * 2;
  }
  block(board, 'inkSoft', [w / 2 - 0.2, ledgeTop, 0.045, w / 2 - 0.08, ledgeTop + 0.035, 0.07]);
  block(board, 'paperShade', [w / 2 - 0.2, ledgeTop + 0.035, 0.045, w / 2 - 0.08, ledgeTop + 0.05, 0.07]);
}

/**
 * The wall calendar: a thick sheet with a picture on top, a day grid with today ringed, a pad of older pages behind it,
 * and a row of wire rings and a nail at the top.
 */
export function wallCalendar(g: THREE.Group): void {
  const c = LAYOUT.calendar;
  const w = c.max.x - c.min.x;
  const h = c.max.y - c.min.y - 0.04;
  const cal = new THREE.Group();
  cal.position.set((c.min.x + c.max.x) / 2, c.min.y + h / 2, HZ);
  cal.rotation.y = Math.PI;
  g.add(cal);
  // The pad of older pages (thin steps), then the current sheet.
  block(cal, 'paperShade', [-w / 2 + 0.01, -h / 2 + 0.01, 0, w / 2 - 0.01, h / 2 - 0.01, 0.01]);
  block(cal, 'paper', [-w / 2, -h / 2, 0.01, w / 2, h / 2, 0.02]);
  const sheet = plate(w, h, 620, (ctx, cw, ch) => {
    ctx.fillStyle = '#fffaf0';
    ctx.fillRect(0, 0, cw, ch);
    // The picture: a sky, the sun, hills and the truck.
    ctx.fillStyle = '#9ad6c8';
    ctx.fillRect(cw * 0.05, ch * 0.05, cw * 0.9, ch * 0.3);
    ctx.fillStyle = '#f2b234';
    ctx.beginPath();
    ctx.arc(cw * 0.74, ch * 0.14, ch * 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#79b25d';
    ctx.beginPath();
    ctx.moveTo(cw * 0.05, ch * 0.35);
    ctx.quadraticCurveTo(cw * 0.3, ch * 0.2, cw * 0.55, ch * 0.35);
    ctx.fill();
    ctx.fillStyle = '#4f8a49';
    ctx.beginPath();
    ctx.moveTo(cw * 0.4, ch * 0.35);
    ctx.quadraticCurveTo(cw * 0.7, ch * 0.22, cw * 0.95, ch * 0.35);
    ctx.fill();
    ctx.fillStyle = '#e4573d';
    ctx.fillRect(cw * 0.3, ch * 0.26, cw * 0.22, ch * 0.075);
    ctx.fillStyle = '#25304f';
    ctx.fillRect(cw * 0.36, ch * 0.285, cw * 0.1, ch * 0.025);
    ctx.fillRect(cw * 0.33, ch * 0.33, cw * 0.04, ch * 0.02);
    ctx.fillRect(cw * 0.45, ch * 0.33, cw * 0.04, ch * 0.02);
    // The month and the grid.
    ctx.fillStyle = '#a83b2a';
    ctx.font = `bold ${ch * 0.07}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NOVEMBER', cw / 2, ch * 0.42);
    ctx.fillStyle = '#4a5878';
    ctx.font = `bold ${ch * 0.032}px system-ui, sans-serif`;
    'MTWTFSS'.split('').forEach((d, i) => ctx.fillText(d, cw * (0.14 + i * 0.12), ch * 0.49));
    ctx.font = `${ch * 0.04}px system-ui, sans-serif`;
    for (let n = 0; n < 30; n++) {
      const col = (n + 6) % 7;
      const row = Math.floor((n + 6) / 7);
      const x = cw * (0.14 + col * 0.12);
      const y = ch * (0.56 + row * 0.085);
      if (n === 11) {
        ctx.strokeStyle = '#e4573d';
        ctx.lineWidth = ch * 0.008;
        ctx.beginPath();
        ctx.arc(x, y, ch * 0.037, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = col > 4 ? '#a83b2a' : '#25304f';
      ctx.fillText(String(n + 1), x, y);
    }
  });
  sheet.position.set(0, 0, 0.0205);
  cal.add(sheet);
  // The wire rings through the top, and the nail it hangs on.
  for (let i = 0; i < 7; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.004, 5, 10), mat('inkSoft'));
    ring.position.set(-w / 2 + 0.06 + i * ((w - 0.12) / 6), h / 2 - 0.012, 0.016);
    cal.add(ring);
  }
  block(cal, 'inkSoft', [-0.004, h / 2 + 0.01, 0.005, 0.004, h / 2 + 0.04, 0.012]);
  ball(cal, 'ink', 0.012, 0, h / 2 + 0.04, 0.01);
}

/**
 * The pinboard (badges and secrets): a framed cork board with real medals hanging on pins by their ribbons, a rosette,
 * and two thick index cards, each held by a pin.
 */
export function pinboard(g: THREE.Group): void {
  const b = LAYOUT.badgeBoard;
  const w = b.max.x - b.min.x;
  const h = b.max.y - b.min.y;
  const board = new THREE.Group();
  board.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, -HZ); // faces +z, into the room
  g.add(board);
  const fw = 0.05;
  block(board, 'woodDark', [-w / 2, -h / 2, 0.0, w / 2, h / 2, 0.02]);
  for (const [x1, y1, x2, y2] of [
    [-w / 2, h / 2 - fw, w / 2, h / 2],
    [-w / 2, -h / 2, w / 2, -h / 2 + fw],
    [-w / 2, -h / 2 + fw, -w / 2 + fw, h / 2 - fw],
    [w / 2 - fw, -h / 2 + fw, w / 2, h / 2 - fw],
  ] as const) block(board, 'wood', [x1, y1, 0.02, x2, y2, 0.04]);
  const cork = plate(w - 2 * fw, h - 2 * fw, 380, (ctx, cw, ch) => {
    ctx.fillStyle = '#c98f5a';
    ctx.fillRect(0, 0, cw, ch);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = rnd() > 0.5 ? '#b67a45' : '#dba46f';
      ctx.fillRect(rnd() * cw, rnd() * ch, 2 + rnd() * 5, 2 + rnd() * 4);
    }
  });
  cork.position.set(0, 0, 0.0205);
  board.add(cork);
  const pin = (x: number, y: number, ink: Ink) => {
    block(board, 'inkSoft', [x - 0.002, y - 0.002, 0.02, x + 0.002, y + 0.002, 0.034]);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), mat(ink));
    head.position.set(x, y, 0.036);
    board.add(head);
  };
  // Four medals: the disc with a rim, a raised star, and a ribbon folded in a V up to its pin.
  const medals: [number, number, Ink, Ink][] = [[-0.34, 0.1, 'mustard', 'red'], [-0.14, 0.14, 'concrete', 'teal'], [0.08, 0.1, 'mustardDark', 'pink'], [0.3, 0.14, 'mustard', 'tealLight']];
  for (const [x, y, metal, ribbon] of medals) {
    const py = y + 0.2;
    pin(x, py, 'red');
    for (const s of [-1, 1]) {
      const strip = block(board, ribbon, [-0.014, 0, 0.0, 0.014, 0.21, 0.004]);
      strip.position.set(x + s * 0.02, py - 0.1, 0.0425);
      strip.rotation.z = -s * 0.2;
    }
    const disc = cyl(board, metal, 0.06, 0.012, x, y - 0.02, 0.046, 'z', 18);
    disc.rotation.x = Math.PI / 2;
    cyl(board, metal === 'concrete' ? 'white' : 'mustardDark', 0.045, 0.006, x, y - 0.02, 0.0535, 'z', 18).rotation.x = Math.PI / 2;
    cyl(board, metal, 0.02, 0.008, x, y - 0.02, 0.0575, 'z', 5).rotation.x = Math.PI / 2;
  }
  // A rosette: a pleated disc with two tails.
  cyl(board, 'red', 0.06, 0.01, -0.34, -0.16, 0.045, 'z', 14).rotation.x = Math.PI / 2;
  cyl(board, 'pink', 0.04, 0.008, -0.34, -0.16, 0.052, 'z', 14).rotation.x = Math.PI / 2;
  cyl(board, 'white', 0.016, 0.008, -0.34, -0.16, 0.058, 'z', 10).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) {
    const tail = block(board, 'redDark', [-0.018, -0.12, 0, 0.018, 0, 0.004]);
    tail.position.set(-0.34 + s * 0.03, -0.24, 0.043);
    tail.rotation.z = s * 0.18;
  }
  // Two index cards with writing, thick enough to have an edge, each with its own pin.
  const cards: [number, number, number, Ink, string[]][] = [[-0.02, -0.17, 0.05, 'paper', ['Badges', 'earned so far']], [0.27, -0.14, -0.04, 'peach', ['Secrets', 'look around...']]];
  for (const [x, y, tilt, ink, lines] of cards) {
    const card = new THREE.Group();
    card.position.set(x, y, 0.04);
    card.rotation.z = tilt;
    board.add(card);
    block(card, 'woodDark', [-0.112, -0.082, -0.002, 0.112, 0.078, 0.002]);
    block(card, ink, [-0.11, -0.08, 0.002, 0.11, 0.08, 0.006]);
    const text = plate(0.2, 0.14, 500, (ctx, cw, ch) => {
      ctx.clearRect(0, 0, cw, ch);
      ctx.fillStyle = ink === 'paper' ? '#f4ead5' : '#f8c7a4';
      ctx.fillRect(0, 0, cw, ch);
      ctx.fillStyle = '#25304f';
      ctx.textAlign = 'center';
      ctx.font = `bold ${ch * 0.25}px "Segoe Print", "Comic Sans MS", cursive`;
      ctx.fillText(lines[0], cw / 2, ch * 0.42);
      ctx.fillStyle = '#4a5878';
      ctx.font = `${ch * 0.17}px "Segoe Print", "Comic Sans MS", cursive`;
      ctx.fillText(lines[1], cw / 2, ch * 0.75);
    });
    text.position.set(0, -0.005, 0.0065);
    card.add(text);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), mat('red'));
    head.position.set(0, 0.062, 0.012);
    card.add(head);
  }
}

/**
 * The recipe binders on their shelf: five real ring binders with a cover, page block, spine label and metal ring, between
 * a bookend and a leaning binder, on a shelf held by two brackets.
 */
export function recipeBinders(g: THREE.Group): void {
  const r = LAYOUT.recipeShelf;
  const zFront = r.min.z; // the shelf's front edge; the binders' spines face it (−z)
  // The shelf board and its two brackets (each an L of wood with a slanting strut).
  block(g, 'woodDark', [r.min.x - 0.05, r.min.y - 0.035, zFront, r.max.x + 0.05, r.min.y, r.max.z]);
  block(g, 'wood', [r.min.x - 0.05, r.min.y - 0.045, zFront, r.max.x + 0.05, r.min.y - 0.035, zFront + 0.012]);
  for (const x of [r.min.x + 0.04, r.max.x - 0.04]) {
    block(g, 'woodDark', [x - 0.012, r.min.y - 0.2, r.max.z - 0.02, x + 0.012, r.min.y - 0.035, r.max.z]);
    const strut = block(g, 'woodDark', [-0.012, 0, -0.012, 0.012, 0.2, 0.012]);
    strut.position.set(x, r.min.y - 0.12, r.max.z - 0.12);
    strut.rotation.x = 0.9;
  }
  const spines: [Ink, number, number][] = [['red', 0.075, 0.3], ['teal', 0.06, 0.34], ['mustard', 0.085, 0.28], ['inkSoft', 0.06, 0.33], ['redDark', 0.07, 0.31]];
  let x = r.min.x + 0.07;
  for (const [ink, thick, tall] of spines) {
    const z1 = zFront + 0.03;
    const z2 = r.max.z - 0.02;
    block(g, ink, [x, r.min.y, z1, x + thick, r.min.y + tall, z1 + 0.012]); // the spine
    block(g, ink, [x, r.min.y, z1 + 0.012, x + 0.006, r.min.y + tall, z2]); // the cover, left
    block(g, ink, [x + thick - 0.006, r.min.y, z1 + 0.012, x + thick, r.min.y + tall, z2]); // the cover, right
    block(g, 'paper', [x + 0.006, r.min.y + 0.006, z1 + 0.012, x + thick - 0.006, r.min.y + tall - 0.006, z2 - 0.004]); // the pages
    block(g, 'white', [x + 0.012, r.min.y + tall * 0.55, z1 - 0.003, x + thick - 0.012, r.min.y + tall * 0.9, z1]); // the label
    block(g, 'inkSoft', [x + 0.02, r.min.y + tall * 0.7, z1 - 0.005, x + thick - 0.02, r.min.y + tall * 0.7 + 0.008, z1 - 0.003]); // its writing
    for (const ry of [r.min.y + tall * 0.25, r.min.y + tall * 0.8]) cyl(g, 'concrete', 0.01, thick - 0.016, x + thick / 2, ry, z1 - 0.004, 'x', 8); // the rings
    x += thick + 0.004;
  }
  // A bookend (an L of steel) holds them; one binder leans on it.
  block(g, 'inkSoft', [x, r.min.y, zFront + 0.03, x + 0.012, r.min.y + 0.16, r.max.z - 0.02]);
  block(g, 'inkSoft', [x, r.min.y, zFront + 0.03, x + 0.07, r.min.y + 0.008, r.max.z - 0.02]);
  // A small pot plant on the shelf's end, so it reads as a lived-in shelf.
  cyl(g, 'redDark', 0.035, 0.07, r.max.x - 0.04, r.min.y + 0.035, zFront + 0.12, 'y', 10);
  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.03, 7, 5), mat('grassDark'));
    leaf.scale.set(0.5, 1.3, 0.5);
    leaf.position.set(r.max.x - 0.04 + Math.cos(i * 1.26) * 0.03, r.min.y + 0.1 + (i % 2) * 0.02, zFront + 0.12 + Math.sin(i * 1.26) * 0.03);
    leaf.rotation.set(Math.sin(i * 1.26) * 0.5, 0, -Math.cos(i * 1.26) * 0.5);
    g.add(leaf);
  }
}

/** A rail of real utensils: a ladle, a spatula, a whisk and tongs, each on its own hook. */
export function utensilRail(g: THREE.Group): void {
  const y = 1.74;
  const zr = HZ - 0.06; // the rail's centre, held 6 cm off the wall by two posts
  cyl(g, 'inkSoft', 0.009, 0.62, -1.7, y, zr, 'x', 8);
  for (const x of [-1.98, -1.42]) {
    block(g, 'inkSoft', [x - 0.012, y - 0.012, zr, x + 0.012, y + 0.012, HZ]);
    block(g, 'inkSoft', [x - 0.02, y - 0.03, HZ - 0.008, x + 0.02, y + 0.03, HZ - 0.004]);
  }
  const hook = (x: number): void => {
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.013, 0.003, 5, 10, Math.PI * 1.5), mat('concrete'));
    h.position.set(x, y - 0.013, zr);
    h.rotation.y = Math.PI / 2;
    g.add(h);
  };
  // Each tool hangs on its hook (hook top at the rail, a short loop, then the handle downward).
  const hang = (x: number, length: number, handle: Ink): number => {
    hook(x);
    cyl(g, handle, 0.008, length, x, y - 0.026 - length / 2, zr, 'y', 8);
    return y - 0.026 - length; // the handle's foot
  };
  // Ladle: a long handle and a half-sphere bowl opening towards the room.
  let foot = hang(-1.92, 0.28, 'inkSoft');
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('concrete'));
  bowl.position.set(-1.92, foot - 0.02, zr);
  bowl.rotation.x = -Math.PI / 2;
  g.add(bowl);
  // Spatula: a wooden handle with a flat blade.
  foot = hang(-1.78, 0.2, 'wood');
  block(g, 'concrete', [-1.78 - 0.04, foot - 0.1, zr - 0.004, -1.78 + 0.04, foot, zr + 0.004]);
  block(g, 'inkSoft', [-1.78 - 0.04, foot - 0.108, zr - 0.004, -1.78 + 0.04, foot - 0.1, zr + 0.004]);
  // Whisk: a handle and five wire loops fanned round it.
  foot = hang(-1.64, 0.18, 'redDark');
  for (let i = 0; i < 5; i++) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.0022, 4, 14), mat('concrete'));
    loop.scale.set(0.55, 1.9, 1);
    loop.position.set(-1.64, foot - 0.06, zr);
    loop.rotation.y = (i / 5) * Math.PI;
    g.add(loop);
  }
  // Tongs: two flat arms joined at the top, spread at the tips.
  foot = hang(-1.5, 0.06, 'concrete');
  for (const s of [-1, 1]) {
    const arm = block(g, 'concrete', [-0.008, -0.07, -0.003, 0.008, 0.07, 0.003]);
    arm.position.set(-1.5 + s * 0.012, foot - 0.07, zr);
    arm.rotation.z = s * 0.08;
    block(g, 'inkSoft', [-1.5 + s * 0.03 - 0.012, foot - 0.155, zr - 0.007, -1.5 + s * 0.03 + 0.012, foot - 0.135, zr + 0.007]);
  }
}
