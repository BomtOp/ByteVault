import * as THREE from "three";
import { createStage, damp, flat, group, mesh, smooth, tone, vinyl } from "./kit";
import { props, type PropName } from "./props";
import { create, members, type Mood } from "./toys";

/** Where each prop starts on its orbit (in turns), its height, and its size on wide and narrow screens. */
const orbit: { prop: PropName; at: number; y: number; size: number; small: number }[] = [
  { prop: "clapper", at: 0.02, y: 1.9, size: 0.5, small: 0.3 },
  { prop: "star", at: 0.14, y: -0.3, size: 0.32, small: 0.22 },
  { prop: "polaroid", at: 0.27, y: 2.5, size: 0.42, small: 0.26 },
  { prop: "headphones", at: 0.4, y: 0.6, size: 0.48, small: 0.3 },
  { prop: "film", at: 0.52, y: 2.1, size: 0.48, small: 0.3 },
  { prop: "heart", at: 0.63, y: -0.5, size: 0.3, small: 0.2 },
  { prop: "bolt", at: 0.75, y: 2.7, size: 0.44, small: 0.26 },
  { prop: "camera", at: 0.88, y: 0.4, size: 0.46, small: 0.28 },
];
const acts: Mood[] = ["wave", "photo", "sing", "cheer"];
const FLOOR = -3.15;
const papers = [tone.yellow, tone.pink, tone.cream, tone.purple, tone.blue];

type Props = { canvas: HTMLCanvasElement; surface: HTMLElement; still: boolean; onReady: () => void };

/** The crew on stage. One world unit is a tenth of the canvas height. */
export function createHero({ canvas, surface, still, onReady }: Props) {
  let scroll = 0;
  let lead = 0;
  let clock = 0;
  let here = false; // whether the pointer is over the stage
  const pointer = new THREE.Vector2();
  const at = new THREE.Vector3();

  const crew = members.map((member, i) => {
    const toy = create[member]();
    toy.root.userData.pick = i;
    return { toy, x: 0, z: 0, size: 0, poked: 0 };
  });
  const items = orbit.map((slot, i) => {
    const hold = group(props[slot.prop]());
    hold.userData.pick = 10 + i;
    return { ...slot, hold, push: new THREE.Vector2(), speed: new THREE.Vector2(), spin: 0, spinning: 0, born: 0 };
  });
  let held: (typeof items)[number] | null = null;
  const grab = new THREE.Vector2();

  const bits = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.24, 0.02), vinyl(0xffffff, { roughness: 0.7 }), 60);
  bits.frustumCulled = false;
  const bit = new THREE.Object3D();
  const falls = Array.from({ length: bits.count }, (_, i) => {
    bits.setColorAt(i, new THREE.Color(papers[i % papers.length]));
    return { x: ((i * 0.618) % 1) * 2 - 1, y: ((i * 0.379) % 1) * 12, z: ((i * 0.727) % 1) * 5 - 4, pace: 0.4 + ((i * 0.29) % 1) * 0.5, spin: 0.6 + ((i * 0.53) % 1) * 2 };
  });
  let gust = 0;
  let scrolled = 0;

  const shades = crew.map(() => {
    const m = mesh(new THREE.CircleGeometry(1, 40), flat(tone.ink, { transparent: true, opacity: 0.22, depthWrite: false }), [0, 0, 0], [-Math.PI / 2 + 0.35, 0, 0]);
    m.castShadow = m.receiveShadow = false;
    return m;
  });

  const stage = createStage(canvas, {
    still,
    resize: (s) => void (s.camera.position.z = 5 / Math.tan(THREE.MathUtils.degToRad(15))),
    tick: (dt, time, s) => {
      clock = time;
      const half = (s.width / s.height) * 5;
      const phone = half < 3.6;
      at.set(pointer.x * half, pointer.y * 5, 0);

      crew.forEach((c, i) => {
        // The one the scroll has reached steps forward; the rest line up behind.
        const place = (i - lead + 4) % 4;
        const near = phone ? half * 0.66 : Math.min(half * 0.42, 3.9);
        const far = phone ? half * 0.02 : Math.min(half * 0.75, 6.7);
        const want = [
          { x: 0, z: 1.6, size: phone ? 1.28 : 1.62 },
          { x: near, z: -0.6, size: phone ? 0.78 : 1.1 },
          { x: far, z: -2.4, size: phone ? 0.01 : 0.95 },
          { x: -near, z: -0.6, size: phone ? 0.78 : 1.1 },
        ][place]!;
        const enter = still ? 1 : smooth(time, 0.05 + i * 0.13, 0.4 + i * 0.13);
        c.x = time < 0.1 || still ? want.x : damp(c.x, want.x, 5, dt);
        c.z = still ? want.z : damp(c.z, want.z, 5, dt);
        c.size = still ? want.size : damp(c.size, want.size * enter, 6, dt);
        const { toy } = c;
        toy.root.position.set(c.x, FLOOR, c.z);
        toy.root.scale.setScalar(Math.max(0.0001, c.size));
        const away = Math.abs(c.x - want.x);
        toy.set(c.poked > time ? "twirl" : place === 0 && away < 1.2 ? acts[i]! : away > 0.5 ? "cheer" : "idle");
        const [dx, dy] = here ? [(at.x - c.x) * 0.3, (at.y - FLOOR - 2.2 * c.size) * 0.3] : [place === 0 ? 0 : -c.x * 0.16, 0.1];
        toy.look.x = damp(toy.look.x, THREE.MathUtils.clamp(dx, -1, 1), 8, dt);
        toy.look.y = damp(toy.look.y, THREE.MathUtils.clamp(dy, -1, 1), 8, dt);
        toy.root.rotation.y = damp(toy.root.rotation.y, place === 0 ? 0 : -c.x * 0.05, 5, dt);
        toy.update(dt, time);
        shades[i]!.position.set(c.x, FLOOR + 0.02, c.z);
        shades[i]!.scale.set(0.78 * c.size, 0.5 * c.size, 1);
      });

      const radius = phone ? half * 0.86 : Math.min(half * 0.86, 7.4);
      items.forEach((it, i) => {
        const a = (it.at + scroll * 0.9 + (still ? 0 : time * 0.008)) * Math.PI * 2;
        const x = Math.cos(a) * radius;
        const z = Math.sin(a) * 2.4;
        // Props pass over heads, never across a face.
        const middle = 1 - smooth(Math.abs(x), 1.4, 3.2);
        const y = THREE.MathUtils.lerp(it.y * (phone ? 1.05 : 1), phone ? 3.1 + (i % 2) * 0.6 : 3.4 + (i % 3) * 0.35, middle) + Math.sin(time * 0.9 + i * 1.7) * 0.14;
        it.born = damp(it.born, still || time > 0.5 + i * 0.07 ? 1 : 0, 6, dt);
        if (held === it) {
          const [px, py] = [it.push.x, it.push.y];
          it.push.x = damp(px, at.x - x - grab.x, 28, dt);
          it.push.y = damp(py, at.y - y - grab.y, 28, dt);
          if (dt) it.speed.set((it.push.x - px) / dt, (it.push.y - py) / dt);
        } else {
          const dx = x + it.push.x - at.x;
          const dy = y + it.push.y - at.y;
          const d = Math.hypot(dx, dy) || 1;
          const shove = here && d < 1.7 ? (1.7 - d) * 13 : 0;
          it.speed.x += ((dx / d) * shove - it.push.x * 22 - it.speed.x * 4.2) * dt;
          it.speed.y += ((dy / d) * shove - it.push.y * 22 - it.speed.y * 4.2) * dt;
          it.push.addScaledVector(it.speed, dt);
        }
        it.spinning = damp(it.spinning, 0, 1.6, dt);
        it.spin += it.spinning * dt;
        if (Math.abs(it.spinning) < 1.5) it.spin = damp(it.spin, Math.round(it.spin / (Math.PI * 2)) * Math.PI * 2, 3, dt);
        it.hold.position.set(x + it.push.x, y + it.push.y, z);
        it.hold.scale.setScalar(Math.max(0.0001, (phone ? (i % 2 ? 0 : it.small) : it.size) * it.born));
        it.hold.rotation.set(0.16 + it.speed.y * 0.03 + Math.sin(time * 0.7 + i) * 0.1, -x * 0.06 + it.spin + it.speed.x * 0.05 + Math.sin(time * 0.5 + i * 2) * 0.25, (i % 2 ? 0.16 : -0.16) + Math.sin(time * 0.6 + i) * 0.1);
      });

      // Scrolling stirs the confetti.
      if (dt) gust = damp(gust, Math.min(8, (Math.abs(scroll - scrolled) / dt) * 5), 3, dt);
      scrolled = scroll;
      falls.forEach((f, i) => {
        f.y -= f.pace * (1 + gust) * dt;
        if (f.y < 2.4) f.y += 9.2; // gone before it reaches the words below the stage
        bit.position.set(f.x * half * 1.1 + Math.sin(time * 0.5 * f.pace + i) * 0.5, f.y - 6, f.z);
        bit.rotation.set(time * f.spin + i, time * f.spin * 0.7 + i * 2, i);
        bit.scale.setScalar(phone ? 0.65 : 1);
        bit.updateMatrix();
        bits.setMatrixAt(i, bit.matrix);
      });
      bits.instanceMatrix.needsUpdate = true;
    },
  });
  stage.scene.add(bits, ...shades, ...crew.map((c) => c.toy.root), ...items.map((it) => it.hold));
  onReady();

  const ray = new THREE.Raycaster();
  const under = () => {
    ray.setFromCamera(pointer, stage.camera);
    let o: THREE.Object3D | null = ray.intersectObjects([...crew.map((c) => c.toy.root), ...items.map((it) => it.hold)], true)[0]?.object ?? null;
    while (o && o.userData.pick === undefined) o = o.parent;
    return (o?.userData.pick as number | undefined) ?? null;
  };
  const place = (e: PointerEvent) => {
    const b = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2);
    at.set(pointer.x * (b.width / b.height) * 5, pointer.y * 5, 0);
    here = true;
  };
  const move = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" && !held) return;
    place(e);
    surface.style.cursor = held ? "grabbing" : under() === null ? "" : "grab";
  };
  const press = (e: PointerEvent) => {
    if ((e.target as Element).closest("a, button")) return;
    place(e);
    const pick = under();
    if (pick !== null && pick < 10) {
      const c = crew[pick]!;
      c.poked = clock + 1.3;
      c.toy.hop();
    } else if (pick !== null) {
      const it = items[pick - 10]!;
      it.spinning = 11;
      if (e.pointerType === "mouse") {
        held = it;
        grab.set(at.x - it.hold.position.x, at.y - it.hold.position.y);
        surface.setPointerCapture(e.pointerId);
        e.preventDefault();
      } else it.speed.y += 6;
    }
    if (e.pointerType !== "mouse") here = false;
  };
  const drop = () => void (held = null);
  const leave = () => void (held || (here = false));
  if (!still) {
    surface.addEventListener("pointermove", move);
    surface.addEventListener("pointerdown", press);
    surface.addEventListener("pointerup", drop);
    surface.addEventListener("pointercancel", drop);
    surface.addEventListener("pointerleave", leave);
  }

  return {
    set(progress: number, next: number) {
      scroll = progress;
      if (next !== lead) crew[next]!.toy.hop(4.5);
      lead = next;
    },
    dispose() {
      surface.removeEventListener("pointermove", move);
      surface.removeEventListener("pointerdown", press);
      surface.removeEventListener("pointerup", drop);
      surface.removeEventListener("pointercancel", drop);
      surface.removeEventListener("pointerleave", leave);
      stage.dispose();
    },
  };
}
