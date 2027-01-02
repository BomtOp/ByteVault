"use client";

import { motion } from "motion/react";

const slap = {
  hide: { opacity: 0, scale: 1.7, rotate: -9, y: -30 },
  show: { opacity: 1, scale: 1, rotate: 0, y: 0, transition: { type: "spring", bounce: 0.34, duration: 0.6 } },
} as const;

/** A heading torn out word by word and slapped onto the page. */
export function Strips({ text, as = "h2", id, className = "" }: { text: string; as?: "h1" | "h2"; id?: string; className?: string }) {
  const Heading = as === "h1" ? motion.h1 : motion.h2;
  return (
    <Heading id={id} className={`strips ${text.length > 20 ? "is-long" : ""} ${className}`} initial="hide" whileInView="show" viewport={{ once: true, amount: 0.5 }} transition={{ staggerChildren: 0.11 }}>
      {text.split(" ").map((word, i) => (
        <span key={i}>
          <motion.span className="strip" variants={slap}><span>{word}</span></motion.span>{" "}
        </span>
      ))}
    </Heading>
  );
}
