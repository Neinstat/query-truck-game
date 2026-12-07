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
  /** Depth of the outlined things alone (1 = nothing there), and how wide the rim is in pixels (0 = no outline). */
  uniform sampler2D tMask;
  uniform float rimWidth;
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

  float linearDepth(float d) {
    return (cameraNear * cameraFar) / ((cameraFar - cameraNear) * d - cameraFar) * -1.0;
  }
  float viewDepth(vec2 uv) {
    return linearDepth(texture2D(tDepth, uv).x);
  }

  /** The white rim of the outlined things: 1 on a pixel just outside their silhouette whose view of them is not blocked.
   *  Only pixels outside the silhouette qualify, so nothing is ever drawn across the object itself. */
  float rim(vec2 uv) {
    if (rimWidth <= 0.0) return 0.0;
    float here = texture2D(tMask, uv).x;
    float scene = viewDepth(uv);
    // Inside the silhouette (and seen): the object itself, no rim.
    if (here < 0.99999 && linearDepth(here) <= scene + 0.03) return 0.0;
    vec2 texel = 1.0 / resolution;
    float hit = 0.0;
    for (int ring = 1; ring <= 2; ring++) {
      float radius = rimWidth * float(ring) * 0.5;
      for (int i = 0; i < 12; i++) {
        float a = float(i) * 0.5236;
        vec2 p = uv + vec2(cos(a), sin(a)) * radius * texel;
        float m = texture2D(tMask, p).x;
        if (m >= 0.99999) continue;
        float obj = linearDepth(m);
        // The object must be in view there, and nothing in front of it at this pixel.
        if (viewDepth(p) + 0.03 >= obj && scene + 0.03 >= obj) hit = 1.0;
      }
    }
    return hit;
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
    vec3 world = grade(mix(c, outlineInk, e * 0.55));
    world = mix(world, vec3(1.0), rim(vUv));
    if (lens <= 0.0) { gl_FragColor = vec4(world, 1.0); return; }
    vec3 data = blueprint(vUv * resolution, c, e);
    gl_FragColor = vec4(mix(world, data, smoothstep(0.0, 1.0, lens)), 1.0);
  }
`;

export class LookPass {
  readonly target: THREE.WebGLRenderTarget;
  /** The outlined things alone, drawn for their depth (outline.ts). */
  private readonly maskTarget: THREE.WebGLRenderTarget;
  private readonly maskScene = new THREE.Scene();
  private rimPixels = 3.5;
  private readonly material: THREE.ShaderMaterial;
  private readonly quad: THREE.Mesh;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  constructor() {
    this.target = new THREE.WebGLRenderTarget(1, 1, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthTexture: new THREE.DepthTexture(1, 1),
    });
    this.maskTarget = new THREE.WebGLRenderTarget(1, 1, { depthTexture: new THREE.DepthTexture(1, 1) });
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        tColor: { value: this.target.texture },
        tDepth: { value: this.target.depthTexture },
        tMask: { value: this.maskTarget.depthTexture },
        rimWidth: { value: 0 },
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
    this.maskTarget.setSize(width, height);
    this.rimPixels = 3.5 * pixelRatio;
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

  /** `outlined`: the shapes to rim in white (outline.ts); the rim is drawn in screen space from their depth. */
  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, outlined?: THREE.Object3D): void {
    this.material.uniforms.cameraNear.value = camera.near;
    this.material.uniforms.cameraFar.value = camera.far;
    renderer.setRenderTarget(this.target);
    renderer.render(scene, camera);
    this.material.uniforms.rimWidth.value = outlined ? this.rimPixels : 0;
    if (outlined) {
      this.maskScene.add(outlined);
      renderer.setRenderTarget(this.maskTarget);
      renderer.clear();
      renderer.render(this.maskScene, camera);
      this.maskScene.remove(outlined);
    }
    renderer.setRenderTarget(null);
    renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.target.dispose();
    this.maskTarget.dispose();
    this.material.dispose();
    this.quad.geometry.dispose();
  }
}
