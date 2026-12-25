/** Portraits of the Byte crew on a clear background. Run `npm run crew` to render them again. */
import * as THREE from "three";
import { light, tone } from "../src/three/kit";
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
