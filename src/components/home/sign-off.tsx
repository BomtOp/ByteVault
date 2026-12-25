"use client";

import { animate, useInView, useMotionValue } from "motion/react";
import { useEffect, useRef } from "react";
import { Lettering } from "@/components/motion/lettering";
import { site } from "@/content/site";

/** The club's own artwork, unaltered. It is small, so it is never shown above its real size. */
const logos = [
  { src: "/brand/byte-club.png", width: 205, height: 144, alt: "Byte Club logo" },
  { src: "/brand/department-cse.png", width: 202, height: 214, alt: "Department of CSE, St. Martin's Engineering College" },
];

export function SignOff() {
  const box = useRef<HTMLDivElement>(null);
  const seen = useInView(box, { once: true, amount: 0.5 });
  const progress = useMotionValue(0);

  useEffect(() => {
    if (!seen) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pen = animate(progress, 1, { duration: still ? 0 : 2.4, ease: [0.4, 0, 0.3, 1] });
    return () => pen.stop();
  }, [seen, progress]);

  return (
    <footer className="signoff">
      <div className="wrap">
        <div ref={box}>
          <Lettering word="signoff" progress={progress} className="signoff-name" />
        </div>
        <ul className="signoff-logos">
          {logos.map((logo) => (
            <li key={logo.src}>
              <span className="tape" aria-hidden="true" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img {...logo} alt={logo.alt} loading="lazy" decoding="async" />
            </li>
          ))}
        </ul>
        <div className="signoff-foot">
          <p>
            {site.club}, the CSE media club
            <br />
            {site.college}, {site.city}
          </p>
          <p>The pictures on this page are drawn stand-ins until the club adds its photographs.</p>
          <a href={site.instagram.url} target="_blank" rel="noreferrer" className="button quiet">
            @{site.instagram.handle}
          </a>
        </div>
      </div>
    </footer>
  );
}
