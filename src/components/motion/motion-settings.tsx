"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";

/** With reduced motion on, springs that move or turn things jump straight to their end. */
export function MotionSettings({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
