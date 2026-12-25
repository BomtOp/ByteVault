"use client";

import { animate, motion, useMotionValue, useScroll, useTransform, type AnimationPlaybackControls } from "motion/react";
import { useEffect, useRef, type PointerEvent } from "react";
import { Doodle } from "@/components/doodles/doodle";
import { Frame } from "@/components/site/frame";
import { latestAlbums } from "@/content/home";

type Drag = { id: number; x: number; y: number; scroll: number; moving: boolean; trail: { t: number; x: number }[] };

/**
 * Vertical scroll moves the film sideways, one pixel for one pixel. Dragging
 * the film moves the page instead, so there is only ever one position to track.
 */
export function FilmStrip() {
  const scene = useRef<HTMLElement>(null);
  const film = useRef<HTMLOListElement>(null);
  const coast = useRef<AnimationPlaybackControls | null>(null);
  const drag = useRef<Drag | null>(null);
  const distance = useMotionValue(0);
  const { scrollYProgress } = useScroll({ target: scene, offset: ["start start", "end end"] });
  const x = useTransform(() => -scrollYProgress.get() * distance.get());

  useEffect(() => {
    const el = film.current;
    if (!el) return;
    const measure = () => distance.set(Math.max(0, el.scrollWidth - document.documentElement.clientWidth));
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    watch.observe(document.documentElement);
    const stop = () => coast.current?.stop();
    window.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("keydown", stop);
    window.addEventListener("pointerdown", stop);
    return () => {
      watch.disconnect();
      stop();
      window.removeEventListener("wheel", stop);
      window.removeEventListener("keydown", stop);
      window.removeEventListener("pointerdown", stop);
    };
  }, [distance]);

  const scrollTo = (top: number) => window.scrollTo({ top, behavior: "instant" });
  const isStill = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const onPointerDown = (e: PointerEvent) => {
    if (e.button || isStill()) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, scroll: window.scrollY, moving: false, trail: [] };
  };

  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moving) {
      if (Math.abs(e.clientX - d.x) < 8) return;
      d.moving = true;
      d.x = e.clientX;
      d.scroll = window.scrollY;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    d.trail = [...d.trail.slice(-5), { t: e.timeStamp, x: e.clientX }];
    scrollTo(d.scroll - (e.clientX - d.x));
  };

  const onPointerUp = (e: PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    const first = d?.trail[0];
    const last = d?.trail.at(-1);
    if (!d?.moving || !first || !last || e.timeStamp - last.t > 80) return;
    const velocity = (-(last.x - first.x) / Math.max(16, last.t - first.t)) * 1000;
    const top = (scene.current?.getBoundingClientRect().top ?? 0) + window.scrollY;
    coast.current = animate(window.scrollY, window.scrollY, {
      type: "inertia",
      velocity,
      timeConstant: 320,
      min: top,
      max: top + distance.get(),
      bounceStiffness: 260,
      bounceDamping: 34,
      onUpdate: scrollTo,
    });
  };

  return (
    <section ref={scene} id="latest" className="film" aria-labelledby="film-title">
      <div className="film-stage">
        <div className="wrap film-head">
          <h2 id="film-title" className="title">
            Fresh out of the camera
          </h2>
          <p className="hand film-hint" aria-hidden="true">
            pull the film
            <Doodle name="arrow" />
          </p>
        </div>
        <div
          className="film-window"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => (drag.current = null)}
        >
          <motion.ol ref={film} className="film-run" style={{ x }}>
            {latestAlbums.map((album, i) => (
              <li key={`${album.title}-${album.note}`} className="film-frame">
                <Frame frame={album.frame} sizes="(max-width: 760px) 84vw, 60vw" />
                <div className="film-caption">
                  <h3>{album.title}</h3>
                  {album.note && <p>{album.note}</p>}
                </div>
                <span className="film-number" aria-hidden="true">
                  {i + 1}
                </span>
              </li>
            ))}
          </motion.ol>
        </div>
      </div>
    </section>
  );
}
