"use client";

import { motion, useScroll } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { site } from "@/content/site";
import { settle } from "@/lib/motion";

const links = [
  ["latest", "Latest"],
  ["years", "Years"],
  ["newsletter", "Newsletter"],
  ["unlock", "Unlock"],
] as const;
/** The newsletter has a page of its own, so its link leads there and not down this one. */
const hrefOf = (id: string) => (id === "newsletter" ? "/newsletter" : `#${id}`);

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
            <Link key={id} href={hrefOf(id)} className="nav-link" aria-current={here === id ? "true" : undefined}>
              {here === id && <motion.i layoutId="nav-here" transition={settle} />}
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        <Link href="/archive" className="button small nav-insta nav-albums">
          Albums
        </Link>
        <motion.span aria-hidden="true" className="nav-progress" style={{ scaleX: scrollYProgress }} />
      </div>
    </header>
  );
}
