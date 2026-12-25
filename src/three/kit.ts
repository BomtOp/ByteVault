import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

/** Sampled from the Byte Club logo, plus the ink and cream the page uses. */
export const tone = {
  ink: 0x1b1830,
  cream: 0xfff3e0,
  red: 0xff4322,
  orange: 0xff8a1f,
  yellow: 0xffc629,
  pink: 0xff8fbe,
  purple: 0x7a35e0,
  blue: 0x2f6bff,
  steel: 0xd8d5e2,
  leaf: 0x2fa866,
};

export type V3 = [number, number, number];
type Paint = THREE.Material | number;

/** One soft toy finish for everything, so the crew and their props belong together. */
export const vinyl = (color: number, more: THREE.MeshPhysicalMaterialParameters = {}) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.44, clearcoat: 0.35, clearcoatRoughness: 0.4, ...more });

export const flat = (color: number, more: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ color, ...more });

export function mesh(geometry: THREE.BufferGeometry, paint: Paint, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0]) {
  const m = new THREE.Mesh(geometry, typeof paint === "number" ? vinyl(paint) : paint);
  m.position.set(...at);
  m.rotation.set(...turn);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export const ball = (r: number, paint: Paint, at?: V3, stretch: V3 = [1, 1, 1]) => {
  const m = mesh(new THREE.SphereGeometry(r, 32, 24), paint, at);
  m.scale.set(...stretch);
  return m;
};
export const box = (w: number, h: number, d: number, r: number, paint: Paint, at?: V3, turn?: V3) =>
  mesh(new RoundedBoxGeometry(w, h, d, 5, r), paint, at, turn);
export const rod = (top: number, bottom: number, h: number, paint: Paint, at?: V3, turn?: V3) =>
  mesh(new THREE.CylinderGeometry(top, bottom, h, 36), paint, at, turn);
export const pill = (r: number, h: number, paint: Paint, at?: V3, turn?: V3) =>
  mesh(new THREE.CapsuleGeometry(r, h, 8, 20), paint, at, turn);
export const hoop = (r: number, thick: number, paint: Paint, at?: V3, turn?: V3, arc = Math.PI * 2) =>
  mesh(new THREE.TorusGeometry(r, thick, 12, 48, arc), paint, at, turn);
export const turned = (outline: [number, number][], paint: Paint) =>
  mesh(new THREE.LatheGeometry(new THREE.SplineCurve(outline.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(40), 48), paint);
export const rope = (points: V3[], thick: number, paint: Paint) =>
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 40, thick, 10), paint);
export const group = (...children: THREE.Object3D[]) => new THREE.Group().add(...children);

/** A cut-out with soft, puffed edges. Outlines are drawn on a board two units wide. */
export function puffed(shape: THREE.Shape, depth: number, paint: Paint, bevel = 0.12) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 6, curveSegments: 24 });
  g.center();
  return mesh(g, paint);
}

export const damp = THREE.MathUtils.damp;
export const smooth = THREE.MathUtils.smoothstep;

export type Stage = { scene: THREE.Scene; camera: THREE.PerspectiveCamera; renderer: THREE.WebGLRenderer; width: number; height: number };

type Options = {
  tick: (dt: number, time: number, stage: Stage) => void;
  resize?: (stage: Stage) => void;
  still: boolean;
  fov?: number;
  shadows?: boolean;
};

/** Studio light shared by the live scenes and the script that renders the stand-in pictures. */
export function light(scene: THREE.Scene, renderer: THREE.WebGLRenderer, shadows = false) {
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.06;
  const room = new THREE.PMREMGenerator(renderer);
  scene.environment = room.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;
  room.dispose();
  const key = new THREE.DirectionalLight(0xfff1de, 2.1);
  key.position.set(-4, 7, 8);
  const rim = new THREE.DirectionalLight(0xffa3c4, 1.3);
  rim.position.set(6, 3, -5);
  scene.add(key, rim, new THREE.HemisphereLight(0xffffff, 0xffcdb0, 0.9));
  if (shadows) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.radius = 7;
    key.shadow.bias = -0.0008;
    key.shadow.normalBias = 0.03;
    Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -5, near: 1, far: 30 });
  }
}

/** Renderer, light, and a loop that only runs while the canvas can be seen. */
export function createStage(canvas: HTMLCanvasElement, { tick, resize, still, fov = 30, shadows }: Options) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  const scene = new THREE.Scene();
  light(scene, renderer, shadows);
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
  const stage: Stage = { scene, camera, renderer, width: 1, height: 1 };

  let frame = 0;
  let last = 0;
  let time = 0;
  let seen = false;
  let gone = false;
  let late = 0;
  let density = Math.min(window.devicePixelRatio || 1, 1.75);

  const draw = (dt: number) => {
    tick(dt, time, stage);
    renderer.render(scene, camera);
  };
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    const gap = (now - last) / 1000;
    last = now;
    time += Math.min(0.25, gap);
    draw(Math.min(0.05, gap));
    // A device that keeps missing frames gets fewer pixels, not less animation.
    late = gap > 0.03 && gap < 0.3 ? late + 1 : Math.max(0, late - 0.5);
    if (late > 40 && density > 0.8) {
      density = Math.max(0.8, density * 0.75);
      late = 0;
      fit();
    }
  };
  const run = () => {
    const go = seen && !document.hidden && !still && !gone;
    if (go && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    } else if (!go && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };
  /** With less motion there is no loop: one settled picture is drawn whenever something changes. */
  const settle = () => {
    if (!still || gone || !seen) return;
    for (let i = 0; i < 40; i++) tick(0.05, 0, stage);
    renderer.render(scene, camera);
  };
  const fit = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    stage.width = w;
    stage.height = h;
    renderer.setPixelRatio(density);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    resize?.(stage);
    if (still) settle();
    else if (!frame) draw(0);
  };
  const size = new ResizeObserver(fit);
  size.observe(canvas);
  const sight = new IntersectionObserver(([entry]) => {
    seen = entry!.isIntersecting;
    run();
    settle();
  }, { rootMargin: "80px" });
  sight.observe(canvas);
  document.addEventListener("visibilitychange", run);

  return {
    ...stage,
    settle,
    dispose() {
      gone = true;
      cancelAnimationFrame(frame);
      size.disconnect();
      sight.disconnect();
      document.removeEventListener("visibilitychange", run);
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        for (const m of [o.material].flat()) m.dispose();
      });
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}
