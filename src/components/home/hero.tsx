"use client";

import { AnimatePresence, motion, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Scatter, type Mark } from "@/components/doodles/scatter";
import { Edge } from "@/components/site/edge";
import { crew } from "@/content/crew";
import { site } from "@/content/site";
import { useStill } from "@/lib/use-still";

const marks: Mark[] = [
  ["crown", 6, 17, 4.6, "rose", -10], ["spark", 26, 60, 3.4, "purple"], ["mic", 4, 50, 4.4, "red", -12], ["bolt", 91, 18, 4.4, "orange", 12],
  ["heart", 70, 58, 3.4, "rose", 14], ["camera", 92, 48, 4.8, "purple", 8], ["bulb", 15, 34, 4, "blue", -8], ["squiggle", 82, 36, 4.2, "red"],
];

/** Scrolling calls each of the crew to the front, while their kit orbits the stage. */
export function Hero() {
  const scene = useRef<HTMLElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<{ set(progress: number, lead: number): void; dispose(): void } | null>(null);
  const still = useStill();
  const [reached, setLead] = useState(0);
  const [flat, setFlat] = useState(false);
  const lead = still ? 0 : reached;
  const { scrollYProgress } = useScroll({ target: scene, offset: ["start start", "end end"] });
  const rays = useTransform(scrollYProgress, [0, 1], [0, 80]);

  useMotionValueEvent(scrollYProgress, "change", (p) => {
    const next = Math.min(crew.length - 1, Math.max(0, Math.floor(p * crew.length)));
    setLead(next);
    if (!still) stage.current?.set(p, next);
  });

  useEffect(() => {
    let off = false;
    import("@/three/hero")
      .then(({ createHero }) => {
        if (off || !canvas.current || !surface.current) return;
        stage.current = createHero({ canvas: canvas.current, surface: surface.current, still, onReady: () => undefined });
      })
      .catch(() => setFlat(true)); // No WebGL: show the crew as pictures.
    return () => {
      off = true;
      stage.current?.dispose();
      stage.current = null;
    };
  }, [still]);

  return (
    <section ref={scene} id="top" className="hero" aria-labelledby="hero-title">
      <div className="hero-stage" ref={surface}>
        <motion.svg className="hero-rays" viewBox="-500 -500 1000 1000" aria-hidden="true" style={still ? undefined : { rotate: rays }}>
          {Array.from({ length: 16 }, (_, i) => (
            <path key={i} d="M0 0L-72 -720L72 -720Z" transform={`rotate(${i * 22.5})`} />
          ))}
        </motion.svg>
        <Scatter marks={marks} />
        <h1 id="hero-title" className="logo" aria-label="Byte Vault">
          {["Byte", "Vault"].map((text, w) => (
            <span key={text} className="logo-word" aria-hidden="true">
              {[...text].map((letter, i) => (
                <motion.span
                  key={i}
                  className={`logo-letter l${w * 4 + i}`}
                  data-letter={letter}
                  whileHover={{ y: "-9%", rotate: i % 2 ? 9 : -9, scale: 1.06 }}
                  transition={{ type: "spring", bounce: 0.6, duration: 0.6 }}
                >
                  {letter}
                </motion.span>
              ))}
            </span>
          ))}
        </h1>
        <div className="hero-floor" aria-hidden="true">
          <Edge paper="var(--paper-deep)" />
        </div>
        <canvas ref={canvas} className="hero-canvas" aria-hidden="true" />
        {flat && (
          <div className="hero-flat" aria-hidden="true">
            {crew.map((c) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={c.id} src={`/crew/${c.id}.webp`} width={400} height={500} alt="" />
            ))}
          </div>
        )}
        <div className="wrap hero-foot">
          <p className="hero-line" aria-hidden="true">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={lead}
                initial={{ y: "80%", opacity: 0, rotate: 4 }}
                animate={{ y: 0, opacity: 1, rotate: 0 }}
                exit={{ y: "-70%", opacity: 0, transition: { duration: 0.15 } }}
                transition={{ type: "spring", bounce: 0.35, duration: 0.6 }}
              >
                {crew[lead]!.line}
              </motion.span>
            </AnimatePresence>
          </p>
          <p className="hero-about">
            The photo archive of {site.club}, the CSE media club at {site.college}.
          </p>
          <div className="hero-actions">
            <a href="#latest" className="button">See the albums</a>
            <a href="#unlock" className="button line">How to unlock</a>
          </div>
        </div>
      </div>
    </section>
  );
}
