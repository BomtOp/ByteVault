"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { turnCookie, turnsInAll } from "@/features/gallery/turns";

const Turn = createContext(0);
export const useTurn = () => useContext(Turn);

/** Holds one turn from load to load, so a photograph stays itself while someone moves between pages. */
export function Turns({ turn, children }: { turn: number; children: ReactNode }) {
  const [held] = useState(turn);
  useEffect(() => {
    document.cookie = `${turnCookie}=${(held + 1) % turnsInAll}; path=/; samesite=lax`;
  }, [held]);
  return <Turn value={held}>{children}</Turn>;
}
