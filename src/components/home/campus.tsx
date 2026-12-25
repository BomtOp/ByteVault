"use client";

import { motion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef, useState, type ReactNode } from "react";
import { Doodle } from "@/components/doodles/doodle";
import { Title } from "@/components/motion/title";
import { Edge } from "@/components/site/edge";
import { useStill } from "@/lib/use-still";

/** One sheet of paper. Nearer sheets slide further. */
function Sheet({ p, by, className, children }: { p: MotionValue<number>; by: number; className: string; children: ReactNode }) {
  const still = useStill();
  const x = useTransform(p, [0, 1], [`${by}%`, `${-by}%`]);
  return (
    <motion.div className={`sheet ${className}`} style={still ? undefined : { x }}>
      {children}
    </motion.div>
  );
}

const Cloud = ({ className }: { className: string }) => (
  <svg className={`cloud ${className}`} viewBox="0 0 200 90"><path d="M30 80C4 80 4 48 32 48C32 20 72 12 84 36C100 14 142 22 142 50C174 44 188 80 160 80Z" /></svg>
);

const flags = ["#ff3d35", "#ffc857", "#ffb0e4", "#3d5afe", "#fff3e0", "#8c52ff"];
const Bunting = () => (
  <svg className="bunting" viewBox="0 0 1600 130" preserveAspectRatio="xMidYMin slice">
    <path d="M0 22Q200 96 400 22Q600 96 800 22Q1000 96 1200 22Q1400 96 1600 22" fill="none" stroke="#1b1830" strokeWidth="4" />
    {Array.from({ length: 24 }, (_, i) => {
      const x = 34 + i * 66.5;
      const t = (x % 400) / 400;
      const y = 22 + 148 * t * (1 - t);
      return <path key={i} d={`M${x - 20} ${y}L${x + 20} ${y}L${x} ${y + 46}Z`} fill={flags[i % 6]} stroke="#1b1830" strokeWidth="4" strokeLinejoin="round" />;
    })}
  </svg>
);

/** A made-up college block, not a drawing of the real one. */
const Block = () => (
  <svg className="block" viewBox="0 0 900 420">
    <g stroke="#1b1830" strokeWidth="6" strokeLinejoin="round">
      <path d="M40 130H300V420H40Z" fill="#ff914d" /><path d="M600 130H860V420H600Z" fill="#ff914d" />
      <path d="M24 104H316V136H24Z" fill="#fff3e0" /><path d="M584 104H876V136H584Z" fill="#fff3e0" />
      <path d="M280 90H620V420H280Z" fill="#fff3e0" /><path d="M262 92L450 12L638 92Z" fill="#8c52ff" />
      <circle cx="450" cy="62" r="19" fill="#ffc857" />
      <path d="M392 420V300C392 220 508 220 508 300V420Z" fill="#1b1830" />
      {[320, 372, 516, 568].map((x) => <path key={x} d={`M${x} 124H${x + 14}V420H${x}Z`} fill="#ffd9a8" strokeWidth="4" />)}
    </g>
    <g className="windows" stroke="#1b1830" strokeWidth="5">
      {[70, 148, 226, 630, 708, 786].flatMap((x) => [172, 256, 340].map((y) => <rect key={`${x}-${y}`} x={x} y={y} width="46" height="50" rx="5" />))}
    </g>
    <path d="M300 178H600V212H300Z" fill="#ff3d35" stroke="#1b1830" strokeWidth="5" />
    <text x="450" y="204" textAnchor="middle" fontSize="25" fill="#fff3e0" className="font-fat">SHOOTING TODAY</text>
  </svg>
);

const Tree = ({ x, size, tone }: { x: number; size: number; tone: string }) => (
  <svg className="tree" style={{ left: `${x}%`, width: `${size}%` }} viewBox="0 0 140 200" stroke="#1b1830" strokeWidth="6" strokeLinejoin="round">
    <path d="M62 196L66 120H78L82 196Z" fill="#6b3a5c" />
    <path className="tree-top" d="M24 122C-2 112 4 74 28 70C22 34 56 14 74 32C98 8 130 32 118 66C144 78 138 118 108 122C92 138 44 138 24 122Z" fill={tone} />
  </svg>
);

const walkers: [string, number, number, number][] = [["bit", 4, 15, 0], ["friend", 19, 14, -0.4], ["snap", 36, 14, -0.7], ["mike", 53, 15, -0.2], ["dancer", 69, 14, -0.55], ["watt", 84, 14, -0.9]];

export function Campus() {
  const scene = useRef<HTMLElement>(null);
  const still = useStill();
  const [night, setNight] = useState(false);
  const { scrollYProgress: p } = useScroll({ target: scene, offset: ["start end", "end start"] });
  const parade = useTransform(p, [0.15, 0.9], ["-38%", "26%"]);

  return (
    <section ref={scene} id="campus" className="campus" data-night={night || undefined} aria-labelledby="campus-title">
      <Edge paper="var(--sky)" />
      <div className="wrap campus-head">
        <Title id="campus-title" mark="campus.">All over campus.</Title>
        <p className="lead">Day or night, if something is happening, somebody is filming it.</p>
      </div>
      <button type="button" className="sky" aria-pressed={night} aria-label="Night" onClick={() => setNight(!night)}>
        <span className="sky-sun"><Doodle name="sun" weight={5} /></span>
        <span className="sky-moon" />
      </button>
      <div className="land" aria-hidden="true">
        <div className="stars">
          {(["star", "spark", "star", "spark", "star"] as const).map((name, i) => <Doodle key={i} name={name} weight={6} className={`st${i}`} />)}
          <i className="firework f0" /><i className="firework f1" /><i className="firework f2" />
        </div>
        <Sheet p={p} by={2} className="s-sky"><Cloud className="cloud-a" /><Cloud className="cloud-b" /><Cloud className="cloud-c" /></Sheet>
        <Sheet p={p} by={3} className="s-far">
          <svg viewBox="0 0 1600 300" preserveAspectRatio="none"><path d="M0 300V170C90 90 170 80 250 150C330 60 470 40 560 140C650 90 700 100 760 150C860 30 1010 40 1080 150C1180 80 1270 90 1330 160C1420 90 1520 100 1600 170V300Z" /></svg>
        </Sheet>
        <Sheet p={p} by={5} className="s-mid"><Tree x={9} size={13} tone="#e0466f" /><Tree x={78} size={14} tone="#ff8fc4" /><Block /></Sheet>
        <Sheet p={p} by={8} className="s-near">
          <svg viewBox="0 0 1600 300" preserveAspectRatio="none"><path d="M0 300V90C200 40 330 90 520 80C760 70 900 30 1120 70C1300 100 1450 50 1600 80V300Z" /></svg>
          <Tree x={2} size={13} tone="#ff8fc4" /><Tree x={86} size={12} tone="#e0466f" />
        </Sheet>
        <Bunting />
        <motion.div className="parade" style={still ? { x: "0%" } : { x: parade }}>
          {walkers.map(([id, left, size, delay]) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={id} src={`/crew/${id}.webp`} width={400} height={500} alt="" loading="lazy" style={{ left: `${left}%`, width: `${size}%`, animationDelay: `${delay}s` }} />
          ))}
        </motion.div>
      </div>
    </section>
  );
}
