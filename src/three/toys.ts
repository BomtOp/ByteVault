import * as THREE from "three";
import { ball, box, damp, flat, group, hoop, lock, mesh, outlined, paint, pill, rod, rope, smooth, tone, turned, type V3 } from "./kit";
import { camera } from "./props";

/**
 * The cast, drawn like anime: flat shading, ink lines, large eyes. Each student
 * carries something from the club's logo: the camera, the crowned microphone or
 * the bulb. Snap is the camera itself, on legs.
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
      return { ...rest, armL: [-0.7, 0, 1.5 + Math.sin(t * 3) * 0.2], elbowL: [0, 0, 0.6], armR: [-0.75, 0, -0.12], elbowR: [-1.35, 0, 0.55], lean: Math.sin(t * 3) * 0.08, tilt: Math.sin(t * 3) * -0.12, bob: Math.abs(Math.sin(t * 3)) * 0.05, smile: 0.75 + Math.sin(t * 11) * 0.4 };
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

/** An iris painted the way anime does it: dark above, lit from below, two bright glints. */
const irises = new Map<number, THREE.Texture>();
function iris(color: number) {
  const made = irises.get(color);
  if (made) return made;
  const c = Object.assign(document.createElement("canvas"), { width: 128, height: 160 });
  const pen = c.getContext("2d")!;
  const base = new THREE.Color(color);
  const css = (k: number, l: number) => `#${base.clone().multiplyScalar(k).lerp(new THREE.Color(0xffffff), l).getHexString()}`;
  const oval = (x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient) => {
    pen.beginPath();
    pen.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    pen.fillStyle = fill;
    pen.fill();
  };
  const depth = pen.createLinearGradient(0, 0, 0, 160);
  depth.addColorStop(0.1, "#1b1230");
  depth.addColorStop(0.5, css(0.75, 0));
  depth.addColorStop(1, css(1, 0.45));
  oval(64, 80, 63, 79, "#1b1230");
  oval(64, 82, 55, 71, depth);
  oval(64, 76, 25, 34, "#140d26");
  oval(64, 128, 34, 14, css(1, 0.62));
  oval(42, 46, 20, 25, "#fff");
  oval(88, 108, 10, 12, "#fff");
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  irises.set(color, map);
  return map;
}
const quiet = (g: THREE.BufferGeometry, m: THREE.Material, at?: V3) => {
  const o = mesh(g, m, at);
  o.castShadow = o.receiveShadow = false;
  return o;
};

/** side is -1 or 1: the lashes sweep outwards. */
function eye(side: number, color: number, size = 1): { o: THREE.Group; eye: Eye } {
  const white = new THREE.Shape();
  white.moveTo(-0.115, 0.07).bezierCurveTo(-0.08, 0.185, 0.09, 0.185, 0.125, 0.06);
  white.bezierCurveTo(0.13, -0.06, 0.08, -0.165, 0, -0.165);
  white.bezierCurveTo(-0.08, -0.165, -0.12, -0.06, -0.115, 0.07);
  const lash = new THREE.Shape();
  lash.moveTo(-0.135, 0.045).bezierCurveTo(-0.1, 0.2, 0.08, 0.225, 0.14, 0.09);
  lash.lineTo(0.195, 0.115).lineTo(0.165, 0.065).lineTo(0.185, 0.045).lineTo(0.135, 0.03);
  lash.bezierCurveTo(0.08, 0.15, -0.08, 0.145, -0.135, 0.045);
  const under = new THREE.Shape();
  under.moveTo(0.1, -0.1).quadraticCurveTo(0.05, -0.17, -0.03, -0.172).quadraticCurveTo(0.06, -0.188, 0.1, -0.1);
  const ink = flat(0x1b1230, { side: THREE.DoubleSide });
  const look = group(quiet(new THREE.PlaneGeometry(0.2, 0.27), new THREE.MeshBasicMaterial({ map: iris(color), transparent: true, alphaTest: 0.5 }), [0.005, -0.012, 0.006]));
  look.scale.x = side; // the drawing is mirrored below, the glint should not be
  const lid = group(quiet(new THREE.ShapeGeometry(white, 16), flat(0xffffff, { side: THREE.DoubleSide })), look, quiet(new THREE.ShapeGeometry(lash, 16), ink, [0, 0, 0.012]), quiet(new THREE.ShapeGeometry(under, 10), ink, [0, 0, 0.01]));
  const o = group(lid);
  o.scale.set(side * size, size, 1);
  return { o: group(o), eye: { lid, look, reach: 0.022 * side, shut: 1 } };
}

function smile(size = 1) {
  const lips = new THREE.Shape();
  lips.moveTo(-0.15, 0.04).quadraticCurveTo(0, 0, 0.15, 0.04);
  lips.bezierCurveTo(0.13, -0.11, 0.06, -0.145, 0, -0.145);
  lips.bezierCurveTo(-0.06, -0.145, -0.13, -0.11, -0.15, 0.04);
  const tongue = new THREE.Shape();
  tongue.moveTo(-0.085, -0.095).quadraticCurveTo(0, -0.03, 0.085, -0.095).quadraticCurveTo(0, -0.17, -0.085, -0.095);
  const teeth = new THREE.Shape();
  teeth.moveTo(-0.128, 0.03).quadraticCurveTo(0, -0.006, 0.128, 0.03).quadraticCurveTo(0, -0.05, -0.128, 0.03);
  const bend = (shape: THREE.Shape, lift: number) => {
    const g = new THREE.ShapeGeometry(shape, 12);
    const p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) p.setZ(i, lift - p.getX(i) ** 2 * 0.6);
    return g;
  };
  const o = group(quiet(bend(lips, 0), flat(0x7a1436)), quiet(bend(tongue, 0.006), flat(0xff7d93)), quiet(bend(teeth, 0.008), flat(0xffffff)));
  o.scale.setScalar(size);
  return group(o);
}

/** Two short strokes on a soft patch of colour. */
const blush = () => {
  const stroke = (x: number) => {
    const m = quiet(new THREE.PlaneGeometry(0.014, 0.06), flat(0xf0485f), [x, 0, 0.004]);
    m.rotation.z = -0.45;
    return m;
  };
  const patch = quiet(new THREE.CircleGeometry(0.095, 24), flat(0xff5a6e, { transparent: true, opacity: 0.38, depthWrite: false }));
  patch.scale.y = 0.62;
  return group(patch, stroke(-0.03), stroke(0.03));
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
  const root = outlined(group(body));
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

export type Look = {
  skin: number;
  hair: number;
  /** Tips of the hair, dyed. */
  tips?: number;
  eyes: number;
  style: "spiky" | "bob" | "bun" | "tails" | "plait";
  top: number;
  trim: number;
  trousers: number;
  shoes: number;
  carry?: "camera" | "mic" | "bulb";
  glasses?: boolean;
};
const looks = {
  bit: { skin: 0xe0a57c, hair: 0x2b2350, tips: tone.orange, eyes: 0xff7a2e, style: "spiky", top: tone.yellow, trim: tone.red, trousers: 0x3a3470, shoes: tone.red, carry: "camera" },
  mike: { skin: 0xf0bd98, hair: 0x4a1f4f, tips: 0xff6fb5, eyes: 0xe0408f, style: "tails", top: tone.red, trim: tone.yellow, trousers: 0x3a3470, shoes: tone.pink, carry: "mic" },
  watt: { skin: 0xb87a52, hair: 0x35206b, tips: tone.purple, eyes: 0x8c52ff, style: "bob", top: tone.purple, trim: tone.pink, trousers: 0x3a3470, shoes: tone.yellow, carry: "bulb", glasses: true },
} satisfies Record<string, Look>;

function hair(style: Look["style"], color: number, dye?: number) {
  const m = paint(color);
  const d = dye === undefined ? m : paint(dye);
  const cap = mesh(new THREE.SphereGeometry(0.665, 40, 28, 0, Math.PI * 2, 0, Math.PI * 0.52), m, [0, 0.04, -0.05], [-0.42, 0, 0]);
  const back = ball(0.63, m, [0, 0.06, -0.14], [1.03, 0.94, 0.92]);
  const fringe = [
    lock([-0.12, 0.66, 0.2], [-0.56, 0.5, 0.52], [-0.5, 0.04, 0.5], 0.17, m),
    lock([-0.05, 0.68, 0.22], [-0.3, 0.52, 0.68], [-0.2, 0.1, 0.63], 0.17, m),
    lock([0.0, 0.68, 0.22], [0.08, 0.56, 0.72], [0.0, 0.14, 0.655], 0.15, m),
    lock([0.05, 0.68, 0.22], [0.36, 0.54, 0.62], [0.24, 0.12, 0.62], 0.17, m),
    lock([0.12, 0.66, 0.2], [0.58, 0.48, 0.48], [0.52, 0.02, 0.48], 0.17, m),
  ];
  const sides = [-1, 1].map((s) => lock([s * 0.5, 0.4, 0.18], [s * 0.72, 0.06, 0.3], [s * 0.56, -0.42, 0.34], 0.13, m));
  const all = [cap, back, ...fringe, ...sides];
  if (style === "spiky") {
    const spikes: [V3, V3, V3, number, boolean?][] = [
      [[0, 0.55, 0.1], [0.05, 0.95, 0.16], [0.36, 1.12, 0.1], 0.2, true], [[-0.2, 0.55, 0.05], [-0.3, 0.92, 0.08], [-0.16, 1.16, 0.02], 0.2], [[0.3, 0.5, 0], [0.55, 0.8, 0], [0.86, 0.82, -0.06], 0.2],
      [[-0.38, 0.45, 0], [-0.7, 0.72, 0], [-0.86, 0.94, -0.1], 0.2, true], [[0.48, 0.25, -0.1], [0.82, 0.4, -0.1], [1.02, 0.3, -0.16], 0.2], [[-0.5, 0.22, -0.1], [-0.82, 0.32, -0.1], [-1.04, 0.44, -0.16], 0.2],
      [[0.5, 0, -0.18], [0.76, -0.04, -0.2], [0.9, -0.24, -0.24], 0.18], [[-0.5, 0, -0.18], [-0.76, -0.06, -0.2], [-0.92, -0.2, -0.24], 0.18], [[0, 0.5, -0.3], [0.1, 0.9, -0.5], [0.05, 1.0, -0.86], 0.22],
      [[0.2, 0.1, -0.5], [0.4, 0, -0.85], [0.42, -0.3, -0.95], 0.22], [[-0.2, 0.1, -0.5], [-0.4, 0, -0.85], [-0.42, -0.3, -0.95], 0.22], [[0, -0.1, -0.5], [0, -0.3, -0.8], [0, -0.62, -0.72], 0.22],
    ];
    all.push(...spikes.map(([a, b, c, r, lit]) => lock(a, b, c, r, lit ? d : m, 0.7)));
  } else {
    // A single loose strand on top.
    all.push(lock([0, 0.66, 0], [0.02, 0.98, 0.08], [0.3, 0.96, 0.2], 0.07, d, 0.8));
  }
  if (style === "bob") {
    for (const s of [-1, 1]) all.push(lock([s * 0.42, 0.3, -0.05], [s * 0.86, -0.25, 0], [s * 0.4, -0.74, 0.22], 0.27, m), lock([s * 0.3, 0.2, -0.3], [s * 0.72, -0.4, -0.35], [s * 0.36, -0.8, -0.1], 0.27, d));
    all.push(ball(0.5, m, [0, -0.28, -0.26], [1.14, 0.95, 0.74]));
  }
  if (style === "tails")
    for (const s of [-1, 1])
      all.push(
        hoop(0.12, 0.06, tone.yellow, [s * 0.62, 0.36, -0.12], [0, Math.PI / 2, s * 0.5]),
        lock([s * 0.62, 0.36, -0.12], [s * 1.35, 0.42, -0.14], [s * 1.12, -0.86, 0.02], 0.25, m, 0.8),
        lock([s * 0.64, 0.32, -0.14], [s * 1.12, 0.2, -0.24], [s * 0.86, -0.7, -0.1], 0.21, d, 0.8),
        lock([s * 0.66, 0.4, -0.12], [s * 1.5, 0.6, -0.16], [s * 1.42, -0.42, -0.02], 0.17, d, 0.8),
      );
  if (style === "bun") all.push(ball(0.3, m, [0, 0.8, -0.2]), hoop(0.2, 0.06, dye ?? tone.pink, [0, 0.6, -0.14], [Math.PI / 2 - 0.2, 0, 0]), lock([0.1, 0.85, -0.2], [0.4, 1.12, -0.2], [0.5, 0.86, -0.14], 0.09, m));
  if (style === "plait") all.push(...Array.from({ length: 6 }, (_, i) => ball(0.19 - i * 0.016, m, [0.46 + Math.sin(i) * 0.03, -0.3 - i * 0.2, 0.08 + i * 0.045])), hoop(0.09, 0.04, dye ?? tone.red, [0.45, -1.4, 0.32], [Math.PI / 2, 0, 0]), lock([0.45, -1.36, 0.32], [0.46, -1.5, 0.34], [0.42, -1.68, 0.36], 0.1, m));
  return group(...all);
}

/** The microphone from the logo, crown and all. */
export function mic() {
  const steel = paint(tone.steel);
  const crown = group(rod(0.2, 0.17, 0.1, tone.yellow), ...Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * Math.PI * 2;
    return mesh(new THREE.ConeGeometry(0.075, 0.22, 5), tone.yellow, [Math.sin(a) * 0.15, 0.13, Math.cos(a) * 0.15]);
  }));
  crown.position.y = 0.36;
  return group(rod(0.11, 0.08, 0.72, tone.ink, [0, -0.42, 0]), ball(0.27, steel, [0, 0.12, 0], [1, 1.12, 1]), ...[-0.06, 0.1, 0.26].map((y) => hoop(0.27 - Math.abs(y - 0.1) * 0.22, 0.016, tone.ink, [0, y, 0], [Math.PI / 2, 0, 0])), hoop(0.17, 0.05, tone.pink, [0, -0.12, 0], [Math.PI / 2, 0, 0]), crown);
}

/** The bulb from the logo, with its rays. */
export function bulb() {
  const rays = Array.from({ length: 7 }, (_, i) => {
    const a = (i - 3) * 0.55;
    const o = box(0.07, 0.24, 0.07, 0.03, tone.orange, [Math.sin(a) * 0.62, 0.1 + Math.cos(a) * 0.62, 0]);
    o.rotation.z = -a;
    return o;
  });
  const glass = paint(0xffdf7a, { emissive: 0xffb52e, emissiveIntensity: 0.35 });
  return group(ball(0.36, glass, [0, 0.1, 0]), rod(0.24, 0.17, 0.22, glass, [0, -0.24, 0]), ...[-0.38, -0.47, -0.56].map((y) => hoop(0.13, 0.045, tone.steel, [0, y, 0], [Math.PI / 2, 0, 0])), ball(0.09, flat(0xffffff), [-0.14, 0.22, 0.28], [0.7, 1.3, 0.4]), ...rays);
}

/** A round head that narrows to a small chin. */
function skull(skin: THREE.Material) {
  const g = new THREE.SphereGeometry(0.6, 48, 36);
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const low = smooth(-p.getY(i), 0.08, 0.6);
    p.setX(i, p.getX(i) * (1 - low * 0.34));
    p.setY(i, p.getY(i) * (1 + low * 0.05));
  }
  g.computeVertexNormals();
  return mesh(g, skin);
}

export function student(look: Look = looks.bit) {
  const skin = paint(look.skin);
  const top = paint(look.top);
  const hoodie = turned([[0, 0.72], [0.34, 0.72], [0.37, 0.8], [0.35, 1.05], [0.32, 1.4], [0.24, 1.6], [0.12, 1.68], [0, 1.68]], top);
  hoodie.scale.z = 0.82;
  const hem = hoop(0.345, 0.05, look.trim, [0, 0.76, 0], [Math.PI / 2, 0, 0]);
  hem.scale.y = 0.84;
  const hood = hoop(0.22, 0.095, top, [0, 1.6, -0.05], [Math.PI / 2 + 0.25, 0, 0]);
  const strings = [-1, 1].map((s) => rope([[s * 0.085, 1.57, 0.23], [s * 0.095, 1.46, 0.29], [s * 0.09, 1.33, 0.305]], 0.018, look.trim));
  const pocket = box(0.4, 0.22, 0.1, 0.05, top, [0, 0.94, 0.27]);

  const eyes = [-1, 1].map((s) => ({ s, ...eye(s, look.eyes, 1.22) }));
  const browInk = flat(new THREE.Color(look.hair).multiplyScalar(0.8).getHex());
  const brows = [-1, 1].map((s) => {
    const b = rope([[-s * 0.085, 0.0, 0], [0, 0.03, 0.01], [s * 0.1, -0.012, 0]], 0.014, browInk);
    b.castShadow = false;
    return onFace(b, s * 0.36, 0.3, 0.635);
  });
  const mouth = smile(0.82);
  const nose = quiet(new THREE.CircleGeometry(0.02, 12), flat(new THREE.Color(look.skin).multiplyScalar(0.62).getHex()));
  const head = group(
    skull(skin), hair(look.style, look.hair, look.tips), ...eyes.map((e) => onFace(e.o, e.s * 0.4, -0.08, 0.612)), ...brows,
    ...[-1, 1].map((s) => onFace(blush(), s * 0.66, -0.38, 0.585)), onFace(nose, 0, -0.27, 0.605), onFace(mouth, 0, -0.44, 0.612),
    ...[-1, 1].map((s) => ball(0.11, skin, [s * 0.6, -0.08, 0], [0.55, 1.15, 0.9])),
  );
  if (look.glasses) head.add(...[-1, 1].map((s) => onFace(quiet(new THREE.TorusGeometry(0.2, 0.018, 8, 40), flat(tone.ink)), s * 0.4, -0.08, 0.66)), quiet(new THREE.TorusGeometry(0.06, 0.016, 8, 16, Math.PI), flat(tone.ink), [0, -0.05, 0.655]));
  head.scale.setScalar(1.12);
  head.position.y = 2.26;

  const arms = [arm(1, [0.32, 1.44, 0], look.top, look.top, look.skin, 0.35, 0.088), arm(-1, [-0.32, 1.44, 0], look.top, look.top, look.skin, 0.35, 0.088)] as Parts["arms"];
  for (const a of arms) a.lower.add(hoop(0.075, 0.03, look.trim, [0, -0.31, 0], [Math.PI / 2, 0, 0]));
  const torso = group(hoodie, hem, hood, ...strings, pocket, head, arms[0].upper, arms[1].upper);
  const legs = [leg(1, [0.17, 0.78, 0], look.trousers, look.shoes, 0.115), leg(-1, [-0.17, 0.78, 0], look.trousers, look.shoes, 0.115)] as Parts["legs"];

  let extra: Parts["extra"];
  if (look.carry === "camera") {
    const cam = camera(tone.red);
    cam.scale.setScalar(0.25);
    const strap = rope([[-0.24, 1.18, 0.4], [-0.27, 1.45, 0.22], [-0.16, 1.64, -0.06], [0, 1.66, -0.18], [0.16, 1.64, -0.06], [0.27, 1.45, 0.22], [0.24, 1.18, 0.4]], 0.025, tone.ink);
    torso.add(cam, strap);
    let up = 0;
    extra = (_, mood, dt) => {
      up = damp(up, mood === "photo" ? 1 : 0, 10, dt);
      cam.position.set(0, 1.13 + up * 0.7, 0.46 + up * 0.42);
      strap.visible = up < 0.35;
    };
  }
  if (look.carry === "mic") {
    const m = mic();
    m.position.set(0, -0.44, 0.08);
    m.rotation.set(1.85, 0, -0.35);
    m.scale.setScalar(0.85);
    arms[1].lower.add(m);
  }
  if (look.carry === "bulb") {
    const b = bulb();
    torso.add(b);
    extra = (now, mood, dt, time) => {
      b.position.set(0.86, 3.02 + Math.sin(time * 2) * 0.06, 0.1);
      b.rotation.set(0, Math.sin(time * 1.3) * 0.3, -0.18);
      b.scale.setScalar(damp(b.scale.x, mood === "idle" ? 0.62 : 0.85 + Math.sin(time * 6) * 0.03, 8, dt));
    };
  }
  return bring({ torso, head, arms, legs, eyes: eyes.map((e) => e.eye), mouth, extra, height: 3.05 });
}

/** The camera from the logo. Its lens is its eye, and it really does blink. */
function snap() {
  const steel = paint(tone.steel);
  const look = group(
    ball(0.2, paint(tone.ink), [0, 0, 0.34], [1, 1, 0.4]),
    hoop(0.215, 0.03, tone.purple, [0, 0, 0.335]),
    ball(0.062, flat(0xffffff), [-0.07, 0.085, 0.42]), ball(0.03, flat(0xffffff), [0.075, -0.07, 0.42]),
  );
  const lid = mesh(new THREE.SphereGeometry(0.455, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), paint(0x2358e0), [0, 0, 0]);
  const socket = group(rod(0.55, 0.58, 0.3, steel, [0, 0, -0.02], [Math.PI / 2, 0, 0]), rod(0.48, 0.48, 0.34, tone.ink, [0, 0, 0], [Math.PI / 2, 0, 0]), ball(0.43, paint(0xffffff), [0, 0, 0.05], [1, 1, 0.78]), look, lid);
  socket.position.set(0, 0.1, 0.42);
  const mouth = smile(1.05);
  mouth.position.set(0, -0.53, 0.43);
  const flashLamp = box(0.42, 0.2, 0.08, 0.03, paint(0xffffff, { emissive: 0xfff6d8, emissiveIntensity: 0.2 }), [0, 0.98, 0.26]);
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
  const lamp = flashLamp.material as THREE.MeshToonMaterial;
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

export const create: Record<Member, () => Toy> = { bit: () => student(looks.bit), snap, mike: () => student(looks.mike), watt: () => student(looks.watt) };
