"use client";

import { motion, useScroll } from "motion/react";
import { site } from "@/content/site";

const links = [
  ["#latest", "Latest"],
  ["#years", "Years"],
  ["#unlock", "Unlock"],
] as const;

export function Nav() {
  const { scrollYProgress } = useScroll();
  return (
    <header className="nav">
      <div className="wrap flex h-15 items-center gap-6">
        <a href="#top" className="flex min-h-11 items-center font-semibold tracking-tight whitespace-nowrap">
          {site.name}
        </a>
        <nav aria-label="Sections" className="ml-auto flex sm:mx-auto">
          {links.map(([href, label]) => (
            <a key={href} href={href} className="nav-link">
              {label}
            </a>
          ))}
        </nav>
        <a href={site.instagram.url} target="_blank" rel="noreferrer" className="button small max-sm:hidden">
          Instagram
        </a>
      </div>
      <motion.span aria-hidden="true" className="nav-progress" style={{ scaleX: scrollYProgress }} />
    </header>
  );
}
