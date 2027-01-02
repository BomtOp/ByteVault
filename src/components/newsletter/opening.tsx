"use client";

import { motion, useMotionValue, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";
import Link from "next/link";
import { useRef, type PointerEvent } from "react";
import { spread, type Issue } from "@/features/issues/issue";
import { between } from "@/lib/motion";
import { useStill } from "@/lib/use-still";
import { ReadButton, useReader } from "./reader";
import { Sheet } from "./sheet";

const burst = 14;
/** The same uneven numbers every time, so the server and the browser agree. */
const uneven = (i: number) => ((i * 7919) % 97) / 97;

/** One page flying out from behind the cover, and past the edge of the screen. */
function Flyer({ issue, page, i, progress }: { issue: Issue; page: number; i: number; progress: MotionValue<number> }) {
  const angle = ((i + 0.5) / burst) * Math.PI * 2 - Math.PI / 2;
  const late = uneven(i) * 0.16;
  const out = useTransform(progress, (p) => between(p, late, 0.84 + late) ** 1.7);
  const x = useTransform(out, (o) => `${Math.cos(angle) * (13 + o * 92)}vmax`);
  const y = useTransform(out, (o) => `${Math.sin(angle) * (11 + o * 80)}vmax`);
  const scale = useTransform(out, (o) => 0.62 + o * 1.5);
  const rotate = useTransform(out, (o) => (uneven(i + 3) - 0.5) * 44 + o * (i % 2 ? 70 : -70));
  return (
    <motion.div className="flyer" style={{ x, y, scale, rotate }}>
      <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", bounce: 0.3, duration: 0.9, delay: 0.35 + i * 0.035 }}>
        <Sheet issue={issue} page={page} sizes="(max-width: 760px) 40vw, 20vw" eager />
      </motion.div>
    </motion.div>
  );
}

/** The cover, with the whole issue bursting out from behind it as you scroll. */
export function Opening({ issue, others }: { issue: Issue; others: Issue[] }) {
  const scene = useRef<HTMLElement>(null);
  const cover = useRef<HTMLButtonElement>(null);
  const still = useStill();
  const open = useReader();
  const { scrollYProgress } = useScroll({ target: scene, offset: ["start start", "end end"] });
  const [px, py] = [useMotionValue(0), useMotionValue(0)];
  const [rotateY, rotateX] = [useSpring(px, { stiffness: 140, damping: 16 }), useSpring(py, { stiffness: 140, damping: 16 })];
  const rays = useTransform(scrollYProgress, [0, 1], [0, 75]);
  const grow = useTransform(scrollYProgress, [0, 0.7, 1], [1, 1.12, 1.12]);
  const wide = useTransform(scrollYProgress, [0, 0.8], [1, 1.12]);
  const pages = spread(2, Math.max(2, issue.titles.length), burst);
  const tilt = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || still) return;
    px.set((e.clientX / window.innerWidth - 0.5) * 30);
    py.set((0.5 - e.clientY / window.innerHeight) * 22);
  };
  return (
    <section ref={scene} className="opening" aria-labelledby="issue-name">
      <div className="opening-stage" onPointerMove={tilt} onPointerLeave={() => { px.set(0); py.set(0); }}>
        <motion.i className="opening-rays" aria-hidden="true" style={{ rotate: rays }} />
        <i className="opening-dots" aria-hidden="true" />
        <h1 id="issue-name" className="opening-name" style={{ "--letters": issue.name.length } as React.CSSProperties}>
          <span className="sr-only">{issue.name}{issue.edition && `, ${issue.edition}`}</span>
          <motion.span aria-hidden="true" style={{ scale: wide }}>
            {[...issue.name].map((letter, i) => (
              <motion.b key={i} initial={{ y: "110%", rotate: 14 }} animate={{ y: 0, rotate: 0 }} transition={{ type: "spring", bounce: 0.35, duration: 0.8, delay: i * 0.035 }}>{letter === " " ? "\u00a0" : letter}</motion.b>
            ))}
          </motion.span>
        </h1>
        <div className="opening-middle">
          <div aria-hidden="true">{!still && pages.map((page, i) => <Flyer key={i} issue={issue} page={page} i={i} progress={scrollYProgress} />)}</div>
          <motion.button ref={cover} type="button" className="opening-cover" style={{ rotateX, rotateY, scale: grow }} onClick={() => open(1, cover.current)} initial={{ y: "60vh", rotate: -14 }} animate={{ y: 0, rotate: -2 }} transition={{ type: "spring", bounce: 0.28, duration: 1 }}>
            <Sheet issue={issue} page={1} sizes="(max-width: 760px) 66vw, 32vw" alt={`Open the cover of ${issue.name}`} eager />
          </motion.button>
        </div>
        <div className="wrap opening-foot">
          <div className="opening-issues">
            <p>{[issue.label, `${issue.titles.length} pages`].filter(Boolean).join(", ")}</p>
            {others.length > 0 && (
              <nav aria-label="Other issues">
                {others.slice(0, 2).map((o) => <Link key={o.slug} href={`/newsletter/${o.slug}`}>{o.label ?? o.edition ?? o.name}</Link>)}
                {others.length > 2 && <a href="#others-title">All issues</a>}
              </nav>
            )}
          </div>
          <div>
            <ReadButton page={1}>Read it</ReadButton>
            <a href="#find" className="button is-paper">Find a name</a>
          </div>
        </div>
      </div>
    </section>
  );
}
