import type { MotionStyle, MotionValue, Transition } from "motion/react";

/** Things that move because the page changed: settle without overshoot. */
export const settle: Transition = { type: "spring", bounce: 0, duration: 0.45 };

/** Things a hand has thrown: a little give at the end. */
export const thrown: Transition = { type: "spring", bounce: 0.22, duration: 0.55 };

export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

/** Where part of a scroll scene has got to, from 0 to 1. */
export const between = (value: number, from: number, to: number) => clamp((value - from) / (to - from));

/**
 * How far the camera has moved towards the chosen frame. It starts slowly and
 * is finished before the scene ends, so the tagline has room to be written.
 */
export const pushIn = (progress: number) => between(progress, 0.04, 0.6) ** 2.1;

/** Motion can drive CSS custom properties, but its style type leaves them out. */
export const zoomStyle = (zoom: MotionValue<number>, rest: MotionStyle = {}) =>
  ({ "--zoom": zoom, ...rest }) as MotionStyle;
