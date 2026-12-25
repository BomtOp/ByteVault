import * as THREE from "three";
import { createStage } from "./kit";
import { create, type Mood } from "./toys";

/** Snap, small, in the corner of the page. Its eye follows the pointer. */
export function createCompanion(canvas: HTMLCanvasElement, still: boolean) {
  const snap = create.snap();
  snap.root.rotation.y = -0.3;
  const stage = createStage(canvas, {
    still,
    resize: (s) => {
      s.camera.position.set(0, 1.8, 7.4);
      s.camera.lookAt(0, 1.5, 0);
    },
    tick: (dt, time) => snap.update(dt, time),
  });
  stage.scene.add(snap.root);
  const look = (e: PointerEvent) => {
    const b = canvas.getBoundingClientRect();
    snap.look.x = THREE.MathUtils.clamp((e.clientX - b.left - b.width / 2) / 380, -1, 1);
    snap.look.y = THREE.MathUtils.clamp(-(e.clientY - b.top - b.height / 2) / 380, -1, 1);
  };
  if (!still) window.addEventListener("pointermove", look, { passive: true });
  return {
    act(mood: Mood) {
      snap.set(mood);
      stage.settle();
    },
    hop: () => snap.hop(),
    dispose() {
      window.removeEventListener("pointermove", look);
      stage.dispose();
    },
  };
}
