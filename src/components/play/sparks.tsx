"use client";

import { useEffect } from "react";
import { takes, type DoodleName } from "@/lib/doodle";
import { useStill } from "@/lib/use-still";

const bits: DoodleName[] = ["heart", "star", "spark", "bolt", "note", "crown", "smile"];
const colors = ["yellow", "pink", "red", "purple", "blue", "cream"];

/** Throws a handful of doodles into the air from one point on the screen. */
export function burst(x: number, y: number, count = 7) {
  const from = Math.random() * 7;
  for (let i = 0; i < count; i++) {
    const bit = document.createElement("span");
    bit.className = "spark";
    bit.style.cssText = `left:${x}px;top:${y}px;color:var(--color-${colors[(i + Math.floor(from)) % colors.length]})`;
    bit.innerHTML = `<svg viewBox="0 0 100 100">${takes(bits[(i + Math.floor(from)) % bits.length]!)[0]!.map((d) => `<path d="${d}"/>`).join("")}</svg>`;
    document.body.append(bit);
    const angle = (i / count) * Math.PI * 2 + from;
    const far = 64 + Math.random() * 70;
    const [dx, dy, spin] = [Math.cos(angle) * far, Math.sin(angle) * far - 36, (Math.random() - 0.5) * 240];
    bit.animate(
      [
        { transform: "translate(-50%,-50%) scale(0)", opacity: 1 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${spin}deg) scale(1)`, opacity: 1, offset: 0.42, easing: "ease-in" },
        { transform: `translate(calc(-50% + ${dx * 1.25}px), calc(-50% + ${dy + 130}px)) rotate(${spin * 1.6}deg) scale(0.7)`, opacity: 0 },
      ],
      { duration: 950, easing: "cubic-bezier(0.2, 0.9, 0.3, 1)" },
    ).onfinish = () => bit.remove();
  }
}

/** Tap any empty spot and doodles jump out of it. */
export function Sparks() {
  const still = useStill();
  useEffect(() => {
    if (still) return;
    const tap = (e: MouseEvent) => {
      if (!(e.target as Element).closest("a, button, canvas, [data-play]")) burst(e.clientX, e.clientY);
    };
    document.addEventListener("click", tap);
    return () => document.removeEventListener("click", tap);
  }, [still]);
  return null;
}
