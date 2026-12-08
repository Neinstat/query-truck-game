import * as THREE from 'three';

/**
 * Soft dark patches on the ground where things stand (owner, 7 Dec 2026: objects looked flat, nothing was darker where it meets
 * the ground or under a bench). They are plain geometry, drawn once, so they never flicker or swim when the camera moves
 * (a screen-space effect did, and was dropped). One mesh per place holds all of them.
 */
export type Spot = { x: number; y: number; z: number; rx: number; rz: number; yaw: number };

let falloff: THREE.DataTexture | null = null;
/** A 64 x 64 black square whose opacity fades smoothly from the middle to nothing at the edge. */
function soft(): THREE.DataTexture {
  if (falloff) return falloff;
  const n = 64;
  const data = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const d = Math.hypot((i + 0.5) / n - 0.5, (j + 0.5) / n - 0.5) * 2; // 0 in the middle, 1 at the edge
      const t = Math.max(0, 1 - d);
      data[(j * n + i) * 4 + 3] = Math.round(255 * t * t * (3 - 2 * t));
    }
  }
  falloff = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  falloff.minFilter = falloff.magFilter = THREE.LinearFilter;
  falloff.needsUpdate = true;
  return falloff;
}

/** One mesh with a soft dark ellipse for every spot (rx, rz: half-sizes in metres, before turning by yaw). */
export function contactShadows(spots: readonly Spot[], opacity = 0.5): THREE.Mesh {
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  spots.forEach((s, k) => {
    const c = Math.cos(s.yaw);
    const sn = Math.sin(s.yaw);
    const corners: [number, number, number, number][] = [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]];
    for (const [ox, oz, u, v] of corners) {
      const lx = ox * s.rx;
      const lz = oz * s.rz;
      positions.push(s.x + lx * c + lz * sn, s.y, s.z - lx * sn + lz * c);
      uvs.push(u, v);
    }
    index.push(k * 4, k * 4 + 2, k * 4 + 1, k * 4, k * 4 + 3, k * 4 + 2);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  const material = new THREE.MeshBasicMaterial({
    map: soft(), color: 0x1a120c, transparent: true, opacity, depthWrite: false, fog: true, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 1;
  mesh.userData.noShadow = true;
  mesh.userData.contactShadow = true;
  return mesh;
}
