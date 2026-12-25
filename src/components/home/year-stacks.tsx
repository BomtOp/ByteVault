"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useRef, useState } from "react";
import { Scatter, type Mark } from "@/components/doodles/scatter";
import { Title } from "@/components/motion/title";
import { Edge } from "@/components/site/edge";
import { Cover } from "@/components/site/cover";
import { shelves } from "@/content/home";
import { settle, thrown } from "@/lib/motion";

const lean = [-5, 3, -2, 6];
const marks: Mark[] = [["camera", 85, 7, 6.4, "purple", 9], ["star", 73, 15, 3.4, "red", -12], ["spiral", 2, 52, 4, "red"], ["spark", 95, 56, 3.8, "purple"], ["smile", 4, 88, 4, "purple", -10]];

export function YearStacks() {
  const [open, setOpen] = useState<string | null>(null);
  const table = useRef<HTMLDivElement>(null);
  const shelf = shelves.find((s) => s.id === open);

  return (
    <section id="years" className="years" aria-labelledby="years-title">
      <Edge paper="var(--paper-years)" />
      <Scatter marks={marks} />
      <div className="wrap">
        <Title id="years-title" mark="year," draw="ring">Pick a year, spread it out.</Title>

        <div className="years-tabs" role="group" aria-label="Academic years">
          {shelves.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-expanded={open === s.id}
              aria-controls="years-table"
              onClick={() => setOpen(open === s.id ? null : s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div ref={table} id="years-table" className="years-table" data-play data-open={open ? "" : undefined}>
          {shelves.map((s, column) =>
            s.albums.map((album, i) => {
              const isOpen = open === s.id;
              const aside = open !== null && !isOpen;
              return (
                <motion.div
                  key={`${s.id}-${album.title}`}
                  className={`print print-${i} stack-${column}`}
                  data-place={isOpen ? "spread" : aside ? "aside" : "stacked"}
                  layout="position"
                  transition={{ layout: { ...settle, delay: isOpen ? i * 0.045 : 0 } }}
                  style={{ zIndex: isOpen ? 10 + i : i }}
                >
                  <motion.div
                    className="print-turn"
                    initial={false}
                    animate={{ rotate: isOpen ? lean[i]! / 3 : lean[i]! + column * 2 - 2, scale: aside ? 0.94 : 1 }}
                    transition={thrown}
                  >
                    <motion.figure
                      className="print-card"
                      drag={isOpen}
                      dragConstraints={table}
                      dragElastic={0.2}
                      dragSnapToOrigin
                      dragTransition={{ bounceStiffness: 320, bounceDamping: 28 }}
                      whileDrag={{ scale: 1.04, zIndex: 30 }}
                      onClick={() => !isOpen && setOpen(s.id)}
                    >
                      {isOpen && i === 0 && <span className="tape" aria-hidden="true" />}
                      <Cover album={album} sizes="(max-width: 760px) 46vw, 25vw" />
                      <figcaption className="hand" aria-hidden={!isOpen}>
                        {isOpen ? <Link href={`/events/${album.id}`} draggable={false}>{album.title}</Link> : i === 3 ? s.label : ""}
                      </figcaption>
                    </motion.figure>
                  </motion.div>
                </motion.div>
              );
            }),
          )}
        </div>
        <p className="years-all">
          <Link href="/archive" className="button">See every album</Link>
        </p>
        <p className="sr-only" aria-live="polite">
          {shelf ? `${shelf.label}: ${shelf.albums.map((a) => a.title).join(", ")}` : ""}
        </p>
      </div>
    </section>
  );
}
