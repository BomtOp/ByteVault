"use client";

import { animate, motion, useMotionValue, useTransform, type PanInfo } from "motion/react";
import { useCallback, useEffect, useRef } from "react";
import type { Photo } from "@/features/gallery/album";
import { useStill } from "@/lib/use-still";

type Props = { photos: Photo[]; title: string; at: number; total: number; onMove: (i: number) => void; onClose: () => void };

/** Where a flick would come to rest, the way scrolling slows down. */
const project = (velocity: number) => ((velocity / 1000) * 0.99) / (1 - 0.99);
const spring = { type: "spring", bounce: 0, duration: 0.4 } as const;

/** One photograph at a time. Swipe or use the arrow keys to move, drag down or press Escape to put it back. */
export function Viewer({ photos, title, at, total, onMove, onClose }: Props) {
  const box = useRef<HTMLDialogElement>(null);
  const still = useStill();
  const [x, y] = [useMotionValue(0), useMotionValue(0)];
  const backdrop = useTransform(y, [-400, 0, 400], [0.35, 1, 0.35]);
  const photo = photos[at]!;

  useEffect(() => {
    const el = box.current!;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    el.showModal();
    return () => {
      document.body.style.overflow = before;
      el.close();
    };
  }, []);

  const go = useCallback((step: number) => {
    const to = at + step;
    if (to < 0 || to >= photos.length) return void animate(x, 0, spring);
    onMove(to);
    if (still) return x.set(0);
    // The next picture comes in from the side the hand was heading for.
    x.set(x.get() + step * innerWidth);
    animate(x, 0, spring);
  }, [at, onMove, photos.length, still, x]);

  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [go]);

  // Has the neighbours ready, so moving on doesn't show an empty frame.
  useEffect(() => {
    for (const near of [photos[at + 1], photos[at - 1]]) if (near) new Image().src = `/photos/${near.id}?w=1600`;
  }, [at, photos]);

  const release = (_: unknown, { offset, velocity }: PanInfo) => {
    if (Math.abs(offset.y) > Math.abs(offset.x)) {
      if (Math.abs(offset.y + project(velocity.y)) > innerHeight * 0.3) return onClose();
      return void animate(y, 0, { ...spring, velocity: velocity.y });
    }
    const rest = offset.x + project(velocity.x);
    if (Math.abs(rest) > innerWidth * 0.3) go(rest < 0 ? 1 : -1);
    else animate(x, 0, { ...spring, velocity: velocity.x });
  };

  return (
    <dialog ref={box} className="viewer" aria-label={`${title}, photo ${at + 1} of ${total}`} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <motion.i className="viewer-back" style={{ opacity: backdrop }} onClick={onClose} />
      <motion.div className="viewer-stage" drag dragDirectionLock dragMomentum={false} dragElastic={1} style={{ x, y }} onDragEnd={release}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={photo.id} src={`/photos/${photo.id}?w=1600`} alt={photo.alt || `Photo ${at + 1} from ${title}`} draggable={false} />
      </motion.div>
      <div className="viewer-bar">
        <span aria-live="polite">{at + 1} of {total}</span>
        <a href={`/photos/${photo.id}?w=1600&save`} className="button small" download>Save</a>
        <button type="button" className="button small" onClick={onClose}>Close</button>
      </div>
      <button type="button" className="viewer-step is-back" aria-label="Previous photo" disabled={at === 0} onClick={() => go(-1)}><Chevron /></button>
      <button type="button" className="viewer-step" aria-label="Next photo" disabled={at === photos.length - 1} onClick={() => go(1)}><Chevron /></button>
    </dialog>
  );
}

const Chevron = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M9 4l8 8-8 8" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
