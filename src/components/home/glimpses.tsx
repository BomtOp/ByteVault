"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { Scatter, type Mark } from "@/components/doodles/scatter";
import { Title } from "@/components/motion/title";
import { Cover } from "@/components/site/cover";
import { Edge } from "@/components/site/edge";
import { glimpses } from "@/content/home";
import { thrown } from "@/lib/motion";

const lean = [-2.4, 1.6, -1.2, 2.2, 1.8, -1.8, 2.4, -1.4];
const marks: Mark[] = [["heart", 90, 4, 4.6, "red", 12], ["spark", 1.5, 38, 3.4, "purple"], ["star", 96, 62, 3.6, "purple", -10], ["smile", 2, 92, 4, "red", -8]];

function mixed<T>(things: T[]): T[] {
  const left = [...things];
  return things.map(() => left.splice(Math.floor(Math.random() * left.length), 1)[0]!);
}

/** The older albums, one print each. */
export function Glimpses() {
  const [prints, setPrints] = useState(glimpses);
  return (
    <section id="glimpses" className="glimpses" aria-labelledby="glimpses-title">
      <Edge paper="var(--paper-film)" />
      <Scatter marks={marks} />
      <div className="wrap">
        <div className="glimpses-head">
          <Title id="glimpses-title" mark="glimpses.">A few more glimpses.</Title>
          <button type="button" className="button" onClick={() => setPrints(mixed)}>Mix them up</button>
        </div>
        <motion.ul className="glimpses-run" data-play layoutScroll>
          {prints.map((album) => (
            <motion.li key={album.id} layout="position" transition={{ layout: thrown }}>
              <div className="glimpse" style={{ rotate: `${lean[glimpses.indexOf(album) % lean.length]}deg` }}>
                <Cover album={album} sizes="(max-width: 760px) 62vw, 22vw" />
                <h3 className="hand"><Link href={`/events/${album.id}`} className="cover-link" draggable={false}>{album.title}</Link></h3>
              </div>
            </motion.li>
          ))}
        </motion.ul>
      </div>
    </section>
  );
}
