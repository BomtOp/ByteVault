"use client";

import { motion } from "motion/react";
import { Doodle } from "@/components/doodles/doodle";

const word = {
  hide: { y: "0.7em", rotate: 7, opacity: 0 },
  show: { y: 0, rotate: 0, opacity: 1, transition: { type: "spring", bounce: 0.4, duration: 0.8 } },
} as const;
const pen = {
  hide: { clipPath: "inset(-40% 100% -40% -12%)" },
  show: { clipPath: "inset(-40% -12% -40% -12%)", transition: { delay: 0.5, duration: 0.6, ease: [0.6, 0, 0.2, 1] } },
} as const;

type Props = { id: string; children: string; mark: string; draw?: "underline" | "ring"; className?: string; as?: "h1" | "h2" };

/** Words spring up one by one, then a pen marks the one that matters. */
export function Title({ id, children, mark, draw = "underline", className = "", as = "h2" }: Props) {
  const Heading = as === "h1" ? motion.h1 : motion.h2;
  return (
    <Heading id={id} className={`title ${className}`} initial="hide" whileInView="show" viewport={{ once: true, amount: 0.6 }} transition={{ staggerChildren: 0.07 }}>
      {children.split(" ").map((text, i) => (
        <span key={i}>
          <motion.span className="title-word" variants={word}>
            {text}
            {text === mark && (
              <motion.i className={`title-mark is-${draw}`} variants={pen}>
                <Doodle name={draw} weight={draw === "ring" ? 4 : 5} stretch />
              </motion.i>
            )}
          </motion.span>{" "}
        </span>
      ))}
    </Heading>
  );
}
