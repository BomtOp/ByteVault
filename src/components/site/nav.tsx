"use client";

import { motion, useScroll } from "motion/react";
import { useEffect, useState } from "react";
import { site } from "@/content/site";
import { settle } from "@/lib/motion";

const links = [
  ["crew", "Crew"],
  ["latest", "Latest"],
  ["years", "Years"],
  ["unlock", "Unlock"],
] as const;

export function Nav() {
  const { scrollYProgress } = useScroll();
  const [here, setHere] = useState("");
  useEffect(() => {
    const seen = new IntersectionObserver((entries) => entries.forEach((e) => e.isIntersecting && setHere(e.target.id)), { rootMargin: "-45% 0px -54% 0px" });
    document.querySelectorAll("main > section, footer").forEach((s) => seen.observe(s));
    return () => seen.disconnect();
  }, []);
  return (
    <header className="nav">
      <div className="nav-bar">
        <a href="#top" className="nav-name">
          {site.name}
        </a>
        <nav aria-label="Sections">
          {links.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="nav-link" aria-current={here === id ? "true" : undefined}>
              {here === id && <motion.i layoutId="nav-here" transition={settle} />}
              <span>{label}</span>
            </a>
          ))}
        </nav>
        <a href={site.instagram.url} target="_blank" rel="noreferrer" className="button small nav-insta">
          Instagram
        </a>
        <motion.span aria-hidden="true" className="nav-progress" style={{ scaleX: scrollYProgress }} />
      </div>
    </header>
  );
}
