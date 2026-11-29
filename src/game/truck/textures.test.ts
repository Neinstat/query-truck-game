import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { dirtTexture, dirtyBlock } from './textures';

describe('dirt textures', () => {
  it('stay empty without a browser, and boxes still get built (with a plain colour)', () => {
    expect(dirtTexture('floor')).toBeNull();
    const g = new THREE.Group();
    const mesh = dirtyBlock(g, 'wall', [0, 0, 0, 2, 1, 0.1], 1);
    expect(g.children).toHaveLength(1);
    expect(mesh.position.x).toBeCloseTo(1);
    expect(mesh.position.y).toBeCloseTo(0.5);
  });

  it('lay the texture out in metres: a long face repeats more than a short one', () => {
    const mesh = dirtyBlock(new THREE.Group(), 'floor', [0, 0, 0, 6, 0.1, 2.4], 1.2);
    const uv = mesh.geometry.attributes.uv;
    // Face 2 is the top (+y): 6 m by 2.4 m, so its uv runs 5 by 2 repeats.
    const us = [0, 1, 2, 3].map((k) => uv.getX(8 + k));
    const vs = [0, 1, 2, 3].map((k) => uv.getY(8 + k));
    expect(Math.max(...us)).toBeCloseTo(5);
    expect(Math.max(...vs)).toBeCloseTo(2);
  });
});
