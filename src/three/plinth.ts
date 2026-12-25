import * as THREE from "three";
import { createStage, damp, group, hoop, rod, tone } from "./kit";
import { create, type Member, type Mood, type Toy } from "./toys";

/** One of the crew on a turntable: drag to spin it, tap to make it jump. */
export function createPlinth({ canvas, still, first, onPoke }: { canvas: HTMLCanvasElement; still: boolean; first: Member; onPoke: () => void }) {
  const made = new Map<Member, Toy>();
  const get = (m: Member) => {
    if (!made.has(m)) made.set(m, create[m]());
    return made.get(m)!;
  };
  const table = group(rod(1.35, 1.45, 0.24, tone.purple, [0, -0.12, 0]), hoop(1.37, 0.05, tone.yellow, [0, -0.02, 0], [Math.PI / 2, 0, 0]));
  let toy = get(first);
  let next: Toy | null = null;
  table.add(toy.root);
  let grown = 1;
  let turn = -0.2;
  let velocity = 0;
  let grabbed = false;
  let moved = 0;
  let lastX = 0;
  let lastT = 0;
  const pointer = { x: 0, y: 0 };

  const stage = createStage(canvas, {
    still,
    shadows: true,
    resize: (s) => {
      s.camera.position.set(0, 2.2, s.width / s.height < 0.95 ? 9 : 8.3);
      s.camera.lookAt(0, 1.4, 0);
    },
    tick: (dt, time) => {
      // The old toy shrinks into the plate and the new one pops out of it.
      grown = damp(grown, next ? 0 : 1, next ? 22 : 11, dt);
      if (next && grown < 0.05) {
        table.remove(toy.root);
        toy = next;
        next = null;
        table.add(toy.root);
        toy.hop(3.2);
      }
      toy.root.scale.set(grown, grown, grown);
      if (!grabbed) {
        velocity = damp(velocity, 0, 2.2, dt);
        turn += velocity * dt;
        if (Math.abs(velocity) < 0.6) turn = damp(turn, Math.round(turn / (Math.PI * 2)) * Math.PI * 2 + pointer.x * 0.25, 2.4, dt);
      }
      table.rotation.y = turn;
      toy.look.x = grabbed ? 0 : pointer.x;
      toy.look.y = pointer.y;
      toy.update(dt, time);
    },
  });
  stage.scene.add(table);

  const look = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const b = canvas.getBoundingClientRect();
    pointer.x = THREE.MathUtils.clamp((e.clientX - b.left - b.width / 2) / (innerWidth * 0.35), -1, 1);
    pointer.y = THREE.MathUtils.clamp(-(e.clientY - b.top - b.height * 0.35) / (innerHeight * 0.4), -1, 1);
  };
  const down = (e: PointerEvent) => {
    grabbed = true;
    moved = velocity = 0;
    lastX = e.clientX;
    lastT = e.timeStamp;
    canvas.setPointerCapture(e.pointerId);
  };
  const drag = (e: PointerEvent) => {
    if (!grabbed) return;
    const by = (e.clientX - lastX) * 0.012;
    moved += Math.abs(e.clientX - lastX);
    turn += by;
    velocity = velocity * 0.6 + (by / (Math.max(1, e.timeStamp - lastT) / 1000)) * 0.4;
    lastX = e.clientX;
    lastT = e.timeStamp;
    stage.settle();
  };
  const up = (e: PointerEvent) => {
    if (!grabbed) return;
    grabbed = false;
    velocity = e.timeStamp - lastT > 90 ? 0 : THREE.MathUtils.clamp(velocity, -16, 16);
    if (moved < 6 && e.type === "pointerup" && !still) {
      toy.hop();
      onPoke();
    }
  };
  window.addEventListener("pointermove", look, { passive: true });
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", drag);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);

  return {
    show(member: Member, mood: Mood) {
      const wanted = get(member);
      wanted.set(mood);
      next = wanted === toy ? null : wanted;
      stage.settle();
    },
    dispose() {
      window.removeEventListener("pointermove", look);
      stage.dispose();
    },
  };
}
