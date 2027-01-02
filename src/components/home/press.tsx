"use client";

import { motion, useScroll, useTransform, type MotionValue } from "motion/react";
import Link from "next/link";
import { useRef } from "react";
import { poster } from "@/components/newsletter/font";
import { Sheet } from "@/components/newsletter/sheet";
import { Strips } from "@/components/newsletter/strips";
import { Edge } from "@/components/site/edge";
import { spread, type IssueCover } from "@/features/issues/issue";
import { between } from "@/lib/motion";
import "@/components/newsletter/newsletter.css";

function Fanned({ issue, page, i, of, progress }: { issue: IssueCover; page: number; i: number; of: number; progress: MotionValue<number> }) {
  const side = i - (of - 1) / 2;
  const open = useTransform(progress, (p) => between(p, 0.25, 0.62));
  const x = useTransform(open, (o) => `${side * 25 * o}%`);
  const rotate = useTransform(open, (o) => side * 9 * o);
  return <motion.div style={{ x, rotate }}><Sheet issue={issue} page={page} sizes="(max-width: 760px) 50vw, 24vw" /></motion.div>;
}

/** The newest newsletter: its pages fan out from behind the cover as it comes by. */
export function Press({ issue }: { issue: IssueCover }) {
  const box = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: box, offset: ["start end", "end start"] });
  const turn = useTransform(scrollYProgress, [0, 1], [-20, 60]);
  const pages = spread(2, Math.max(2, issue.count), 6);
  return (
    <section ref={box} id="newsletter" className={`press ${poster.variable}`} aria-labelledby="press-title">
      <Edge paper="var(--n-blue)" />
      <div className="press-clip" aria-hidden="true"><motion.i className="opening-rays" style={{ rotate: turn }} /></div>
      <div className="wrap press-in">
        <div>
          <Strips id="press-title" text="Hot off the press." />
          <p className="lead"><strong>{issue.name}</strong>{issue.label && `, ${issue.label}`}. {issue.summary ?? `All ${issue.count} pages.`}</p>
          <Link href="/newsletter" className="button">Read the newsletter</Link>
        </div>
        <Link href="/newsletter" className="press-fan" tabIndex={-1} aria-hidden="true">
          {pages.map((page, i) => <Fanned key={i} {...{ issue, page, i }} of={pages.length} progress={scrollYProgress} />)}
          <div className="is-cover"><Sheet issue={issue} page={1} sizes="(max-width: 760px) 56vw, 28vw" /></div>
        </Link>
      </div>
    </section>
  );
}
