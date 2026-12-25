import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

/** Sampled from the Byte Club logo, plus the ink and cream the page uses. */
export const tone = {
  ink: 0x1b1830,
  cream: 0xfff3e0,
  red: 0xff4438,
  orange: 0xff914d,
  yellow: 0xffc857,
  pink: 0xffa3d7,
  purple: 0x8c52ff,
  blue: 0x3d5afe,
  steel: 0xd8d5e2,
  leaf: 0x2fa866,
};

export type V3 = [number, number, number];
type Paint = THREE.Material | number;

/** Three flat steps from shade to light, as on an animation cel. */
let steps: THREE.DataTexture | undefined;
const cel = () => {
  if (!steps) {
    steps = new THREE.DataTexture(new Uint8Array([168, 168, 226, 255, 255]), 5, 1, THREE.RedFormat);
    steps.minFilter = steps.magFilter = THREE.NearestFilter;
    steps.needsUpdate = true;
  }
  return steps;
};
export const paint = (color: number, more: THREE.MeshToonMaterialParameters = {}) => new THREE.MeshToonMaterial({ color, gradientMap: cel(), ...more });

/** The ink line: a slightly larger copy of the shape, seen only from behind. */
const ink = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  uniforms: { color: { value: new THREE.Color(0x1b1830) }, thick: { value: 0.026 } },
  vertexShader: `uniform float thick;
    void main() {
      vec4 at = modelViewMatrix * vec4(position, 1.0);
      float size = pow(abs(determinant(mat3(modelMatrix))), 1.0 / 3.0);
      at.xyz += normalize(normalMatrix * normal) * thick * size;
      gl_Position = projectionMatrix * at;
    }`,
  fragmentShader: `uniform vec3 color;
    void main() {
      gl_FragColor = vec4(color, 1.0);
      #include <colorspace_fragment>
    }`,
});
export function outlined<T extends THREE.Object3D>(root: T): T {
  const solid: THREE.Mesh[] = [];
  root.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshToonMaterial && !o.material.transparent) solid.push(o);
  });
  for (const m of solid) {
    const line = new THREE.Mesh(m.geometry, ink);
    line.raycast = () => undefined;
    m.add(line);
  }
  return root;
}

export const flat = (color: number, more: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ color, ...more });

export function mesh(geometry: THREE.BufferGeometry, color: Paint, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0]) {
  const m = new THREE.Mesh(geometry, typeof color === "number" ? paint(color) : color);
  m.position.set(...at);
  m.rotation.set(...turn);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export const ball = (r: number, color: Paint, at?: V3, stretch: V3 = [1, 1, 1]) => {
  const m = mesh(new THREE.SphereGeometry(r, 32, 24), color, at);
  m.scale.set(...stretch);
  return m;
};
export const box = (w: number, h: number, d: number, r: number, color: Paint, at?: V3, turn?: V3) =>
  mesh(new RoundedBoxGeometry(w, h, d, 5, r), color, at, turn);
export const rod = (top: number, bottom: number, h: number, color: Paint, at?: V3, turn?: V3) =>
  mesh(new THREE.CylinderGeometry(top, bottom, h, 36), color, at, turn);
export const pill = (r: number, h: number, color: Paint, at?: V3, turn?: V3) =>
  mesh(new THREE.CapsuleGeometry(r, h, 8, 20), color, at, turn);
export const hoop = (r: number, thick: number, color: Paint, at?: V3, turn?: V3, arc = Math.PI * 2) =>
  mesh(new THREE.TorusGeometry(r, thick, 12, 48, arc), color, at, turn);
export const turned = (outline: [number, number][], color: Paint) =>
  mesh(new THREE.LatheGeometry(new THREE.SplineCurve(outline.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(40), 48), color);
export const rope = (points: V3[], thick: number, color: Paint) =>
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 40, thick, 10), color);
export const group = (...children: THREE.Object3D[]) => new THREE.Group().add(...children);

/** A lock of hair: thick at the root, bent along three points, drawn out to a tip. */
export function lock(from: V3, via: V3, to: V3, thick: number, color: Paint, flatness = 0.55) {
  const path = new THREE.QuadraticBezierCurve3(new THREE.Vector3(...from), new THREE.Vector3(...via), new THREE.Vector3(...to));
  const [along, around] = [14, 10];
  const g = new THREE.TubeGeometry(path, along, thick, around);
  const p = g.attributes.position!;
  const v = new THREE.Vector3();
  const out = new THREE.Vector3();
  for (let i = 0; i <= along; i++) {
    const t = i / along;
    const c = path.getPoint(t);
    const wide = Math.max(0.02, Math.min(1, 0.55 + t * 1.8) * (1 - t ** 2.2));
    out.copy(c).normalize();
    for (let j = 0; j <= around; j++) {
      const n = i * (around + 1) + j;
      v.fromBufferAttribute(p, n).sub(c).multiplyScalar(wide);
      v.addScaledVector(out, -v.dot(out) * (1 - flatness));
      p.setXYZ(n, c.x + v.x, c.y + v.y, c.z + v.z);
    }
  }
  g.computeVertexNormals();
  return mesh(g, color);
}

/** A cut-out with soft, puffed edges. Outlines are drawn on a board two units wide. */
export function puffed(shape: THREE.Shape, depth: number, color: Paint, bevel = 0.12) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 6, curveSegments: 24 });
  g.center();
  return mesh(g, color);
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

/** Flat, warm light shared by the live scenes and the script that renders the stand-in pictures. */
export function light(scene: THREE.Scene, renderer: THREE.WebGLRenderer, shadows = false) {
  const key = new THREE.DirectionalLight(0xfff4e6, 2.3);
  key.position.set(-4, 7, 8);
  scene.add(key, new THREE.HemisphereLight(0xffffff, 0xf0c8ff, 1.05));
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

const LEAST = 0.6; // lowest pixel density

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
  let cost = 0.016;
  let drawn = 0;
  let rest = 0;
  let density = Math.min(window.devicePixelRatio || 1, 1.75);

  const draw = (dt: number) => {
    tick(dt, time, stage);
    renderer.render(scene, camera);
  };
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    if (drawn) {
      // The wait for this frame is what the last drawing cost the page.
      const wait = (now - drawn) / 1000;
      drawn = 0;
      if (wait < 1) cost = THREE.MathUtils.lerp(cost, wait, 0.3);
      // A device that keeps missing frames first gets fewer pixels...
      late = cost > 0.03 ? late + wait : 0;
      if (late > 0.8 && density > LEAST) {
        density = Math.max(LEAST, density * 0.65);
        late = 0;
        fit();
      }
      // ...and if that isn't enough, fewer drawings, so scrolling and buttons keep working.
      rest = density <= LEAST && cost > 0.045 ? now + Math.min(0.4, cost * 2.5) * 1000 : 0;
    }
    if (now < rest) return;
    const gap = (now - last) / 1000;
    last = drawn = now;
    time += Math.min(0.25, gap);
    draw(Math.min(0.09, gap));
  };
  const run = () => {
    const go = seen && !document.hidden && !still && !gone;
    if (go && !frame) {
      last = performance.now();
      drawn = 0;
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
        if (!(o instanceof THREE.Mesh) || o.material === ink) return;
        o.geometry.dispose();
        for (const m of [o.material].flat()) m.dispose();
      });
      renderer.dispose();
    },
  };
}
