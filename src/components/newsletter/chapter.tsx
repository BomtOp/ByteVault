"use client";

import { motion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef, type CSSProperties, type RefObject } from "react";
import { Edge } from "@/components/site/edge";
import { spread, type Issue, type Move, type Part } from "@/features/issues/issue";
import { between } from "@/lib/motion";
import { useStill } from "@/lib/use-still";
import { ReadButton, useReader } from "./reader";
import { Sheet } from "./sheet";
import { Strips } from "./strips";

type Scene = { issue: Issue; pages: number[]; progress: MotionValue<number> };
const swing = (i: number) => [-5, 3.5, -2, 5, -3.5, 2][i % 6]!;

/**
 * Pages in a scene are for the eye and the pointer. Everyone else has the button above,
 * and every page again in the finder, where none of them moves.
 */
function Leaf({ issue, page, sizes = "(max-width: 760px) 62vw, 30vw" }: { issue: Issue; page: number; sizes?: string }) {
  const open = useReader();
  const box = useRef<HTMLButtonElement>(null);
  return <button ref={box} type="button" tabIndex={-1} className="leaf" onClick={() => open(page, box.current)}><Sheet issue={issue} page={page} sizes={sizes} /></button>;
}

/** Long row pulled sideways, each page bobbing on its own wave. */
function Run({ issue, pages, progress }: Scene) {
  const x = useTransform(progress, (p) => `calc(${-p} * (100% - 100vw))`);
  return <motion.div className="run" style={{ x }}>{pages.map((page, i) => <Bob key={page} {...{ issue, page, i, progress }} />)}</motion.div>;
}
function Bob({ issue, page, i, progress }: { issue: Issue; page: number; i: number; progress: MotionValue<number> }) {
  const y = useTransform(progress, (p) => `${Math.sin(p * 9 + i * 1.25) * 5.5}svh`);
  const rotate = useTransform(progress, (p) => Math.sin(p * 9 + i * 1.25 + 0.9) * 5);
  return <motion.div style={{ y, rotate }}><Leaf issue={issue} page={page} /></motion.div>;
}

/** A magazine lying open. Scrolling turns its pages. */
function Book({ issue, pages, progress }: Scene) {
  const leaves = Math.floor(pages.length / 2);
  return (
    <div className="book">
      <div className="book-in">
        {Array.from({ length: leaves }, (_, i) => <Turning key={i} {...{ issue, progress, i, leaves }} front={pages[i * 2]!} back={pages[i * 2 + 1]!} />)}
      </div>
    </div>
  );
}
function Turning({ issue, front, back, i, leaves, progress }: { issue: Issue; front: number; back: number; i: number; leaves: number; progress: MotionValue<number> }) {
  const turned = useTransform(progress, (p) => {
    const t = between(p * leaves, i + 0.12, i + 0.92);
    return t * t * (3 - 2 * t);
  });
  const rotateY = useTransform(turned, (t) => t * -180);
  // Past the middle it lies on the other pile, so its place in the stack turns round.
  const zIndex = useTransform(turned, (t) => (t > 0.5 ? i + 1 : leaves * 2 - i));
  const shade = useTransform(turned, (t) => Math.sin(t * Math.PI) * 0.45);
  const sizes = "(max-width: 760px) 46vw, 36vw";
  return (
    <motion.div className="turning" style={{ rotateY, zIndex }}>
      <div><Leaf issue={issue} page={front} sizes={sizes} /><motion.i style={{ opacity: shade }} /></div>
      <div className="is-back"><Leaf issue={issue} page={back} sizes={sizes} /><motion.i style={{ opacity: shade }} /></div>
    </motion.div>
  );
}

/** A leaning wall of pages whose columns slide past each other. */
function Wall({ issue, pages, progress }: Scene) {
  const columns = [0, 1, 2, 3].map((c) => pages.filter((_, i) => i % 4 === c));
  return <div className="wall-3d">{columns.map((column, c) => <Column key={c} {...{ issue, column, c, progress }} />)}</div>;
}
function Column({ issue, column, c, progress }: { issue: Issue; column: number[]; c: number; progress: MotionValue<number> }) {
  const y = useTransform(progress, [0, 1], c % 2 ? ["-46%", "2%"] : ["2%", "-46%"]);
  return <motion.div style={{ y }}>{column.map((page) => <Leaf key={page} issue={issue} page={page} sizes="(max-width: 760px) 40vw, 24vw" />)}</motion.div>;
}

/** Pages thrown onto the table one after another. */
function Deal({ issue, pages, progress }: Scene) {
  return <div className="deal">{pages.map((page, i) => <Dealt key={page} {...{ issue, page, i, progress }} of={pages.length} />)}</div>;
}
function Dealt({ issue, page, i, of, progress }: { issue: Issue; page: number; i: number; of: number; progress: MotionValue<number> }) {
  const there = useTransform(progress, (p) => 1 - (1 - between(p * (of + 0.6), i - 0.7, i + 0.6)) ** 3);
  const y = useTransform(there, (t) => `${(1 - t) * 110}svh`);
  const rotate = useTransform(there, (t) => swing(i) + (1 - t) * (i % 2 ? 60 : -60));
  const left = of === 1 ? 50 : (i / (of - 1)) * 100;
  return <motion.div style={{ y, rotate, left: `${left}%`, translateX: `${-left}%` }}><Leaf issue={issue} page={page} /></motion.div>;
}

/** Two or three pages opening like a hand of cards. */
function Fan({ issue, pages, progress }: Scene) {
  return <div className="fan">{pages.map((page, i) => <Card key={page} {...{ issue, page, progress }} side={i - (pages.length - 1) / 2} />)}</div>;
}
function Card({ issue, page, side, progress }: { issue: Issue; page: number; side: number; progress: MotionValue<number> }) {
  const x = useTransform(progress, (p) => `${side * 82 * between(p, 0.15, 0.75)}%`);
  const rotate = useTransform(progress, (p) => side * 9 * between(p, 0.15, 0.75));
  const y = useTransform(progress, (p) => `${Math.abs(side) * 7 * between(p, 0.15, 0.75)}%`);
  return <motion.div style={{ x, y, rotate }}><Leaf issue={issue} page={page} /></motion.div>;
}

const scenes = { run: Run, book: Book, wall: Wall, deal: Deal, fan: Fan };
const most = { run: 14, book: 12, wall: 24, deal: 8, fan: 3 };

export function Chapter({ issue, part, number, move, tone }: { issue: Issue; part: Part; number: number; move: Move; tone: string }) {
  const track = useRef<HTMLDivElement>(null);
  const count = part.last - part.page + 1;
  const pages = move === "book" ? spread(part.page, Math.min(part.last, part.page + most.book - 1), most.book) : spread(part.page, part.last, most[move]);
  return (
    <section id={`chapter-${number}`} className={`chapter is-${tone}`} aria-labelledby={`chapter-${number}-title`}>
      <Edge paper="var(--paper)" />
      <div className="wrap chapter-head">
        <Strips id={`chapter-${number}-title`} text={part.title} />
        <div>
          <p className="chapter-range">{count === 1 ? `Page ${part.page}` : `Pages ${part.page} to ${part.last}`}</p>
          {part.note && <p>{part.note}</p>}
          <ReadButton page={part.page} className="small">{count === 1 ? "Read this page" : "Read this part"}</ReadButton>
        </div>
      </div>
      <div ref={track} className={`track is-${move}`} style={{ "--n": pages.length } as CSSProperties} aria-hidden="true">
        <Stage {...{ issue, pages, move, track }} />
      </div>
    </section>
  );
}

function Stage({ issue, pages, move, track }: { issue: Issue; pages: number[]; move: Move; track: RefObject<HTMLDivElement | null> }) {
  const still = useStill();
  const { scrollYProgress } = useScroll({ target: track, offset: move === "fan" ? ["start end", "end end"] : ["start start", "end end"] });
  const Moving = scenes[move];
  return <div className="stage">{still ? <div className="still-row">{pages.map((page) => <Leaf key={page} issue={issue} page={page} />)}</div> : <Moving issue={issue} pages={pages} progress={scrollYProgress} />}</div>;
}
