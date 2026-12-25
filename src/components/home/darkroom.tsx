"use client";

import { useRef, useState, type PointerEvent } from "react";
import { Doodle } from "@/components/doodles/doodle";
import { Title } from "@/components/motion/title";
import { Edge } from "@/components/site/edge";
import { Frame } from "@/components/site/frame";
import type { Sample } from "@/content/home";

const line: Sample[] = ["02", "09", "04", "07", "03", "06", "01", "08"];
const lean = [-2.5, 1.8, -1.2, 2.6, 2, -2.2, 1.4, -1.8];

function Prints({ developed }: { developed?: boolean }) {
  return (
    <ul className={developed ? "dark-prints is-developed" : "dark-prints"}>
      {line.map((frame, i) => (
        <li key={frame} style={{ rotate: `${lean[i]}deg` }}>
          <i className="peg" />
          <Frame frame={frame} sizes="(max-width: 760px) 44vw, 23vw" />
        </li>
      ))}
    </ul>
  );
}

/** Prints hang as negatives. A torch develops whatever it touches; the cord turns on the light. */
export function Darkroom() {
  const room = useRef<HTMLDivElement>(null);
  const [lit, setLit] = useState(false);
  const shine = (e: PointerEvent<HTMLDivElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--x", `${e.clientX - b.left}px`);
    e.currentTarget.style.setProperty("--y", `${e.clientY - b.top}px`);
  };
  return (
    <section id="darkroom" className="dark" data-lit={lit || undefined} aria-labelledby="dark-title">
      <Edge paper="var(--color-night)" />
      <button type="button" className="cord" aria-pressed={lit} onClick={() => setLit(!lit)}>
        <span className="cord-lamp" aria-hidden="true" />
        <span className="cord-string" aria-hidden="true" />
        <span className="hand">{lit ? "lights off" : "pull me"}</span>
        <span className="sr-only">: develop every print</span>
      </button>
      <div className="wrap dark-head">
        <Title id="dark-title" mark="dark." draw="ring">Some photos wait in the dark.</Title>
        <p className="lead">Private albums stay undeveloped until you follow the club. Move the torch and take a peek at our drawings.</p>
      </div>
      <div ref={room} className="dark-room" data-play aria-hidden="true" onPointerMove={shine} onPointerDown={shine}>
        <span className="dark-wire" />
        <span className="dark-wire is-second" />
        <Prints />
        <Prints developed />
        <i className="torch" />
      </div>
      <Doodle name="bulb" className="dark-doodle" />
    </section>
  );
}
