import { clamp } from "@/lib/motion";

/** Where a flick would come to rest, the way scrolling slows down. */
export const project = (velocity: number) => ((velocity / 1000) * 0.99) / (1 - 0.99);

/** Gives less and less the further something is pulled past where it can go. */
export const stretch = (past: number, size: number) => (past * size * 0.55) / (size + 0.55 * Math.abs(past));

/** Follows the hand inside the limits, and resists outside them. */
export const within = (value: number, limit: number, size: number) => {
  const held = clamp(value, -limit, limit);
  return held + stretch(value - held, size);
};

export type Point = { t: number; x: number; y: number };
/** How fast the hand was going when it let go, in pixels a second. A hand that had stopped has no speed. */
export function speed(trail: Point[], now: number) {
  const last = trail.at(-1);
  const first = trail.find((p) => last && last.t - p.t < 100);
  if (!first || !last || first === last || now - last.t > 80) return { x: 0, y: 0 };
  const time = Math.max(8, last.t - first.t) / 1000;
  return { x: (last.x - first.x) / time, y: (last.y - first.y) / time };
}

export type Box = { width: number; height: number };
export type Rect = Box & { x: number; y: number };

/** The largest size a picture can have in a room without being cut. */
export function fit(picture: Box, room: Box): Box {
  const scale = Math.min(room.width / picture.width, room.height / picture.height);
  return { width: picture.width * scale, height: picture.height * scale };
}

/** How to lay a whole picture over its cropped thumbnail: moved, shrunk, and with the rest cut away. */
export function overlay(picture: Rect, thumb: Rect, focus = 0.25) {
  const scale = Math.max(thumb.width / picture.width, thumb.height / picture.height);
  const [w, h] = [thumb.width / scale, thumb.height / scale];
  const [left, top] = [(picture.width - w) / 2, (picture.height - h) * focus];
  return {
    scale,
    x: thumb.x + thumb.width / 2 - (picture.x + picture.width / 2) + (picture.width / 2 - left - w / 2) * scale,
    y: thumb.y + thumb.height / 2 - (picture.y + picture.height / 2) + (picture.height / 2 - top - h / 2) * scale,
    cut: [top, picture.width - w - left, picture.height - h - top, left] as const,
  };
}
