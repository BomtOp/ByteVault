"use client";

import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { flushSync } from "react-dom";
import type { Photo } from "@/features/gallery/album";
import { fit, overlay, project, speed, stretch, within, type Box, type Point } from "@/lib/gesture";
import { clamp } from "@/lib/motion";
import { useStill } from "@/lib/use-still";

type Props = {
  photos: Photo[];
  title: string;
  at: number;
  total: number;
  /** The small picture a photo opens from and goes back to. */
  thumb: (i: number) => HTMLElement | null;
  onMove: (i: number) => void;
  /** It was caught on the way out and stays after all. */
  onStay: () => void;
  onClose: () => void;
  /** For pictures that aren't an album's: where they are, what they are called, and the shape they all have. */
  src?: (id: string, width: 640 | 1600) => string;
  noun?: string;
  shape?: Box;
  /** Saves the photograph as it came off the camera, for people who have unlocked. */
  original?: boolean;
};

const photoSrc = (id: string, width: number) => `/photos/${id}?w=${width}`;

const spring = { type: "spring", bounce: 0, duration: 0.4 } as const;
const [closest, tapped, gap] = [4, 2.5, 24];

type Hand = {
  mode: "wait" | "turn" | "lift" | "look" | "pinch";
  start: Point;
  x: number;
  y: number;
  trail: Point[];
  /** Two fingers: how far apart they began, how close the picture was, and the spot of it between them. */
  pinch?: { apart: number; zoom: number; x: number; y: number };
};

/**
 * One photograph at a time, grown out of its small picture. Swipe or use the arrow keys to move, pinch or
 * double-tap to look closer, and drag it away or press Escape to put it back. Everything can be caught mid-way.
 */
export function Viewer({ photos, title, at, total, thumb, onMove, onStay, onClose, src = photoSrc, noun = "photo", shape, original }: Props) {
  const box = useRef<HTMLDialogElement>(null);
  const still = useStill();
  const [room, setRoom] = useState<Box>({ width: 0, height: 0 });
  const [shapes, setShapes] = useState<Record<string, Box>>(() => {
    // Read off the small picture, so the first frame is already the right shape.
    const small = thumb(at)?.querySelector("img");
    return small?.naturalWidth ? { [photos[at]!.id]: { width: small.naturalWidth, height: small.naturalHeight } } : {};
  });
  const [near, setNear] = useState(false);
  /** The row of pictures, the picture being held, and how far it is out of its small one: 0 to 1. */
  const [row, x, y, zoom, out] = [useMotionValue(0), useMotionValue(0), useMotionValue(0), useMotionValue(1), useMotionValue(0)];
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const hand = useRef<Hand | null>(null);
  const lastTap = useRef<Point | null>(null);
  const leaving = useRef(false);
  const from = useRef<ReturnType<typeof overlay> | null>(null);

  const photo = photos[at]!;
  const stage = { width: Math.max(1, room.width - 32), height: Math.max(1, room.height - 96) };
  const sizeOf = (id: string): Box => fit(shapes[id] ?? shape ?? { width: 3, height: 2 }, stage);
  const size = sizeOf(photo.id);
  const page = room.width + gap;
  const now = useRef({ at, size, page, room });
  useLayoutEffect(() => {
    now.current = { at, size, page, room };
  });

  const lifted = useTransform(() => (zoom.get() > 1 ? 0 : Math.min(1, Math.hypot(x.get(), y.get()) / 420)));
  const dark = useTransform(() => out.get() * (1 - lifted.get() * 0.7));
  const tools = useTransform(() => out.get() * (1 - Math.min(1, lifted.get() * 3)));
  const place = useTransform(() => {
    const [p, f] = [out.get(), from.current];
    const mix = (a: number, b: number) => a + (b - a) * p;
    return `translate(${mix(f?.x ?? 0, x.get())}px, ${mix(f?.y ?? 0, y.get())}px) scale(${mix(f?.scale ?? 1, zoom.get())})`;
  });
  const cut = useTransform(() => {
    const [p, f] = [out.get(), from.current];
    return f && p < 1 ? `inset(${f.cut.map((c) => `${c * (1 - p)}px`).join(" ")} round 6px)` : "none";
  });
  // Without a small picture to grow from, or with less motion, it fades instead.
  const seen = useTransform(() => (from.current ? 1 : out.get()));

  const aim = useCallback(() => {
    const el = thumb(now.current.at);
    const { size, room } = now.current;
    if (still || !el) return void (from.current = null);
    const r = el.getBoundingClientRect();
    const middle = { x: room.width / 2, y: 72 + (room.height - 96) / 2 };
    from.current = overlay({ ...size, x: middle.x - size.width / 2, y: middle.y - size.height / 2 }, r);
  }, [still, thumb]);

  const learn = useCallback((id: string, img: HTMLImageElement | null) => {
    if (!img?.naturalWidth) return;
    setShapes((old) => (old[id] ? old : { ...old, [id]: { width: img.naturalWidth, height: img.naturalHeight } }));
  }, []);

  const close = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    const el = thumb(now.current.at);
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.top < 80 || r.bottom > innerHeight) el.scrollIntoView({ block: "center", behavior: "instant" });
    }
    aim();
    animate(row, 0, spring);
    animate(out, 0, still ? { duration: 0.15 } : { ...spring, duration: 0.36 }).then(() => leaving.current && onClose());
  }, [aim, onClose, out, row, still, thumb]);

  useLayoutEffect(() => {
    const el = box.current!;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    el.showModal();
    const measure = () => setRoom({ width: el.clientWidth, height: el.clientHeight });
    measure();
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("resize", measure);
      document.body.style.overflow = before;
      el.close();
    };
  }, []);
  const begun = useRef(false);
  useLayoutEffect(() => {
    if (begun.current || !room.width) return;
    begun.current = true;
    aim();
    animate(out, 1, still ? { duration: 0.15 } : spring);
  }, [aim, out, room.width, still]);

  /** Brings the picture back to its place, whole. */
  const settle = useCallback((velocity = { x: 0, y: 0 }) => {
    setNear(false);
    animate(x, 0, { ...spring, velocity: velocity.x });
    animate(y, 0, { ...spring, velocity: velocity.y });
    animate(zoom, 1, spring);
  }, [x, y, zoom]);

  const go = useCallback((step: number, velocity = 0) => {
    const to = now.current.at + step;
    if (leaving.current) return;
    if (to < 0 || to >= photos.length) return void animate(row, 0, { ...spring, velocity });
    for (const v of [x, y, zoom]) v.stop();
    // The row keeps its place on screen while the picture in the middle changes.
    const { page } = now.current;
    const here = clamp(row.get() + step * page, -page, page);
    flushSync(() => { setNear(false); onMove(to); });
    x.set(0);
    y.set(0);
    zoom.set(1);
    row.set(still ? 0 : here);
    if (!still) animate(row, 0, { ...spring, velocity });
  }, [onMove, photos.length, row, still, x, y, zoom]);

  /** How far a picture this close may be moved before its edge shows. */
  const limits = (z: number) => {
    const { size, room } = now.current;
    return { x: Math.max(0, (size.width * z - room.width) / 2), y: Math.max(0, (size.height * z - room.height + 96) / 2) };
  };
  /** From a point on screen to one measured from the middle of the stage. */
  const middle = (px: number, py: number) => ({ x: px - now.current.room.width / 2, y: py - 72 - (now.current.room.height - 96) / 2 });
  /** Comes closer, or steps back, keeping the point under the hand where it is. */
  const zoomTo = useCallback((z: number, at = { x: 0, y: 0 }, instant = false) => {
    if (z <= 1) return settle();
    const [k, limit] = [z / zoom.get(), limits(z)];
    const to = { x: clamp(at.x - (at.x - x.get()) * k, -limit.x, limit.x), y: clamp(at.y - (at.y - y.get()) * k, -limit.y, limit.y) };
    setNear(true);
    if (instant || still) {
      for (const [v, value] of [[x, to.x], [y, to.y], [zoom, z]] as const) { v.stop(); v.set(value); }
      return;
    }
    animate(x, to.x, spring);
    animate(y, to.y, spring);
    animate(zoom, z, spring);
  }, [settle, still, x, y, zoom]);

  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "+" || e.key === "=") zoomTo(Math.min(closest, zoom.get() * 1.5));
      if (e.key === "-") zoomTo(zoom.get() / 1.5);
    };
    // A trackpad pinch arrives as a wheel with Ctrl held, and would otherwise zoom the whole page.
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && zoom.get() <= 1) return;
      e.preventDefault();
      if (e.ctrlKey) return zoomTo(clamp(zoom.get() * Math.exp(-e.deltaY / 100), 1, closest), middle(e.clientX, e.clientY), true);
      const limit = limits(zoom.get());
      x.set(clamp(x.get() - e.deltaX, -limit.x, limit.x));
      y.set(clamp(y.get() - e.deltaY, -limit.y, limit.y));
    };
    const el = box.current!;
    window.addEventListener("keydown", keys);
    window.addEventListener("popstate", close);
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      window.removeEventListener("keydown", keys);
      window.removeEventListener("popstate", close);
      el.removeEventListener("wheel", wheel);
    };
  }, [close, go, x, y, zoom, zoomTo]);

  const hold = (e: PointerEvent, mode: Hand["mode"]) => {
    const start = { t: e.timeStamp, x: e.clientX, y: e.clientY };
    hand.current = { mode, start, x: x.get(), y: y.get(), trail: [start] };
  };
  const onPointerDown = (e: PointerEvent) => {
    if (e.button || pointers.current.size > 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    // Caught on its way out, it comes back to the hand.
    if (leaving.current) {
      leaving.current = false;
      onStay();
      animate(out, 1, spring);
    }
    for (const v of [row, x, y, zoom]) v.stop();
    hold(e, zoom.get() > 1.01 ? "look" : Math.abs(row.get()) > 1 ? "turn" : "wait");
    if (hand.current!.mode === "turn") hand.current!.x = row.get();
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const m = middle((a.x + b.x) / 2, (a.y + b.y) / 2);
      const z = zoom.get();
      row.set(0);
      hand.current = { ...hand.current!, mode: "pinch", pinch: { apart: Math.hypot(a.x - b.x, a.y - b.y) || 1, zoom: z, x: (m.x - x.get()) / z, y: (m.y - y.get()) / z } };
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    const h = hand.current;
    if (!h || !pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (h.mode === "pinch") {
      const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const p = h.pinch!;
      const wanted = (p.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / p.apart;
      const z = Math.max(0.4, wanted > closest ? closest + stretch(wanted - closest, 2) : wanted < 1 ? 1 + stretch(wanted - 1, 1) : wanted);
      const m = middle((a.x + b.x) / 2, (a.y + b.y) / 2);
      zoom.set(z);
      x.set(m.x - p.x * z);
      y.set(m.y - p.y * z);
      return;
    }
    let [dx, dy] = [e.clientX - h.start.x, e.clientY - h.start.y];
    if (h.mode === "wait") {
      if (Math.hypot(dx, dy) < 8) return;
      h.mode = Math.abs(dx) > Math.abs(dy) ? "turn" : "lift";
      // Starts from here, so nothing jumps by the distance it took to be sure.
      h.start = { t: e.timeStamp, x: e.clientX, y: e.clientY };
      h.x = h.mode === "turn" ? row.get() : x.get();
      [dx, dy] = [0, 0];
    }
    h.trail = [...h.trail.slice(-7), { t: e.timeStamp, x: e.clientX, y: e.clientY }];
    const { at, room } = now.current;
    if (h.mode === "turn") {
      const to = h.x + dx;
      row.set((to > 0 && at === 0) || (to < 0 && at === photos.length - 1) ? stretch(to, room.width) : to);
    } else if (h.mode === "lift") {
      x.set(h.x + dx);
      y.set(h.y + dy);
      zoom.set(1 - Math.min(0.3, Math.abs(y.get()) / room.height / 1.6));
    } else {
      const limit = limits(zoom.get());
      x.set(within(h.x + dx, limit.x, room.width));
      y.set(within(h.y + dy, limit.y, room.height));
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    const h = hand.current;
    if (!pointers.current.delete(e.pointerId) || !h) return;
    if (h.mode === "pinch") {
      // The other finger may stay and move the picture on.
      const [rest] = pointers.current.values();
      if (rest && zoom.get() > 1) {
        setNear(true);
        hand.current = { mode: "look", start: { t: e.timeStamp, ...rest }, x: x.get(), y: y.get(), trail: [] };
        return;
      }
      hand.current = null;
      return zoom.get() <= 1.05 ? settle() : zoomTo(Math.min(closest, zoom.get()), middle(e.clientX, e.clientY));
    }
    hand.current = null;
    const v = e.type === "pointercancel" ? { x: 0, y: 0 } : speed(h.trail, e.timeStamp);
    if (h.mode === "turn") {
      const rest = row.get() + project(v.x);
      if (e.type !== "pointercancel" && Math.abs(rest) > now.current.room.width * 0.4) return go(rest < 0 ? 1 : -1, v.x);
      return void animate(row, 0, { ...spring, velocity: v.x });
    }
    if (h.mode === "lift") return Math.abs(y.get() + project(v.y)) > now.current.room.height * 0.28 ? close() : settle(v);
    const moved = Math.hypot(e.clientX - h.start.x, e.clientY - h.start.y) > 8;
    if (!moved && e.type === "pointerup") {
      const tap = { t: e.timeStamp, x: e.clientX, y: e.clientY };
      const last = lastTap.current;
      const spot = middle(tap.x, tap.y);
      const { size } = now.current;
      if (zoom.get() <= 1 && (Math.abs(spot.x) > size.width / 2 || Math.abs(spot.y) > size.height / 2)) return close();
      if (last && tap.t - last.t < 320 && Math.hypot(tap.x - last.x, tap.y - last.y) < 40) {
        lastTap.current = null;
        return zoom.get() > 1.01 ? settle() : zoomTo(tapped, spot);
      }
      lastTap.current = tap;
    }
    if (zoom.get() <= 1.01) return settle(v);
    // Still close: it glides to where the flick would take it, and no further than its edge.
    const z = Math.min(closest, zoom.get());
    const limit = limits(z);
    animate(x, clamp(x.get() + project(v.x), -limit.x, limit.x), { ...spring, velocity: v.x });
    animate(y, clamp(y.get() + project(v.y), -limit.y, limit.y), { ...spring, velocity: v.y });
    if (z !== zoom.get()) animate(zoom, z, spring);
  };

  return (
    <dialog ref={box} className="viewer" aria-label={`${title}, ${noun} ${at + 1} of ${total}`} onCancel={(e) => { e.preventDefault(); close(); }} onClose={(e) => { if (!leaving.current && !e.currentTarget.open) onClose(); }}>
      <motion.i className="viewer-back" style={{ opacity: dark }} />
      <motion.div className="viewer-stage" style={{ x: row }} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} data-near={near ? "" : undefined}>
        {room.width > 0 && [at - 1, at, at + 1].map((i) => {
          const p = photos[i];
          if (!p) return null;
          return (
            <div key={p.id} className="viewer-slide" style={{ left: (i - at) * page, width: room.width }} aria-hidden={i !== at}>
              <motion.div className="viewer-photo" style={{ ...sizeOf(p.id), ...(i === at ? { transform: place, clipPath: cut, opacity: seen } : { transform: "none", clipPath: "none", opacity: 1 }) }}>
                <Picture photo={p} src={src} noun={noun} alt={p.alt || `${noun === "photo" ? "Photo" : "Page"} ${i + 1} from ${title}`} learn={learn} />
              </motion.div>
            </div>
          );
        })}
      </motion.div>
      <motion.div className="viewer-tools" style={{ opacity: tools }}>
        <div className="viewer-bar">
          <span aria-live="polite">{at + 1} of {total}</span>
          <button type="button" className="button small" aria-pressed={near} onClick={() => (near ? settle() : zoomTo(tapped))}>Zoom</button>
          {noun === "photo" && <a href={`/photos/${photo.id}?${original ? "original" : "w=1600&save"}`} className="button small" download>{original ? "Save full size" : "Save"}</a>}
          <button type="button" className="button small" onClick={close}>Close</button>
        </div>
        <button type="button" className="viewer-step is-back" aria-label={`Previous ${noun}`} disabled={at === 0} onClick={() => go(-1)}><Chevron /></button>
        <button type="button" className="viewer-step" aria-label={`Next ${noun}`} disabled={at === photos.length - 1} onClick={() => go(1)}><Chevron /></button>
      </motion.div>
    </dialog>
  );
}

/** The small copy is already on the device, so it shows at once and the sharp one arrives over it. */
function Picture({ photo, src, noun, alt, learn }: { photo: Photo; src: (id: string, width: 640 | 1600) => string; noun: string; alt: string; learn: (id: string, img: HTMLImageElement | null) => void }) {
  const [state, setState] = useState<"wait" | "sharp" | "lost">("wait");
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src(photo.id, 640)} alt="" draggable={false} ref={(img) => { if (img?.complete) learn(photo.id, img); }} onLoad={(e) => learn(photo.id, e.currentTarget)} />
      {state === "lost" ? <p className="viewer-lost" role="status">The full-size {noun} didn&rsquo;t load</p> : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src(photo.id, 1600)} alt={alt} draggable={false} data-ready={state === "sharp" ? "" : undefined} ref={(img) => { if (img?.complete && img.naturalWidth) setState("sharp"); }} onLoad={() => setState("sharp")} onError={() => setState("lost")} />
      )}
    </>
  );
}

const Chevron = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M9 4l8 8-8 8" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
