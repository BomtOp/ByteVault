"use client";

import { motion, useAnimationFrame, useInView, useMotionValue, useScroll, useTransform, useVelocity } from "motion/react";
import { useRef } from "react";
import { Doodle } from "@/components/doodles/doodle";
import type { DoodleName } from "@/lib/doodle";
import { useStill } from "@/lib/use-still";

const words: [string, DoodleName][] = [["Fests", "star"], ["Talks", "mic"], ["Workshops", "bulb"], ["Competitions", "crown"], ["Campus life", "heart"], ["Create", "camera"], ["Communicate", "note"]];

function Band({ className, direction }: { className: string; direction: 1 | -1 }) {
  const box = useRef<HTMLDivElement>(null);
  const still = useStill();
  const seen = useInView(box);
  const pace = useVelocity(useScroll().scrollY);
  const turn = useMotionValue(0); // percent of the run, which holds the words four times
  const x = useTransform(turn, (v) => `${((((v % 25) + 25) % 25) - 25)}%`);
  useAnimationFrame((_, ms) => {
    if (still || !seen) return;
    turn.set(turn.get() + direction * (0.9 + Math.min(16, Math.abs(pace.get()) / 130)) * (Math.min(ms, 50) / 1000));
  });
  return (
    <div ref={box} className={`band ${className}`}>
      <motion.div className="band-run" style={{ x }}>
        {[0, 1, 2, 3].map((copy) => (
          <span key={copy}>
            {words.map(([word, doodle]) => (
              <b key={word}>
                {word}
                <Doodle name={doodle} weight={8} />
              </b>
            ))}
          </span>
        ))}
      </motion.div>
    </div>
  );
}

/** Two paper streamers that cross, and run faster the faster you scroll. */
export function Ribbons() {
  return (
    <div className="ribbons" aria-hidden="true">
      <Band className="band-back" direction={1} />
      <Band className="band-front" direction={-1} />
    </div>
  );
}
