"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Doodle } from "@/components/doodles/doodle";
import { Title } from "@/components/motion/title";
import { Edge } from "@/components/site/edge";
import { site } from "@/content/site";

/** The club's own artwork, unaltered. It is small, so it is never shown above its real size. */
const logos = [
  { src: "/brand/byte-club.png", width: 205, height: 144, alt: "Byte Club logo" },
  { src: "/brand/department-cse.png", width: 202, height: 214, alt: "Department of CSE, St. Martin's Engineering College" },
];
const pens = [["Cream", "#fff3e0"], ["Yellow", "#ffc629"], ["Pink", "#ff8fbe"], ["Red", "#ff6a4a"], ["Sky", "#7fd0ff"]] as const;

/** A wall to draw on. Nothing is sent or kept: it is gone when the page closes. */
function Wall() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [pen, setPen] = useState(1);
  const [used, setUsed] = useState(false);
  const last = useRef<[number, number] | null>(null);

  useEffect(() => {
    const el = canvas.current!;
    const fit = () => {
      const density = Math.min(devicePixelRatio, 2);
      const [w, h] = [Math.round(el.clientWidth * density), Math.round(el.clientHeight * density)];
      if (!w || (el.width === w && el.height === h)) return;
      const old = document.createElement("canvas");
      old.width = el.width;
      old.height = el.height;
      if (el.width && el.height) old.getContext("2d")!.drawImage(el, 0, 0);
      el.width = w;
      el.height = h;
      const ink = el.getContext("2d")!;
      if (old.width) ink.drawImage(old, 0, 0);
      ink.scale(density, density);
      ink.lineCap = ink.lineJoin = "round";
    };
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const at = (e: PointerEvent): [number, number] => {
    const b = canvas.current!.getBoundingClientRect();
    return [e.clientX - b.left, e.clientY - b.top];
  };
  const draw = (e: PointerEvent) => {
    if (!last.current) return;
    const ink = canvas.current!.getContext("2d")!;
    const [x, y] = at(e);
    ink.strokeStyle = pens[pen]![1];
    ink.lineWidth = 8;
    ink.beginPath();
    ink.moveTo(...last.current);
    ink.lineTo(x + 0.01, y);
    ink.stroke();
    last.current = [x, y];
  };

  return (
    <div className="wall-board" data-play>
      <canvas
        ref={canvas}
        aria-label="Wall to draw on"
        role="img"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          last.current = at(e);
          setUsed(true);
          draw(e);
        }}
        onPointerMove={draw}
        onPointerUp={() => (last.current = null)}
        onPointerCancel={() => (last.current = null)}
      />
      {!used && <p className="hand wall-hint" aria-hidden="true">you were here</p>}
      <div className="wall-pens" role="group" aria-label="Pens">
        {pens.map(([name, color], i) => (
          <button key={name} type="button" aria-label={name} aria-pressed={pen === i} style={{ background: color }} onClick={() => setPen(i)} />
        ))}
        <button
          type="button"
          className="wall-wipe"
          onClick={() => {
            const el = canvas.current!;
            el.getContext("2d")!.clearRect(0, 0, el.width, el.height);
            setUsed(false);
          }}
        >
          Wipe
        </button>
      </div>
    </div>
  );
}

export function SignOff() {
  const yard = useRef<HTMLDivElement>(null);
  return (
    <footer id="wall" className="signoff">
      <Edge paper="var(--paper-deep)" />
      <div className="wrap wall">
        <div>
          <Title id="wall-title" mark="wall.">Sign the wall.</Title>
          <p className="lead">Pick a pen and leave a doodle. It stays on your screen only.</p>
          <ul className="signoff-logos">
            {logos.map((logo) => (
              <li key={logo.src}>
                <span className="tape" aria-hidden="true" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img {...logo} alt={logo.alt} loading="lazy" decoding="async" />
              </li>
            ))}
          </ul>
        </div>
        <Wall />
      </div>

      <div ref={yard} className="yard" data-play aria-hidden="true">
        {[..."ByteVault"].map((letter, i) => (
          <motion.span
            key={i}
            className={`logo-letter l${i}`}
            data-letter={letter}
            initial={{ y: "-70%", rotate: i % 2 ? 24 : -24, opacity: 0 }}
            whileInView={{ y: 0, rotate: 0, opacity: 1 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ type: "spring", bounce: 0.55, duration: 1, delay: i * 0.05 }}
            drag
            dragConstraints={yard}
            dragSnapToOrigin
            dragElastic={0.5}
            dragTransition={{ bounceStiffness: 240, bounceDamping: 11 }}
            whileDrag={{ scale: 1.1, zIndex: 5 }}
          >
            {letter}
          </motion.span>
        ))}
        <p className="hand yard-hint">throw a letter <Doodle name="arrow" weight={6} /></p>
      </div>

      <div className="wrap signoff-foot">
        <p>
          {site.club}, the CSE media club
          <br />
          {site.college}, {site.city}
          <br />
          <Link href="/privacy">Privacy</Link>
        </p>
        <p>The drawn scenes on this page hold the place until the club adds its photographs.</p>
        <a href={site.instagram.url} target="_blank" rel="noreferrer" className="button">
          @{site.instagram.handle}
        </a>
      </div>
    </footer>
  );
}
