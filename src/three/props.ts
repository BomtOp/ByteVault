import * as THREE from "three";
import { ball, box, flat, group, hoop, mesh, puffed, rod, rope, tone, vinyl } from "./kit";

/** Club kit, each about two units tall and centred, ready to float, be thrown or be held. */
const glass = () => vinyl(0x232a4d, { roughness: 0.06, clearcoat: 1 });
const metal = () => vinyl(tone.steel, { roughness: 0.25, metalness: 0.6 });

export function camera(color = tone.red) {
  return group(
    box(2.1, 1.35, 0.7, 0.22, color),
    box(2.14, 0.5, 0.74, 0.16, tone.ink, [0, -0.12, 0]),
    box(0.75, 0.34, 0.56, 0.1, metal(), [0, 0.76, 0]),
    rod(0.17, 0.17, 0.16, tone.yellow, [-0.72, 0.74, 0]),
    rod(0.55, 0.58, 0.34, metal(), [0, -0.05, 0.42], [Math.PI / 2, 0, 0]),
    rod(0.45, 0.45, 0.4, tone.ink, [0, -0.05, 0.46], [Math.PI / 2, 0, 0]),
    mesh(new THREE.SphereGeometry(0.4, 32, 16, 0, Math.PI * 2, 0, 0.9), glass(), [0, -0.05, 0.42], [Math.PI / 2, 0, 0]),
    ball(0.06, flat(0xffffff), [-0.14, 0.1, 0.78]),
    box(0.32, 0.18, 0.05, 0.03, tone.cream, [-0.76, 0.42, 0.35]),
  );
}

export function clapper() {
  const stripes = (bar: THREE.Group, from: number) => {
    for (let i = 0; i < 4; i++) bar.add(box(0.2, 0.33, 0.22, 0.02, tone.cream, [from + i * 0.5, 0, 0], [0, 0, -0.45]));
    return bar;
  };
  const arm = stripes(group(box(2.1, 0.32, 0.2, 0.05, tone.ink, [0.95, 0, 0])), 0.2);
  arm.position.set(-0.97, 0.62, 0);
  arm.rotation.z = 0.35;
  arm.name = "hinge";
  const bar = stripes(group(box(2.1, 0.32, 0.2, 0.05, tone.ink)), -0.72);
  bar.position.y = 0.36;
  const play = new THREE.Shape([new THREE.Vector2(-0.22, 0.3), new THREE.Vector2(0.32, 0), new THREE.Vector2(-0.22, -0.3)]);
  const mark = puffed(play, 0.05, tone.yellow, 0.04);
  mark.position.set(0, -0.4, 0.12);
  return group(box(2.1, 1.25, 0.18, 0.09, tone.ink, [0, -0.35, 0]), bar, arm, mark);
}

export function star(color = tone.yellow) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.5 : 1;
    const a = (i / 10) * Math.PI * 2;
    s[i ? "lineTo" : "moveTo"](Math.sin(a) * r, Math.cos(a) * r);
  }
  return group(puffed(s, 0.2, color, 0.15));
}

export function heart(color = tone.pink) {
  const s = new THREE.Shape();
  s.moveTo(0, -0.95);
  s.bezierCurveTo(-0.35, -0.6, -1.05, -0.2, -1.05, 0.35);
  s.bezierCurveTo(-1.05, 0.95, -0.3, 1.05, 0, 0.5);
  s.bezierCurveTo(0.3, 1.05, 1.05, 0.95, 1.05, 0.35);
  s.bezierCurveTo(1.05, -0.2, 0.35, -0.6, 0, -0.95);
  return group(puffed(s, 0.25, color, 0.18));
}

export function bolt(color = tone.yellow) {
  const s = new THREE.Shape(([[0.25, 1], [-0.6, -0.12], [-0.05, -0.12], [-0.28, -1], [0.62, 0.22], [0.08, 0.22], [0.25, 1]] as const).map(([x, y]) => new THREE.Vector2(x, y)));
  return group(puffed(s, 0.22, color, 0.12));
}

/** A film canister with its leader pulled out. */
export function film() {
  const strip = new THREE.Shape();
  strip.moveTo(0, -0.62).lineTo(1.35, -0.62).lineTo(1.35, 0.62).lineTo(0, 0.62);
  const leader = mesh(new THREE.ExtrudeGeometry(strip, { depth: 0.04, bevelEnabled: false }), tone.ink, [0.1, 0, 0.42]);
  const holes = Array.from({ length: 10 }, (_, i) => box(0.12, 0.13, 0.06, 0.02, tone.cream, [0.42 + (i % 5) * 0.23, i < 5 ? 0.49 : -0.49, 0.445]));
  const o = group(
    rod(0.62, 0.62, 1.4, tone.yellow, [-0.2, 0, 0]), rod(0.63, 0.63, 0.42, tone.purple, [-0.2, 0, 0]),
    rod(0.7, 0.7, 0.14, tone.ink, [-0.2, 0.74, 0]), rod(0.7, 0.7, 0.14, tone.ink, [-0.2, -0.74, 0]), rod(0.2, 0.2, 0.3, metal(), [-0.2, 0.92, 0]),
    leader, ...holes,
  );
  return group(o);
}

export function polaroid(color = tone.blue) {
  return group(
    box(1.7, 2, 0.1, 0.05, 0xffffff), box(1.4, 1.3, 0.04, 0.02, color, [0, 0.18, 0.05]),
    ball(0.3, tone.yellow, [0.3, 0.42, 0.07], [1, 1, 0.12]), ball(0.52, tone.leaf, [-0.24, -0.38, 0.05], [1.2, 0.55, 0.1]),
  );
}

export function headphones() {
  return group(
    hoop(0.82, 0.1, tone.purple, [0, 0, 0], [0, 0, 0], Math.PI),
    ...[-1, 1].flatMap((s) => [ball(0.42, tone.yellow, [s * 0.84, -0.14, 0], [0.5, 1, 0.9]), ball(0.34, tone.ink, [s * 0.68, -0.14, 0], [0.5, 1, 0.9])]),
  );
}

export function balloon(color = tone.red) {
  return group(ball(0.8, color, [0, 0.4, 0], [1, 1.16, 1]), mesh(new THREE.ConeGeometry(0.13, 0.16, 16), color, [0, -0.58, 0]), rope([[0, -0.6, 0], [0.1, -1, 0], [-0.08, -1.4, 0], [0.04, -1.8, 0]], 0.018, tone.cream));
}

export const props = { camera, clapper, star, heart, bolt, film, polaroid, headphones, balloon };
export type PropName = keyof typeof props;
