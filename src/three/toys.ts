import * as THREE from "three";
import { ball, box, damp, flat, group, hoop, mesh, pill, rod, rope, smooth, tone, turned, vinyl, type V3 } from "./kit";
import { camera } from "./props";

/**
 * The Byte crew. Snap, Mike and Watt are the camera, the crowned microphone and
 * the bulb from the club's own logo; Bit is the student holding it all together.
 * Everything is built here from simple shapes, so there is no model to download.
 */
export type Mood = "idle" | "wave" | "photo" | "dance" | "cheer" | "sing" | "twirl" | "point" | "hold";
export type Member = "bit" | "snap" | "mike" | "watt";
export const members: Member[] = ["bit", "snap", "mike", "watt"];

/** Shoulder and elbow turns. x swings forward (negative is up), z lifts out to the side. */
type Pose = { armL: V3; elbowL: V3; armR: V3; elbowR: V3; kickL: number; kickR: number; lean: number; bob: number; tilt: number; smile: number; sway: number; spin: number };
const rest: Pose = { armL: [0.05, 0, 0.35], elbowL: [-0.35, 0, 0], armR: [0.05, 0, -0.35], elbowR: [-0.35, 0, 0], kickL: 0, kickR: 0, lean: 0, bob: 0, tilt: 0, smile: 0.5, sway: 0, spin: 0 };

function pose(mood: Mood, t: number): Pose {
  switch (mood) {
    case "wave":
      return { ...rest, armR: [-0.3, 0, -2.2], elbowR: [0, 0, -0.45 + Math.sin(t * 9) * 0.45], lean: 0.05, tilt: 0.12, bob: Math.sin(t * 4.5) * 0.02, smile: 1 };
    case "photo":
      return { ...rest, armL: [-1.75, 0, -0.05], elbowL: [-0.75, 0, -0.42], armR: [-1.75, 0, 0.05], elbowR: [-0.75, 0, 0.42], tilt: Math.sin(t * 1.6) * 0.09, lean: Math.sin(t * 1.6) * 0.06, kickR: 0.3, smile: 0.9 };
    case "dance": {
      const beat = t * 6.2;
      const side = Math.sin(beat / 2);
      const l = smooth(side, -0.6, 0.6);
      return {
        ...rest, armL: [-0.4, 0, 0.8 + l * 1.5], elbowL: [0, 0, 1.1 - l * 0.7], armR: [-0.4, 0, -0.8 - (1 - l) * 1.5], elbowR: [0, 0, -1.1 + (1 - l) * 0.7],
        kickL: Math.max(0, side) * -0.7, kickR: Math.max(0, -side) * -0.7, lean: side * 0.14, tilt: -side * 0.18, bob: Math.abs(Math.sin(beat)) * 0.12, smile: 1, sway: side * 0.35,
      };
    }
    case "cheer": {
      const up = Math.abs(Math.sin(t * 5.5));
      return { ...rest, armL: [-0.3, 0, 2.5], elbowL: [0, 0, 0.3 - up * 0.3], armR: [-0.3, 0, -2.5], elbowR: [0, 0, -0.3 + up * 0.3], kickL: up * 0.5, kickR: -up * 0.5, bob: up * 0.3, smile: 1 };
    }
    case "sing":
      return { ...rest, armL: [-0.7, 0, 1.5 + Math.sin(t * 3) * 0.2], elbowL: [0, 0, 0.6], armR: [-1.5, 0, 0.1], elbowR: [-1.2, 0, 0.35], lean: Math.sin(t * 3) * 0.08, tilt: Math.sin(t * 3) * -0.12, bob: Math.abs(Math.sin(t * 3)) * 0.05, smile: 0.75 + Math.sin(t * 11) * 0.4 };
    case "twirl":
      return { ...rest, armL: [-0.1, 0, 1.7], elbowL: [0, 0, 0.3], armR: [-0.1, 0, -1.7], elbowR: [0, 0, -0.3], kickR: 0.5, bob: 0.05, spin: 8, smile: 1 };
    case "point":
      return { ...rest, armR: [-0.35, 0, -1.65], elbowR: [0, 0, -0.1 + Math.sin(t * 5) * 0.06], armL: [0.1, 0, 0.75], elbowL: [0, 0, -1.6], lean: 0.08, tilt: 0.1, smile: 0.9 };
    case "hold":
      return { ...rest, armL: [-1.25, 0, -0.1], elbowL: [-0.45, 0, -0.25], armR: [-1.25, 0, 0.1], elbowR: [-0.45, 0, 0.25], tilt: Math.sin(t * 2) * 0.06, smile: 1 };
    default:
      return { ...rest, armL: [0.05, 0, 0.35 + Math.sin(t * 1.7) * 0.05], armR: [0.05, 0, -0.35 - Math.sin(t * 1.7) * 0.05], bob: Math.sin(t * 1.7) * 0.015, tilt: Math.sin(t * 0.8) * 0.05 };
  }
}

/** Puts something on a round face, turned to follow the curve. */
function onFace(o: THREE.Object3D, across: number, up: number, r: number) {
  o.position.set(Math.sin(across) * Math.cos(up) * r, Math.sin(up) * r, Math.cos(across) * Math.cos(up) * r);
  o.rotation.set(-up, across, 0, "YXZ");
  return o;
}

type Eye = { lid: THREE.Object3D; look: THREE.Object3D; reach: number; shut: number };

function eye(size = 1, white = false): { o: THREE.Group; eye: Eye } {
  const pupil = ball(0.1, vinyl(tone.ink, { roughness: 0.15, clearcoat: 1 }), [0, 0, white ? 0.045 : 0], [0.86, 1.2, 0.34]);
  const look = group(pupil, ball(0.034, flat(0xffffff), [-0.028, 0.05, white ? 0.085 : 0.034]), ball(0.016, flat(0xffffff), [0.032, -0.045, white ? 0.085 : 0.034]));
  const lid = group(look);
  if (white) lid.add(ball(0.17, vinyl(0xffffff, { roughness: 0.2 }), [0, 0, 0], [0.92, 1.12, 0.3]));
  lid.scale.setScalar(size);
  return { o: group(lid), eye: { lid, look, reach: white ? 0.05 : 0.022, shut: size } };
}

function smile(size = 1) {
  const lips = new THREE.Shape();
  lips.moveTo(-0.15, 0.04).quadraticCurveTo(0, 0, 0.15, 0.04);
  lips.bezierCurveTo(0.13, -0.11, 0.06, -0.145, 0, -0.145);
  lips.bezierCurveTo(-0.06, -0.145, -0.13, -0.11, -0.15, 0.04);
  const tongue = new THREE.Shape();
  tongue.moveTo(-0.085, -0.095).quadraticCurveTo(0, -0.03, 0.085, -0.095).quadraticCurveTo(0, -0.17, -0.085, -0.095);
  const bend = (shape: THREE.Shape, lift: number) => {
    const g = new THREE.ShapeGeometry(shape, 12);
    const p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) p.setZ(i, lift - p.getX(i) ** 2 * 0.6);
    return g;
  };
  const o = group(mesh(bend(lips, 0), flat(0x6e1330)), mesh(bend(tongue, 0.006), flat(0xff6f86)));
  o.children.forEach((c) => (c.castShadow = c.receiveShadow = false));
  const m = group(o);
  o.scale.setScalar(size);
  return m;
}

const blush = () => {
  const m = mesh(new THREE.CircleGeometry(0.095, 24), flat(0xff5a5f, { transparent: true, opacity: 0.4, depthWrite: false }));
  m.castShadow = m.receiveShadow = false;
  return m;
};

function arm(side: 1 | -1, at: V3, sleeve: number, fore: number, hand: number, long = 0.34, thick = 0.1) {
  const lower = group(
    pill(thick * 0.86, long * 0.72, fore, [0, -long * 0.48, 0]),
    ball(thick * 1.2, hand, [0, -long * 1.14, 0], [0.9, 1.05, 0.78]),
    pill(thick * 0.36, thick * 0.6, hand, [-side * thick * 0.95, -long * 1.08, 0.04], [0, 0, -side * 0.7]),
  );
  lower.position.y = -long;
  const upper = group(pill(thick, long * 0.72, sleeve, [0, -long * 0.5, 0]), ball(thick * 1.02, sleeve), lower);
  upper.position.set(...at);
  return { upper, lower };
}

function leg(side: 1 | -1, hip: V3, trouser: number, shoe: number, thick = 0.13) {
  const long = hip[1] - 0.14;
  const o = group(
    rod(thick, thick * 1.08, long, trouser, [0, -long / 2, 0]), ball(thick, trouser),
    ball(0.19, shoe, [side * 0.02, -long - 0.03, 0.09], [0.82, 0.62, 1.32]),
    box(0.32, 0.07, 0.52, 0.035, tone.cream, [side * 0.02, -long - 0.115, 0.09]),
  );
  o.position.set(...hip);
  return o;
}

type Parts = {
  /** Holds arms and head; leans as one piece. */
  torso: THREE.Group;
  head: THREE.Object3D;
  arms: [ReturnType<typeof arm>, ReturnType<typeof arm>];
  legs: [THREE.Group, THREE.Group];
  eyes: Eye[];
  mouth: THREE.Object3D;
  extra?: (now: Pose, mood: Mood, dt: number, time: number, look: { x: number; y: number }, shut: number) => void;
  height: number;
};

function bring({ torso, head, arms, legs, eyes, mouth, extra, height }: Parts) {
  const body = group(torso, ...legs);
  const root = group(body);
  const now = structuredClone(rest);
  const look = { x: 0, y: 0 };
  const base = head.rotation.clone();
  const [armL, armR] = arms;
  const mix = (a: V3, b: V3, k: number, dt: number) => a.forEach((_, i) => (a[i] = damp(a[i]!, b[i]!, k, dt)));
  let mood: Mood = "idle";
  let since = 0;
  let blink = 1 + height;
  let spin = 0;
  let turn = 0;
  let hop = 0;
  let speed = 0;

  return {
    root,
    look,
    head,
    torso,
    height,
    get mood() {
      return mood;
    },
    set(next: Mood) {
      if (next !== mood) since = 0;
      mood = next;
    },
    hop(power = 4) {
      if (hop < 0.02) speed = power;
    },
    update(dt: number, time: number) {
      since += dt;
      const want = pose(mood, mood === "idle" ? time + height * 3 : since);
      const k = mood === "dance" || mood === "cheer" ? 14 : 9;
      mix(now.armL, want.armL, k, dt);
      mix(now.armR, want.armR, k, dt);
      mix(now.elbowL, want.elbowL, k, dt);
      mix(now.elbowR, want.elbowR, k, dt);
      for (const key of ["kickL", "kickR", "lean", "tilt", "bob", "smile", "sway"] as const) now[key] = damp(now[key], want[key], 12, dt);
      armL.upper.rotation.set(...now.armL);
      armR.upper.rotation.set(...now.armR);
      armL.lower.rotation.set(...now.elbowL);
      armR.lower.rotation.set(...now.elbowR);

      speed -= 15 * dt;
      hop = Math.max(0, hop + speed * dt);
      const landed = hop === 0 && speed < -1;
      if (hop === 0) speed = landed ? 0 : Math.max(speed, 0);
      const stretch = hop > 0 ? Math.min(0.09, Math.abs(speed) * 0.02) : landed ? -0.14 : 0;
      body.position.y = now.bob + hop;
      body.scale.y = damp(body.scale.y, 1 + stretch, landed ? 60 : 12, dt);
      body.scale.x = body.scale.z = 1 - (body.scale.y - 1) * 0.6;
      legs[0].rotation.x = now.kickL - (hop > 0 ? 0.5 : 0);
      legs[1].rotation.x = now.kickR + (hop > 0 ? 0.5 : 0);

      // A twirl builds and loses speed, then finishes facing the front.
      spin = damp(spin, want.spin, want.spin ? 5 : 3.5, dt);
      turn += spin * dt;
      if (!want.spin && spin < 2.2) turn = damp(turn, Math.ceil(turn / (Math.PI * 2) - 0.12) * Math.PI * 2, 4.5, dt);
      body.rotation.y = turn + now.sway;
      torso.rotation.z = now.lean;

      head.rotation.y = damp(head.rotation.y, base.y + look.x * 0.5, 7, dt);
      head.rotation.x = damp(head.rotation.x, base.x - look.y * 0.28, 7, dt);
      head.rotation.z = now.tilt;

      blink = time === 0 ? 2 : blink - dt;
      if (blink < -0.13) blink = 1.6 + ((time * 7.3 + height) % 1) * 2.8;
      const shut = blink < 0 ? 0.08 : 1;
      for (const e of eyes) {
        e.lid.scale.y = damp(e.lid.scale.y, e.shut * shut, 45, dt);
        e.look.position.set(look.x * e.reach, look.y * e.reach * 0.8, 0);
      }
      mouth.scale.set(0.74 + now.smile * 0.36, 0.42 + now.smile * 0.72, 1);
      extra?.(now, mood, dt, time, look, shut);
    },
  };
}
export type Toy = ReturnType<typeof bring>;

export type Look = { skin: number; hair: number; style: "mop" | "bob" | "bun" | "curls" | "plait"; top: number; trim: number; trousers: number; shoes: number; camera?: boolean; glasses?: boolean };
const bitLook: Look = { skin: 0xc98a5e, hair: 0x2a1a1c, style: "mop", top: tone.yellow, trim: tone.red, trousers: tone.purple, shoes: tone.red, camera: true };

function hair(style: Look["style"], color: number) {
  const m = vinyl(color, { roughness: 0.55, clearcoat: 0.25 });
  const cap = mesh(new THREE.SphereGeometry(0.685, 40, 28, 0, Math.PI * 2, 0, Math.PI * 0.52), m, [0, 0.03, -0.05], [-0.42, 0, 0]);
  const tuft = (x: number, y: number, z: number, turn: number, r = 0.2, long = 1.7) => {
    const t = ball(r, m, [x, y, z], [1, long, 0.62]);
    t.rotation.z = turn;
    t.rotation.x = -0.35;
    return t;
  };
  if (style === "curls")
    return group(cap, ...Array.from({ length: 44 }, (_, i) => {
      const up = 0.1 + ((i * 0.618) % 1) * 1.4;
      const a = i * 2.4;
      const front = Math.cos(a) > 0.35 && up < 0.55;
      return ball(front ? 0.001 : 0.19 + (i % 3) * 0.02, m, [Math.sin(a) * Math.cos(up) * 0.63, Math.sin(up) * 0.64 + 0.03, Math.cos(a) * Math.cos(up) * 0.63 - 0.05]);
    }));
  const fringe = [tuft(-0.4, 0.36, 0.38, 0.95), tuft(-0.16, 0.45, 0.46, 1.15, 0.2, 1.8), tuft(0.12, 0.47, 0.46, 1.35, 0.19, 1.9), tuft(0.38, 0.4, 0.38, -0.75, 0.18)];
  const back = ball(0.64, m, [0, 0.06, -0.16], [1.02, 0.86, 0.9]);
  if (style === "mop")
    return group(cap, back, ...fringe, tuft(-0.62, 0.02, 0.08, 0.08, 0.13), tuft(0.62, 0.02, 0.08, -0.08, 0.13), tuft(-0.1, 0.7, 0.08, 0.7, 0.2, 1.4), tuft(0.14, 0.71, 0.02, -0.5, 0.18, 1.5));
  if (style === "bob") return group(cap, back, ...fringe, ...[-1, 1].map((s) => ball(0.3, m, [s * 0.52, -0.22, -0.04], [0.62, 1.75, 1.1])), ball(0.5, m, [0, -0.3, -0.26], [1.15, 1, 0.75]));
  if (style === "bun") return group(cap, back, ...fringe, ball(0.3, m, [0, 0.82, -0.18]), hoop(0.2, 0.05, tone.pink, [0, 0.63, -0.13], [Math.PI / 2 - 0.2, 0, 0]));
  return group(cap, back, ...fringe, ...Array.from({ length: 6 }, (_, i) => ball(0.2 - i * 0.018, m, [0.42 + Math.sin(i) * 0.03, -0.3 - i * 0.2, 0.05 + i * 0.045])), ball(0.09, tone.red, [0.4, -1.42, 0.3]));
}

export function student(look: Look = bitLook) {
  const skin = vinyl(look.skin, { roughness: 0.52, clearcoat: 0.15 });
  const top = vinyl(look.top, { roughness: 0.6, clearcoat: 0.1 });
  const hoodie = turned([[0, 0.7], [0.36, 0.7], [0.4, 0.78], [0.4, 1.05], [0.37, 1.4], [0.27, 1.62], [0.13, 1.7], [0, 1.7]], top);
  hoodie.scale.z = 0.84;
  const hem = hoop(0.375, 0.05, look.trim, [0, 0.74, 0], [Math.PI / 2, 0, 0]);
  hem.scale.y = 0.84;
  const hood = hoop(0.24, 0.1, top, [0, 1.62, -0.05], [Math.PI / 2 + 0.25, 0, 0]);
  const strings = [-1, 1].map((s) => rope([[s * 0.09, 1.6, 0.25], [s * 0.1, 1.48, 0.315], [s * 0.095, 1.34, 0.335]], 0.016, tone.cream));
  const pocket = box(0.44, 0.24, 0.1, 0.05, top, [0, 0.93, 0.3]);

  const eyes = [-1, 1].map((s) => ({ s, ...eye(1.12) }));
  const brows = [-1, 1].map((s) => onFace(rope([[-s * 0.09, 0.03, 0], [0, 0.045, 0.012], [s * 0.1, -0.015, 0]], 0.021, vinyl(look.hair)), s * 0.36, 0.25, 0.605));
  const mouth = smile(1.05);
  const skull = ball(0.6, skin, [0, 0, 0], [1.02, 0.96, 0.98]);
  const head = group(
    skull, hair(look.style, look.hair), ...eyes.map((e) => onFace(e.o, e.s * 0.35, -0.05, 0.592)), ...brows,
    ...[-1, 1].map((s) => onFace(blush(), s * 0.62, -0.3, 0.608)), onFace(ball(0.045, skin), 0, -0.16, 0.6), onFace(mouth, 0, -0.33, 0.612),
    ...[-1, 1].map((s) => ball(0.11, skin, [s * 0.6, -0.06, 0], [0.6, 1.1, 1])),
  );
  if (look.glasses) head.add(...[-1, 1].map((s) => onFace(hoop(0.165, 0.022, tone.ink), s * 0.35, -0.05, 0.655)), rope([[-0.07, -0.02, 0.655], [0, 0.0, 0.67], [0.07, -0.02, 0.655]], 0.02, tone.ink));
  head.position.y = 2.24;

  const arms = [arm(1, [0.36, 1.46, 0], look.top, look.top, look.skin), arm(-1, [-0.36, 1.46, 0], look.top, look.top, look.skin)] as Parts["arms"];
  const torso = group(hoodie, hem, hood, ...strings, pocket, head, arms[0].upper, arms[1].upper);
  const legs = [leg(1, [0.19, 0.76, 0], look.trousers, look.shoes), leg(-1, [-0.19, 0.76, 0], look.trousers, look.shoes)] as Parts["legs"];

  let extra: Parts["extra"];
  if (look.camera) {
    const cam = camera(tone.red);
    cam.scale.setScalar(0.25);
    const strap = rope([[-0.24, 1.18, 0.42], [-0.29, 1.45, 0.24], [-0.17, 1.66, -0.06], [0, 1.68, -0.18], [0.17, 1.66, -0.06], [0.29, 1.45, 0.24], [0.24, 1.18, 0.42]], 0.025, tone.ink);
    torso.add(cam, strap);
    let up = 0;
    extra = (_, mood, dt) => {
      up = damp(up, mood === "photo" ? 1 : 0, 10, dt);
      cam.position.set(0, 1.13 + up * 0.98, 0.47 + up * 0.43);
      strap.visible = up < 0.35;
    };
  }
  return bring({ torso, head, arms, legs, eyes: eyes.map((e) => e.eye), mouth, extra, height: 3.05 });
}

/** The camera from the logo. Its lens is its eye, and it really does blink. */
function snap() {
  const steel = vinyl(tone.steel, { roughness: 0.25, metalness: 0.55 });
  const look = group(
    ball(0.2, vinyl(tone.ink, { roughness: 0.1, clearcoat: 1 }), [0, 0, 0.34], [1, 1, 0.4]),
    hoop(0.215, 0.03, tone.purple, [0, 0, 0.335]),
    ball(0.062, flat(0xffffff), [-0.07, 0.085, 0.42]), ball(0.03, flat(0xffffff), [0.075, -0.07, 0.42]),
  );
  const lid = mesh(new THREE.SphereGeometry(0.455, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), vinyl(0x2358e0), [0, 0, 0]);
  const socket = group(rod(0.55, 0.58, 0.3, steel, [0, 0, -0.02], [Math.PI / 2, 0, 0]), rod(0.48, 0.48, 0.34, tone.ink, [0, 0, 0], [Math.PI / 2, 0, 0]), ball(0.43, vinyl(0xffffff, { roughness: 0.15 }), [0, 0, 0.05], [1, 1, 0.78]), look, lid);
  socket.position.set(0, 0.1, 0.42);
  const mouth = smile(1.05);
  mouth.position.set(0, -0.53, 0.43);
  const flashLamp = box(0.42, 0.2, 0.08, 0.03, vinyl(0xffffff, { emissive: 0xfff6d8, emissiveIntensity: 0.2 }), [0, 0.98, 0.26]);
  const head = group(
    box(1.75, 1.45, 0.78, 0.26, tone.blue), box(1.78, 0.62, 0.82, 0.18, tone.ink, [0, 0.02, 0]),
    box(0.72, 0.42, 0.52, 0.12, steel, [0, 0.92, 0]), flashLamp,
    rod(0.17, 0.17, 0.2, tone.yellow, [-0.6, 0.8, 0]), rod(0.2, 0.2, 0.16, steel, [0.6, 0.78, 0]),
    socket, mouth, ...[-1, 1].map((s) => {
      const b = blush();
      b.position.set(s * 0.58, -0.48, 0.405);
      return b;
    }),
  );
  head.position.y = 1.42;
  const arms = [arm(1, [0.86, 1.3, 0], tone.ink, tone.ink, tone.cream, 0.32, 0.075), arm(-1, [-0.86, 1.3, 0], tone.ink, tone.ink, tone.cream, 0.32, 0.075)] as Parts["arms"];
  const legs = [leg(1, [0.34, 0.72, 0], tone.ink, tone.yellow, 0.085), leg(-1, [-0.34, 0.72, 0], tone.ink, tone.yellow, 0.085)] as Parts["legs"];
  let closed = 0;
  const lamp = flashLamp.material as THREE.MeshPhysicalMaterial;
  return bring({
    torso: group(head, arms[0].upper, arms[1].upper), head, arms, legs, eyes: [], mouth, height: 2.55,
    extra: (_, mood, dt, time, at, shut) => {
      look.position.set(at.x * 0.11, at.y * 0.09, 0);
      const click = mood === "photo" && time % 1.6 < 0.16;
      closed = damp(closed, shut < 1 || click ? 1 : mood === "photo" ? 0.35 : 0, 38, dt);
      lid.rotation.x = -0.75 + closed * 2.2;
      lamp.emissiveIntensity = damp(lamp.emissiveIntensity, click ? 9 : 0.2, 30, dt);
    },
  });
}

/** The crowned microphone from the logo. */
function mike() {
  const gold = vinyl(tone.yellow, { roughness: 0.2, metalness: 0.35 });
  const mesh3 = vinyl(0x35304f, { roughness: 0.5, metalness: 0.3 });
  const wire = vinyl(0x8d86ad, { roughness: 0.35, metalness: 0.5 });
  const eyes = [-1, 1].map((s) => ({ s, ...eye(1.05, true) }));
  const mouth = smile(1.5);
  const crown = group(rod(0.34, 0.3, 0.16, gold, [0, 0.02, 0]), ...Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * Math.PI * 2 + 0.31;
    return group(mesh(new THREE.ConeGeometry(0.13, 0.34, 4), gold, [Math.sin(a) * 0.27, 0.22, Math.cos(a) * 0.27]), ball(0.055, i % 2 ? tone.red : tone.pink, [Math.sin(a) * 0.27, 0.42, Math.cos(a) * 0.27]));
  }));
  crown.position.set(0.08, 0.66, 0);
  crown.rotation.z = -0.16;
  const grille = [
    ...[-0.42, 0.42, 0.55].map((y) => hoop(Math.sqrt(0.675 ** 2 - y ** 2), 0.012, wire, [0, y, 0], [Math.PI / 2, 0, 0])),
    ...[0, 1, 2, 3, 4].map((i) => hoop(0.672, 0.012, wire, [0, 0, 0], [0, Math.PI / 2 + (i - 2) * 0.62, 0])),
  ];
  const head = group(ball(0.67, mesh3), ...grille, hoop(0.5, 0.08, gold, [0, -0.5, 0], [Math.PI / 2, 0, 0]), crown,
    onFace(ball(0.56, mesh3, [0, 0, 0], [1, 0.86, 0.2]), 0, -0.02, 0.585),
    ...eyes.map((e) => onFace(e.o, e.s * 0.3, 0.12, 0.7)), onFace(mouth, 0, -0.2, 0.745),
    ...[-1, 1].map((s) => onFace(blush(), s * 0.6, -0.16, 0.7)));
  head.position.y = 1.92;
  const stem = turned([[0, 0.55], [0.26, 0.55], [0.3, 0.62], [0.36, 1.2], [0.4, 1.32], [0, 1.36]], tone.purple);
  const arms = [arm(1, [0.36, 1.12, 0], tone.purple, tone.purple, tone.cream, 0.32, 0.075), arm(-1, [-0.36, 1.12, 0], tone.purple, tone.purple, tone.cream, 0.32, 0.075)] as Parts["arms"];
  const legs = [leg(1, [0.15, 0.6, 0], tone.ink, tone.pink, 0.08), leg(-1, [-0.15, 0.6, 0], tone.ink, tone.pink, 0.08)] as Parts["legs"];
  const plug = box(0.18, 0.3, 0.06, 0.03, tone.yellow, [0, 0.95, 0.33]);
  return bring({ torso: group(stem, plug, head, arms[0].upper, arms[1].upper), head, arms, legs, eyes: eyes.map((e) => e.eye), mouth, height: 3 });
}

/** The bulb from the logo. It burns brighter when it has an idea. */
function watt() {
  const glow = vinyl(0xffd84a, { emissive: 0xffa51f, emissiveIntensity: 0.25, roughness: 0.12, clearcoat: 1 });
  const steel = vinyl(tone.steel, { roughness: 0.25, metalness: 0.6 });
  const eyes = [-1, 1].map((s) => ({ s, ...eye(1.15) }));
  const mouth = smile(1.1);
  const head = group(
    ball(0.7, glow), turned([[0.36, -0.82], [0.4, -0.7], [0.55, -0.44], [0.64, -0.25]], glow),
    ...eyes.map((e) => onFace(e.o, e.s * 0.33, 0.0, 0.695)), onFace(mouth, 0, -0.27, 0.715), ...[-1, 1].map((s) => onFace(blush(), s * 0.6, -0.24, 0.712)),
    ball(0.13, flat(0xffffff, { transparent: true, opacity: 0.85 }), [-0.36, 0.42, 0.44], [0.8, 1.5, 0.5]),
  );
  head.position.y = 1.96;
  const screw = [0.72, 0.84, 0.96, 1.08].map((y, i) => hoop(0.29 + i * 0.012, 0.062, steel, [0, y, 0], [Math.PI / 2 + 0.06, 0, 0]));
  const torso = group(head, rod(0.33, 0.27, 0.52, steel, [0, 0.9, 0]), ...screw, ball(0.24, tone.ink, [0, 0.64, 0], [1, 0.5, 1]));
  const arms = [arm(1, [0.32, 1.02, 0], tone.ink, tone.ink, tone.cream, 0.34, 0.07), arm(-1, [-0.32, 1.02, 0], tone.ink, tone.ink, tone.cream, 0.34, 0.07)] as Parts["arms"];
  torso.add(arms[0].upper, arms[1].upper);
  const legs = [leg(1, [0.14, 0.62, 0], tone.ink, tone.blue, 0.08), leg(-1, [-0.14, 0.62, 0], tone.ink, tone.blue, 0.08)] as Parts["legs"];
  return bring({
    torso, head, arms, legs, eyes: eyes.map((e) => e.eye), mouth, height: 2.7,
    extra: (now, mood, dt, time) => {
      glow.emissiveIntensity = damp(glow.emissiveIntensity, mood === "idle" ? 0.25 : 0.7 + Math.sin(time * 6) * 0.15, 8, dt);
    },
  });
}

export const create: Record<Member, () => Toy> = { bit: () => student(), snap, mike, watt };
