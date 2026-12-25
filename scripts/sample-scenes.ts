/**
 * The stand-in pictures: ten little sets acted out by the Byte crew. They are
 * toys on purpose, so nobody can mistake one for a photograph of a real event.
 * Run `npm run samples` to render them again.
 */
import * as THREE from "three";
import { ball, box, flat, group, hoop, light, mesh, rod, rope, tone, paint, outlined, type V3 } from "../src/three/kit";
import { balloon, bolt, heart, star } from "../src/three/props";
import { create, student, type Look, type Mood, type Toy } from "../src/three/toys";

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setSize(1600, 1000);
document.body.append(renderer.domElement);

const skins = [0xc98a5e, 0x9a5f3c, 0xe0ac80, 0x7d4a2e, 0xb9794f];
const styles: Look["style"][] = ["bob", "tails", "bun", "spiky", "plait"];
const eyeTones = [0x8c52ff, 0xff7a2e, 0x2f8f6b, 0x3d5afe, 0xc23b6e];
const tops = [tone.pink, tone.blue, tone.leaf, tone.red, tone.orange, tone.yellow];
const person = (i: number, more: Partial<Look> = {}) =>
  student({ skin: skins[i % 5]!, hair: [0x2b2350, 0x4a1f2f, 0x1f2447][i % 3]!, tips: [tone.purple, tone.orange, undefined][i % 3], eyes: eyeTones[i % 5]!, style: styles[i % 5]!, top: tops[i % 6]!, trim: tone.cream, trousers: [tone.ink, 0x3a4a8c, tone.purple][i % 3]!, shoes: [tone.yellow, tone.red, 0xffffff][i % 3]!, glasses: i % 4 === 2, ...more });

type Cast = { put: (toy: Toy, mood: Mood, x: number, z?: number, turn?: number, size?: number, look?: number) => void; add: (o: THREE.Object3D, at: V3, size?: number, turn?: V3) => void; scene: THREE.Scene };

function room(scene: THREE.Scene, wall: number, floor: number) {
  scene.background = new THREE.Color(wall);
  const ground = mesh(new THREE.PlaneGeometry(80, 40), new THREE.MeshStandardMaterial({ color: floor, roughness: 0.9 }), [0, 0, 0], [-Math.PI / 2, 0, 0]);
  scene.add(ground);
  const back = mesh(new THREE.PlaneGeometry(80, 40), flat(wall), [0, 10, -7]);
  back.receiveShadow = false;
  scene.add(back);
}
const beam = (x: number, turn: number, color: number) => {
  const m = mesh(new THREE.ConeGeometry(1.9, 9, 40, 1, true), flat(color, { transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }), [x, 4, -3], [0, 0, turn]);
  m.castShadow = m.receiveShadow = false;
  return m;
};
const cloud = () => group(ball(0.7, 0xffffff), ball(0.5, 0xffffff, [0.75, -0.12, 0]), ball(0.52, 0xffffff, [-0.78, -0.12, 0]), ball(0.45, 0xffffff, [0.3, 0.42, -0.1]));
const laptop = (lid: number) => group(box(1, 0.06, 0.7, 0.03, tone.steel), box(1, 0.66, 0.05, 0.03, lid, [0, 0.34, -0.36], [-0.25, 0, 0]));
const bunting = (y: number, z: number) => {
  const flags = Array.from({ length: 22 }, (_, i) => {
    const x = -10.5 + i;
    const f = mesh(new THREE.ConeGeometry(0.34, 0.62, 3), tops[i % 6]!, [x, y - 0.4 + Math.cos(x * 0.9) * 0.22, z], [Math.PI, 0, 0]);
    f.scale.z = 0.1;
    return f;
  });
  return group(...flags, rope(Array.from({ length: 22 }, (_, i): V3 => [-10.5 + i, y + Math.cos((-10.5 + i) * 0.9) * 0.22, z]), 0.025, tone.cream));
};
const confetti = (n: number) => group(...Array.from({ length: n }, (_, i) => box(0.13, 0.2, 0.03, 0.01, flat(tops[i % 6]!), [((i * 0.618) % 1) * 15 - 7.5, 1.2 + ((i * 0.379) % 1) * 5, ((i * 0.727) % 1) * 5 - 3], [i, i * 2, i * 3])));

const sets: Record<string, (c: Cast) => void> = {
  "01": ({ put, add, scene }) => {
    room(scene, 0xffc629, 0xffb01f);
    scene.add(bunting(5.9, -2.5), confetti(70));
    put(create.mike(), "cheer", -3.6, 0, 0.2);
    put(create.bit(), "wave", -1.2, 0.6, 0.05, 1.12);
    put(create.snap(), "cheer", 1.4, 0.2, -0.05, 1.05);
    put(create.watt(), "dance", 3.9, 0, -0.25);
    add(rope([[-9, 1.2, 2.2], [-3, 0.9, 2.4], [0, 1.0, 2.4], [3, 0.9, 2.4], [9, 1.2, 2.2]], 0.13, tone.red), [0, 0, 0]);
  },
  "02": ({ put, add, scene }) => {
    room(scene, 0x2b1463, 0x43208f);
    scene.add(beam(-5, -0.35, tone.pink), beam(-1.5, -0.1, tone.yellow), beam(2, 0.12, 0x35c7ff), beam(5.4, 0.36, tone.red), confetti(50));
    put(person(0), "dance", -3.4, 0.2, 0.25);
    put(person(3, { top: tone.yellow }), "cheer", -0.9, 0.9, 0.05, 1.12);
    put(person(1), "dance", 1.7, 0.4, -0.1);
    put(person(4), "twirl", 4.1, -0.3, -0.3);
    add(star(), [-5.4, 4.2, -2], 0.6, [0, 0.3, 0.2]);
    add(star(tone.pink), [5.8, 4.7, -2], 0.45, [0, -0.3, -0.3]);
  },
  "03": ({ put, add, scene }) => {
    room(scene, 0x7fd0ff, 0x49b86c);
    add(cloud(), [-4.8, 5, -5], 1.2);
    add(cloud(), [4.6, 5.6, -5], 0.9);
    const cup = group(mesh(new THREE.LatheGeometry([[0.1, 0], [0.55, 0], [0.5, 0.14], [0.14, 0.3], [0.14, 0.62], [0.62, 1.05], [0.72, 1.9], [0.64, 1.9]].map(([x, y]) => new THREE.Vector2(x, y)), 40), paint(tone.yellow, { side: THREE.DoubleSide })), hoop(0.36, 0.08, tone.yellow, [0.8, 1.45, 0]), hoop(0.36, 0.08, tone.yellow, [-0.8, 1.45, 0]));
    add(cup, [0, 2.9, 0.75], 0.75);
    put(person(3, { top: tone.red }), "cheer", -0.75, 0.3, 0.2, 1.05);
    put(person(2), "cheer", 0.85, 0.3, -0.2, 1.05);
    put(person(0), "wave", -3.3, 0.4, 0.4);
    put(person(1), "cheer", 3.4, 0.4, -0.4);
    scene.add(confetti(60));
  },
  "04": ({ put, add, scene }) => {
    room(scene, 0x8fd8ff, 0xffe2a8);
    [[-6, 4.4], [-4.6, 5.4], [-2.6, 4.9], [2.8, 5], [4.6, 5.5], [6.1, 4.3]].forEach(([x, y], i) => add(balloon([0xff8a1f, 0xffffff, 0x1f9d55][i % 3]!), [x!, y!, -2.2], 0.72));
    add(cloud(), [0, 6, -6], 1.3);
    put(person(4, { top: 0xffffff, trim: tone.orange }), "wave", -2.9, 0.3, 0.2);
    put(person(3, { top: tone.orange }), "cheer", -0.6, 0.7, 0, 1.1);
    put(person(0, { top: 0xffffff, trim: 0x1f9d55 }), "cheer", 1.8, 0.4, -0.1);
    put(person(1, { top: 0x1f9d55 }), "wave", 4.1, 0, -0.35);
  },
  "05": ({ put, add, scene }) => {
    room(scene, 0xff8fbe, 0xff74ab);
    const lens = group(hoop(1.1, 0.16, tone.purple), mesh(new THREE.CircleGeometry(1.05, 40), flat(0xffffff, { transparent: true, opacity: 0.35 })), rod(0.16, 0.2, 1.9, tone.yellow, [0.98, -1.55, 0], [0, 0, 0.56]));
    add(lens, [0.7, 3.75, 0.4], 0.8, [0, 0, 0.1]);
    put(person(1, { glasses: true }), "point", -0.9, 0.3, 0.3, 1.1);
    put(person(2), "cheer", 2.9, 0.2, -0.3);
    put(person(4), "point", -3.6, 0, 0.5);
    for (let i = 0; i < 7; i++) add(group(ball(0.24, flat(tone.purple), [0, 0, 0], [0.6, 0.02, 1])), [-6 + i * 1.7, 0.03, 2.4 + (i % 2) * 0.55], 1.2, [0, 1.3, 0]);
    add(bolt(), [5.2, 4.2, -2], 0.85, [0, -0.3, -0.2]);
    add(star(), [-5.4, 4.4, -2], 0.6, [0, 0.3, 0.2]);
  },
  "06": ({ put, add, scene }) => {
    room(scene, 0x3d8bff, 0x2f6bff);
    add(rod(1.5, 1.7, 0.7, tone.yellow), [0, 0.35, 0]);
    const w = create.watt();
    put(w, "cheer", 0, 0, 0, 1.45);
    w.root.position.y = 0.72;
    for (let i = 0; i < 9; i++) add(box(0.18, 0.95, 0.12, 0.05, flat(tone.yellow)), [Math.sin((i - 4) * 0.4) * 3.6, 2.9 + Math.cos((i - 4) * 0.4) * 2.9, -3], 1, [0, 0, -(i - 4) * 0.4]);
    put(person(2), "cheer", -3.7, 0.4, 0.45);
    put(person(3, { top: tone.orange }), "point", 3.7, 0.4, -0.45);
  },
  "07": ({ put, add, scene }) => {
    room(scene, 0x4a0f3a, 0x7a1a4d);
    scene.add(beam(-4.4, -0.42, tone.orange), beam(0, 0, 0xfff0b0), beam(4.4, 0.42, tone.pink));
    add(rod(3.1, 3.2, 0.55, tone.purple), [0, 0.27, -0.6]);
    const m = create.mike();
    put(m, "sing", 0, -0.5, 0.1, 1.3);
    m.root.position.y = 0.55;
    for (let i = 0; i < 7; i++) {
      const p = person(i);
      put(p, "cheer", -5.4 + i * 1.8, 4 + (i % 2) * 0.4, Math.PI, 0.9);
      p.root.position.y = -1.7;
    }
    add(heart(), [-3.4, 4.6, -1], 0.42, [0, 0.3, 0.25]);
    add(heart(tone.red), [3.5, 4.2, -1], 0.36, [0, -0.3, -0.2]);
  },
  "08": ({ put, add, scene }) => {
    room(scene, 0xbfe6ff, 0xe6d9ff);
    add(cloud(), [-3.6, 5, -3], 1.5);
    add(cloud(), [2.6, 5.4, -3.4], 1.9);
    add(cloud(), [6.4, 4, -3], 1);
    for (const [i, x] of [-3.6, 2.6, 6.4].entries()) add(rope([[0, 0, 0], [0.25, -1.1, 0], [-0.2, -2.3, 0]], 0.05, tops[i]!), [x, 4.4 - i * 0.3, -3]);
    [-2.6, 0, 2.6].forEach((x, i) => {
      add(box(1.9, 1.05, 0.9, 0.12, [tone.orange, tone.purple, tone.blue][i]!), [x, 0.52, 1.5]);
      add(laptop(tone.ink), [x, 1.09, 1.55], 1, [0, Math.PI, 0]);
      put(person(i + 1), i === 1 ? "cheer" : "hold", x, 0.1, 0, 1.08);
    });
    put(create.snap(), "photo", 5, 1.2, -0.7, 0.8);
  },
  "09": ({ put, add, scene }) => {
    room(scene, 0xffd9a0, 0xff9a4a);
    const petals = [tone.yellow, tone.red, tone.pink, 0xffffff, tone.purple, tone.orange];
    const stack = new THREE.Group();
    for (let ring = 0; ring < 8; ring++) {
      const r = 1.35 - ring * 0.155;
      const n = Math.max(5, Math.round(r * 15));
      for (let i = 0; i < n; i++) stack.add(ball(0.17, petals[ring % 6]!, [Math.sin((i / n) * 6.283) * r, 0.2 + ring * 0.29, Math.cos((i / n) * 6.283) * r], [1, 0.8, 1]));
      stack.add(rod(r, r + 0.05, 0.29, tone.leaf, [0, 0.2 + ring * 0.29, 0]));
    }
    stack.add(ball(0.24, tone.yellow, [0, 2.6, 0]));
    add(stack, [0, 0, 0.6], 1.1);
    put(person(4, { top: tone.pink, trousers: tone.leaf }), "dance", -2.9, 0.8, 0.5);
    put(person(2, { top: tone.purple, trousers: tone.yellow }), "dance", 2.9, 0.8, -0.5);
    put(person(0, { top: tone.red, trousers: tone.orange }), "cheer", -1.5, -1.9, 0.2);
    put(person(4, { top: tone.leaf, trousers: tone.red, skin: skins[1]! }), "cheer", 1.5, -1.9, -0.2);
    put(person(2, { top: tone.yellow, trousers: tone.purple, skin: skins[3]! }), "dance", -5.1, -0.8, 0.6);
    put(person(0, { top: tone.blue, trousers: tone.pink, skin: skins[2]! }), "dance", 5.1, -0.8, -0.6);
    scene.add(bunting(6, -3));
  },
  "10": ({ put, add, scene }) => {
    room(scene, 0x6a2bd0, 0x4c1ba0);
    add(box(6.4, 3.7, 0.2, 0.16, tone.cream), [1, 3.5, -2.5]);
    [0.7, 1.2, 0.95, 1.7, 2.2].forEach((h, i) => add(box(0.62, h, 0.12, 0.06, tops[i]!), [-0.9 + i * 0.95, 2.15 + h / 2, -2.34]));
    add(box(1.25, 1.35, 0.8, 0.12, tone.orange), [-3.6, 0.68, 0.9]);
    put(person(2, { top: 0xffffff, trim: tone.red }), "point", -3.6, 0, 0.35, 1.12);
    put(person(3, { top: tone.yellow }), "photo", 2.6, 1.6, -2.4);
    for (let i = 0; i < 5; i++) {
      const p = person(i + 1);
      put(p, "idle", -2.4 + i * 1.75, 4.3, Math.PI, 0.9);
      p.root.position.y = -1.9;
    }
  },
};

const view = new THREE.PerspectiveCamera(30, 1.6, 0.1, 100);
view.position.set(0, 3.1, 12.6);
view.lookAt(0, 2.55, 0);

(window as unknown as { shoot: (id: string) => string }).shoot = (id) => {
  const scene = new THREE.Scene();
  light(scene, renderer, true);
  sets[id]!({
    scene,
    put(toy, mood, x, z = 0, turn = 0, size = 1, look = 0) {
      toy.set(mood);
      toy.look.x = look;
      const start = 1 + Math.abs(x) * 0.7;
      for (let i = 0; i < 40; i++) toy.update(0.04, start + i * 0.04);
      toy.root.position.set(x, 0, z);
      toy.root.rotation.y = mood === "twirl" ? 0 : turn;
      toy.root.scale.setScalar(size);
      scene.add(toy.root);
    },
    add(o, at, size = 1, turn = [0, 0, 0]) {
      o.position.set(...at);
      o.rotation.set(...turn);
      o.scale.setScalar(size);
      scene.add(outlined(o));
    },
  });
  renderer.render(scene, view);
  return renderer.domElement.toDataURL("image/webp", 0.86);
};

/** Single figures on a clear background, for the paper campus and the smaller pages. */
const cutouts: Record<string, () => [Toy, Mood, number]> = {
  bit: () => [create.bit(), "wave", 0.15],
  snap: () => [create.snap(), "cheer", -0.2],
  mike: () => [create.mike(), "sing", 0.2],
  watt: () => [create.watt(), "dance", -0.1],
  friend: () => [person(4), "dance", 0.3],
  dancer: () => [person(1), "cheer", -0.3],
};
(window as unknown as { cut: (id: string) => string }).cut = (id) => {
  const scene = new THREE.Scene();
  light(scene, renderer);
  const [toy, mood, turn] = cutouts[id]!();
  toy.set(mood);
  for (let i = 0; i < 40; i++) toy.update(0.04, 1 + i * 0.04);
  toy.root.rotation.y = turn;
  scene.add(toy.root);
  const lens = new THREE.PerspectiveCamera(27, 1.6, 0.1, 50);
  lens.position.set(0, 1.9, 9.4);
  lens.lookAt(0, 1.78, 0);
  renderer.render(scene, lens);
  return renderer.domElement.toDataURL("image/png");
};
document.title = "ready";
