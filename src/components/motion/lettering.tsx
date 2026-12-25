"use client";

import { motion, useTransform, type MotionValue } from "motion/react";
import words from "@/content/lettering.json";

export type Word = keyof typeof words;
type Stroke = { d: string; from: number; to: number };

function Pen({ stroke, progress }: { stroke: Stroke; progress: MotionValue<number> }) {
  const pathLength = useTransform(progress, [stroke.from, stroke.to], [0, 1]);
  // A round cap leaves a dot at zero length, so hide the stroke until it starts.
  const opacity = useTransform(progress, (p) => (p > stroke.from + 0.004 ? 1 : 0));
  return <motion.path d={stroke.d} style={{ pathLength, opacity }} />;
}

/** Handwriting that is written as far as `progress` says. Decorative: pair it with real text. */
export function Lettering({ word, progress, className }: { word: Word; progress: MotionValue<number>; className?: string }) {
  const { width, height, strokes } = words[word];
  return (
    <svg viewBox={`-6 -6 ${width + 12} ${height + 12}`} className={`lettering ${className ?? ""}`} aria-hidden="true">
      {strokes.map((stroke, i) => (
        <Pen key={i} stroke={stroke} progress={progress} />
      ))}
    </svg>
  );
}
