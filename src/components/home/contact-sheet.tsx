"use client";

import { motion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import { Doodle } from "@/components/doodles/doodle";
import { Lettering } from "@/components/motion/lettering";
import { Frame } from "@/components/site/frame";
import type { Sample } from "@/content/home";
import { site } from "@/content/site";
import { between, pushIn, zoomStyle } from "@/lib/motion";

const COLUMNS = 7;
const ROWS = 5;
const CHOSEN: Sample = "01";
const others: Sample[] = ["04", "07", "02", "09", "05", "03", "10", "06", "08"];

const cells = Array.from({ length: COLUMNS * ROWS }, (_, i) => ({
  number: i + 1,
  // Stepping by 4 through 9 pictures keeps neighbours different in both directions.
  frame: others[(i * 4 + Math.floor(i / COLUMNS)) % others.length]!,
  chosen: i === Math.floor((COLUMNS * ROWS) / 2),
}));

/**
 * The wall and the chosen frame share one centre and one zoom value. Each cell
 * has the screen's own shape, so the chosen frame ends exactly full screen.
 */
export function ContactSheet() {
  const scene = useRef<HTMLElement>(null);
  const { scrollYProgress: p } = useScroll({ target: scene, offset: ["start start", "end end"] });
  const zoom = useTransform(p, pushIn);
  const wall = useTransform(p, [0.3, 0.56], [1, 0]);
  const intro = useTransform(p, [0.02, 0.2], [1, 0]);
  const introY = useTransform(p, [0, 0.2], ["0%", "-14%"]);
  const introState = useTransform(p, (v) => (v > 0.2 ? "hidden" : "visible"));
  const mark = useTransform(p, [0.02, 0.14], [1, 0]);
  const shade = useTransform(p, [0.52, 0.68], [0, 0.62]);
  const create = useTransform(p, (v) => between(v, 0.62, 0.74));
  const communicate = useTransform(p, (v) => between(v, 0.74, 0.92));

  return (
    <section ref={scene} id="top" className="sheet" aria-labelledby="sheet-title">
      <div className="sheet-stage">
        <motion.div className="sheet-wall" style={zoomStyle(zoom, { opacity: wall })} aria-hidden="true">
          {cells.map(({ number, frame, chosen }) => (
            <div key={number} className="sheet-cell">
              <span className="sheet-edge">
                BV 400 <b>{number}</b>
              </span>
              {!chosen && <Frame frame={frame} sizes="(max-width: 760px) 42vw, 22vw" />}
            </div>
          ))}
        </motion.div>

        <motion.div className="sheet-chosen" style={zoomStyle(zoom)}>
          {/* The small copy paints at once. The full one lands on top before the zoom needs it. */}
          <Frame frame={CHOSEN} sizes="1px" eager="first" />
          <Frame frame={CHOSEN} sizes="100vw" eager="later" />
          <motion.span className="sheet-shade" style={{ opacity: shade }} />
        </motion.div>

        <motion.div className="sheet-mark" style={{ opacity: mark }} aria-hidden="true">
          <Doodle name="ring" weight={3.5} stretch drawn />
          <span className="hand">this one!</span>
        </motion.div>

        <div className="sheet-tagline" aria-hidden="true">
          <Lettering word="create" progress={create} />
          <Lettering word="communicate" progress={communicate} />
        </div>

        <motion.div className="sheet-intro" style={{ opacity: intro, y: introY, visibility: introState }}>
          <div className="wrap">
            <h1 id="sheet-title" className="display">
              St. Martin&rsquo;s, frame by frame
            </h1>
            <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-5">
              <p className="max-w-[25em] text-lg text-balance">
                The photo archive of {site.club}, the CSE media club at {site.college}.
              </p>
              <a href="#latest" className="button">
                See the latest albums
              </a>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Shown instead of the zoom when the visitor asks for less motion. */}
      <div className="sheet-still">
        <Frame frame={CHOSEN} sizes="100vw" />
        <p className="hand">Create. Communicate.</p>
      </div>
      <p className="sr-only">Create. Communicate.</p>
    </section>
  );
}
