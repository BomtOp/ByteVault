"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Cover, useSomeCovers } from "@/components/site/cover";
import { useStill } from "@/lib/use-still";
import type { Mood } from "@/three/toys";

/** What Snap does and says in each section. It sits out the two where the whole crew is on show. */
const parts: Record<string, [Mood, string]> = {
  latest: ["dance", "roll the film!"],
  years: ["cheer", "spread them out!"],
  glimpses: ["dance", "mix them up!"],
  darkroom: ["point", "shine a light in here"],
  unlock: ["wave", "follow, then DM!"],
  campus: ["cheer", "tap the sun!"],
  wall: ["wave", "sign the wall!"],
};
type Shot = { id: number; album: string; turn: number };

export function Companion() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const snap = useRef<{ act(mood: Mood): void; hop(): void; dispose(): void } | null>(null);
  const still = useStill();
  const covers = useSomeCovers(12, 2);
  const [here, setHere] = useState("");
  const [away, setAway] = useState(false);
  const [says, setSays] = useState("");
  const [shot, setShot] = useState<Shot | null>(null);
  const part = parts[here];
  const on = Boolean(part) && !away;

  useEffect(() => {
    const seen = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (!e.isIntersecting) return;
        setHere(e.target.id);
        setSays(parts[e.target.id]?.[1] ?? "");
      }),
      { rootMargin: "-55% 0px -43% 0px" },
    );
    document.querySelectorAll("[id].hero, main > section, footer").forEach((s) => seen.observe(s));
    return () => seen.disconnect();
  }, []);

  useEffect(() => {
    if (!on) return;
    let off = false;
    import("@/three/companion")
      .then(({ createCompanion }) => {
        if (off || !canvas.current) return;
        snap.current = createCompanion(canvas.current, still);
        snap.current.act(part![0]);
      })
      .catch(() => setAway(true));
    return () => {
      off = true;
      snap.current?.dispose();
      snap.current = null;
    };
    // The scene lives as long as Snap is on screen; section changes are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, still]);

  useEffect(() => {
    if (part) snap.current?.act(shot ? "photo" : part[0]);
  }, [part, shot]);

  useEffect(() => {
    if (!says) return;
    const quiet = setTimeout(() => setSays(""), 3400);
    return () => clearTimeout(quiet);
  }, [says]);

  useEffect(() => {
    if (!shot) return;
    const gone = setTimeout(() => setShot(null), 2600);
    return () => clearTimeout(gone);
  }, [shot]);

  const take = () => {
    snap.current?.hop();
    setSays("say cheese!");
    setShot((s) => ({ id: (s?.id ?? 0) + 1, album: covers[Math.floor(Math.random() * covers.length)]!, turn: Math.random() * 24 - 12 }));
  };

  return (
    <AnimatePresence>
      {on && (
        <motion.aside className="companion" aria-label="Snap, the camera" initial={{ y: "115%" }} animate={{ y: 0 }} exit={{ y: "115%" }} transition={{ type: "spring", bounce: 0.3, duration: 0.7 }}>
          <AnimatePresence>
            {says && (
              <motion.p key={says} className="hand companion-says" initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={{ type: "spring", bounce: 0.4, duration: 0.4 }}>
                {says}
              </motion.p>
            )}
          </AnimatePresence>
          <AnimatePresence>
            {shot && (
              <motion.div key={shot.id} className="companion-shot" aria-hidden="true" initial={{ y: 60, scale: 0.2, rotate: 0, opacity: 0 }} animate={{ y: 0, scale: 1, rotate: shot.turn, opacity: 1 }} exit={{ y: 160, rotate: shot.turn * 3, opacity: 0, transition: { duration: 0.35, ease: "easeIn" } }} transition={{ type: "spring", bounce: 0.35, duration: 0.7 }}>
                <Cover album={{ id: shot.album }} sizes="160px" eager />
              </motion.div>
            )}
          </AnimatePresence>
          <button type="button" className="companion-body" aria-label="Ask Snap to take a photo" onClick={take}>
            <canvas ref={canvas} aria-hidden="true" />
          </button>
          <button type="button" className="companion-away" aria-label="Hide Snap" onClick={() => setAway(true)}>
            <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M1 1L11 11M11 1L1 11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          </button>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
