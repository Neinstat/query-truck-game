import * as THREE from 'three';

/**
 * A small turntable for one figure (the story's character card, 9.15): its own little scene, light and
 * camera, drawn into a canvas that is part of the page. Returns a function that stops and frees it.
 */
export function mountPreview(host: HTMLElement, figure: THREE.Object3D): () => void {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.domElement.className = 'preview-canvas';
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb59a85, 1.5));
  const sun = new THREE.DirectionalLight(0xfff1d8, 1.6);
  sun.position.set(1.5, 3, 3);
  scene.add(sun);
  const pivot = new THREE.Group();
  pivot.add(figure);
  // The figure faces −z; turn it to look at the camera first.
  figure.rotation.y = Math.PI;
  scene.add(pivot);
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  camera.position.set(0, 1.05, 4.6);
  camera.lookAt(0, 0.95, 0);

  const resize = () => {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  observer?.observe(host);

  let frame = 0;
  const started = performance.now();
  const loop = () => {
    const t = (performance.now() - started) / 1000;
    pivot.rotation.y = Math.sin(t * 0.8) * 0.5;
    renderer.render(scene, camera);
    frame = requestAnimationFrame(loop);
  };
  loop();
  return () => {
    cancelAnimationFrame(frame);
    observer?.disconnect();
    renderer.dispose();
    renderer.domElement.remove();
  };
}
