"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Doodle } from "@/components/doodles/doodle";
import { Scatter, type Mark } from "@/components/doodles/scatter";
import { Title } from "@/components/motion/title";
import { burst } from "@/components/play/sparks";
import { crew } from "@/content/crew";
import { useStill } from "@/lib/use-still";
import type { Member, Mood } from "@/three/toys";

const moves: [Mood, string][] = [["wave", "Wave"], ["dance", "Dance"], ["photo", "Pose"], ["twirl", "Twirl"], ["cheer", "Cheer"]];
const marks: Mark[] = [["spark", 4, 12, 4, "orange"], ["note", 47, 17, 4.4, "purple", 10], ["heart", 1.5, 86, 3.6, "pink", -14], ["bolt", 93, 66, 3.8, "red", 10]];

export function MeetTheCrew() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const plinth = useRef<{ show(m: Member, mood: Mood): void; dispose(): void } | null>(null);
  const [who, setWho] = useState(0);
  const [move, setMove] = useState<Mood>("wave");
  const [flat, setFlat] = useState(false);
  const still = useStill();
  const member = crew[who]!;

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let off = false;
    // Loads when the section is close, so the first screen has the network to itself.
    const near = new IntersectionObserver(([entry]) => {
      if (!entry!.isIntersecting) return;
      near.disconnect();
      import("@/three/plinth")
        .then(({ createPlinth }) => {
          if (off) return;
          plinth.current = createPlinth({
            canvas: el, still, first: "bit",
            onPoke: () => {
              const b = el.getBoundingClientRect();
              burst(b.left + b.width / 2, b.top + b.height * 0.3, 9);
            },
          });
          plinth.current.show("bit", "wave");
        })
        .catch(() => setFlat(true));
    }, { rootMargin: "600px" });
    near.observe(el);
    return () => {
      off = true;
      near.disconnect();
      plinth.current?.dispose();
      plinth.current = null;
    };
  }, [still]);

  const show = (nextWho: number, nextMove: Mood) => {
    setWho(nextWho);
    setMove(nextMove);
    plinth.current?.show(crew[nextWho]!.id, nextMove);
  };

  return (
    <section id="crew" className="crew" aria-labelledby="crew-title">
      <Scatter marks={marks} />
      <div className="wrap crew-grid">
        <div>
          <Title id="crew-title" mark="crew.">Meet the crew.</Title>
          <p className="lead">Four toys who live in the vault. Three of them climbed out of the {`club\u2019s`} logo.</p>
          <div className="crew-names" role="group" aria-label="Crew">
            {crew.map((c, i) => (
              <button key={c.id} type="button" aria-pressed={i === who} style={{ "--tint": `var(--color-${c.color})` } as React.CSSProperties} onClick={() => show(i, moves[(i + 1) % moves.length]![0])}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/crew/${c.id}.webp`} width={400} height={500} alt="" loading="lazy" />
                {c.name}
              </button>
            ))}
          </div>
          <div className="crew-bio" aria-live="polite">
            <AnimatePresence mode="wait" initial={false}>
              <motion.p key={member.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.1 } }}>
                {member.bio}
              </motion.p>
            </AnimatePresence>
          </div>
        </div>
        <div className="crew-toy">
          <Doodle name="ring" weight={3} stretch className="crew-ring" />
          <p className="hand crew-hint" aria-hidden="true">
            spin me round!
            <Doodle name="arrow" weight={6} />
          </p>
          {flat ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="crew-flat" src={`/crew/${member.id}.webp`} width={400} height={500} alt="" />
          ) : (
            <canvas ref={canvas} aria-hidden="true" />
          )}
          <div className="crew-moves" role="group" aria-label={`What ${member.name} does`}>
            {moves.map(([mood, label]) => (
              <button key={mood} type="button" aria-pressed={mood === move} onClick={() => show(who, mood)}>
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
