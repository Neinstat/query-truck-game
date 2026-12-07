/**
 * The low-poly look (GAME_DESIGN.md §7, changed 21 Nov 2026): the scene is drawn at full
 * resolution with flat colours, and a thin, soft ink outline where depth jumps, so the shapes
 * read clearly. No dither, no big pixels: the earlier risograph look made players dizzy.
 *
 * The Data Lens turns the same picture into a teal blueprint on paper with a grid; it fades in
 * smoothly as `lens` goes from 0 to 1.
 */
import * as THREE from 'three';
import { RISO } from '../art/riso';
import { hexColour } from './colour';

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D tColor;
  uniform sampler2D tDepth;
  uniform vec2 resolution;
  uniform float pixelRatio;
  uniform float cameraNear;
  uniform float cameraFar;
  uniform vec3 outlineInk;
  uniform float lens;
  uniform vec3 lensPaper;
  uniform vec3 lensLight;
  uniform vec3 lensDark;
  /** The sun on the screen: x, y in 0–1 and how strong it shines (0 = not in view). */
  uniform vec3 sun;
  uniform vec3 sunColour;
  varying vec2 vUv;

  float viewDepth(vec2 uv) {
    float d = texture2D(tDepth, uv).x;
    return (cameraNear * cameraFar) / ((cameraFar - cameraNear) * d - cameraFar) * -1.0;
  }

  /** 0–1: how strongly this pixel is on the near side of a depth jump. */
  float edge(vec2 uv) {
    vec2 step = pixelRatio / resolution;
    float d = viewDepth(uv);
    float r = viewDepth(uv + vec2(step.x, 0.0));
    float u = viewDepth(uv + vec2(0.0, step.y));
    float l = viewDepth(uv - vec2(step.x, 0.0));
    float b = viewDepth(uv - vec2(0.0, step.y));
    float jump = max(max(r - d, u - d), max(l - d, b - d));
    if (d > cameraFar * 0.9) return 0.0;
    // Relative to distance, so far things get fewer, fainter lines.
    return smoothstep(0.06 * d, 0.12 * d, jump) * (1.0 - smoothstep(12.0, 40.0, d));
  }

  /** Contact shading (owner, 7 Dec 2026: objects looked flat, dark where things meet the ground or each other was missing).
   *  Screen-space ambient occlusion from the depth buffer. For each pair of opposite samples round the pixel, the pixel is in a
   *  crease when the two are on average nearer than it is; a flat or sloping surface gives zero, so only corners darken
   *  (under a bench, where a wall meets the ground, between a table and its legs). Strength fades with distance. */
  float ambient(vec2 uv, float d) {
    if (d > cameraFar * 0.9 || d > 45.0) return 0.0;
    float px = clamp(0.6 * resolution.y * 0.85 / d, 3.0, 48.0) * pixelRatio;
    vec2 unit = px / resolution;
    float occ = 0.0;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.3927 + 0.3;
      vec2 o = vec2(cos(a), sin(a)) * unit;
      float d1 = viewDepth(uv + o);
      float d2 = viewDepth(uv - o);
      float crease = d - 0.5 * (d1 + d2);
      occ += smoothstep(0.004 * d, 0.025 * d + 0.06, crease) * (1.0 - smoothstep(0.45, 1.1, crease));
    }
    return occ / 8.0 * (1.0 - smoothstep(18.0, 45.0, d));
  }

  /** The Data Lens look: a teal blueprint on paper, with a grid in the light parts. */
  vec3 blueprint(vec2 px, vec3 c, float e) {
    float l = dot(c, vec3(0.3, 0.59, 0.11));
    float gridSize = 18.0 * pixelRatio;
    bool grid = mod(px.x, gridSize) < pixelRatio || mod(px.y, gridSize) < pixelRatio;
    vec3 base = l > 0.7 ? lensPaper : (l > 0.42 ? mix(lensPaper, lensLight, 0.7) : lensLight);
    if (grid && l > 0.42) base = mix(base, lensLight, 0.8);
    return mix(base, lensDark, e);
  }

  /** How much of the sun's disc is not hidden behind something (the depth there is the far plane = open sky). */
  float sunVisible() {
    float v = 0.0;
    for (int i = 0; i < 9; i++) {
      vec2 o = vec2(float(i - 4) * 0.004, float(mod(float(i), 3.0) - 1.0) * 0.004);
      vec2 p = sun.xy + o;
      if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) continue;
      v += step(0.9995, texture2D(tDepth, p).x);
    }
    return v / 9.0;
  }

  /** The cinematic grade (1 Dec 2026): a gentle S-curve for punchier lights and darks, a soft vignette, and a bright
   *  sun: a hot core, a wide warm halo and a horizontal streak, added on top and hidden behind whatever is in front. */
  vec3 grade(vec3 c) {
    c = mix(c, c * c * (3.0 - 2.0 * c), 0.28);
    vec2 q = vUv - 0.5;
    c *= 1.0 - dot(q, q) * 0.45;
    if (sun.z > 0.0) {
      vec2 aspect = vec2(resolution.x / resolution.y, 1.0);
      vec2 d = (vUv - sun.xy) * aspect;
      float r2 = dot(d, d);
      float core = exp(-r2 * 1400.0) * 2.2;
      float halo = exp(-r2 * 14.0) * 0.42;
      float bloom = exp(-r2 * 120.0) * 0.55;
      float streak = exp(-abs(d.y) * 90.0) * exp(-abs(d.x) * 2.4) * 0.3;
      float vis = sunVisible();
      // Even behind a window frame or a tree, a little of the glare washes over the picture.
      c += sunColour * (core + bloom + halo + streak) * sun.z * mix(0.18, 1.0, vis);
      c += sunColour * sun.z * 0.05 * smoothstep(1.2, 0.0, length(d));
    }
    return c;
  }

  void main() {
    vec3 c = texture2D(tColor, vUv).rgb;
    float e = edge(vUv);
    float depthHere = viewDepth(vUv);
    c *= 1.0 - 0.85 * ambient(vUv, depthHere);
    vec3 world = grade(mix(c, outlineInk, e * 0.55));
    if (lens <= 0.0) { gl_FragColor = vec4(world, 1.0); return; }
    vec3 data = blueprint(vUv * resolution, c, e);
    gl_FragColor = vec4(mix(world, data, smoothstep(0.0, 1.0, lens)), 1.0);
  }
`;

export class LookPass {
  readonly target: THREE.WebGLRenderTarget;
  private readonly material: THREE.ShaderMaterial;
  private readonly quad: THREE.Mesh;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  constructor() {
    this.target = new THREE.WebGLRenderTarget(1, 1, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      // A stencil buffer too, so the outline can be drawn only outside the silhouette (outline.ts).
      stencilBuffer: true,
      depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedInt248Type, undefined, undefined, undefined, undefined, undefined, undefined, THREE.DepthStencilFormat),
    });
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        tColor: { value: this.target.texture },
        tDepth: { value: this.target.depthTexture },
        resolution: { value: new THREE.Vector2(1, 1) },
        pixelRatio: { value: 1 },
        cameraNear: { value: 0.05 },
        cameraFar: { value: 100 },
        outlineInk: { value: hexColour(RISO.ink) },
        lens: { value: 0 },
        lensPaper: { value: hexColour(RISO.paper) },
        lensLight: { value: hexColour(RISO.tealLight) },
        lensDark: { value: hexColour(RISO.tealDark) },
        sun: { value: new THREE.Vector3(0.5, 0.5, 0) },
        sunColour: { value: new THREE.Color(1, 0.86, 0.6) },
      },
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.scene.add(this.quad);
  }

  /** The drawing size in device pixels. */
  setSize(width: number, height: number, pixelRatio: number): void {
    this.target.setSize(width, height);
    this.material.uniforms.resolution.value.set(width, height);
    this.material.uniforms.pixelRatio.value = pixelRatio;
  }

  /** The sun's place on the screen (0–1 across and up) and how strongly it shines (0 hides it); its glare colour. */
  setSun(x: number, y: number, strength: number, colour?: THREE.Color): void {
    (this.material.uniforms.sun.value as THREE.Vector3).set(x, y, strength);
    if (colour) (this.material.uniforms.sunColour.value as THREE.Color).copy(colour);
  }

  /** How far the Data Lens has faded in: 0 = the normal picture, 1 = all data view. */
  setLens(amount: number): void {
    this.material.uniforms.lens.value = Math.min(1, Math.max(0, amount));
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    this.material.uniforms.cameraNear.value = camera.near;
    this.material.uniforms.cameraFar.value = camera.far;
    renderer.setRenderTarget(this.target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.target.dispose();
    this.material.dispose();
    this.quad.geometry.dispose();
  }
}
