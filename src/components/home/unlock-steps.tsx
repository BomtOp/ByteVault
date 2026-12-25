"use client";

import { motion, useMotionValueEvent, useScroll } from "motion/react";
import { useRef, useState } from "react";
import { Doodle } from "@/components/doodles/doodle";
import { Frame } from "@/components/site/frame";
import { unlockSteps, type Sample } from "@/content/home";
import { site } from "@/content/site";
import { settle } from "@/lib/motion";

const roll: Sample[] = ["01", "09", "03", "02", "07", "04", "05", "10"];

export function UnlockSteps() {
  const scene = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);
  const { scrollYProgress } = useScroll({ target: scene, offset: ["start start", "end end"] });
  useMotionValueEvent(scrollYProgress, "change", (p) => setStep(p < 0.3 ? 0 : p < 0.62 ? 1 : 2));

  return (
    <section ref={scene} id="unlock" className="unlock" aria-labelledby="unlock-title">
      <div className="unlock-stage wrap">
        <div className="unlock-copy">
          <h2 id="unlock-title" className="title">
            Follow once, see everything
          </h2>
          <ol className="unlock-list">
            {unlockSteps.map((s, i) => (
              <li key={s.title} data-on={step === i ? "" : undefined}>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </li>
            ))}
          </ol>
          <p className="unlock-note">Unlocking isn&rsquo;t open yet. This is how it will work.</p>
        </div>

        <div className="phone" data-step={step} aria-hidden="true">
          <div className="phone-screen">
            <motion.div className="phone-view" animate={{ x: `${step * -100}%` }} transition={settle} initial={false}>
              <div className="phone-page phone-follow">
                <span className="phone-avatar">
                  <Doodle name="camera" weight={5} />
                </span>
                <b>{site.instagram.handle}</b>
                <span>{site.college}</span>
                <i className="phone-button">
                  <span>Follow</span>
                  <span>Following</span>
                </i>
                <div className="phone-posts">
                  {roll.slice(0, 6).map((frame) => (
                    <Frame key={frame} frame={frame} sizes="110px" />
                  ))}
                </div>
              </div>
              <div className="phone-page phone-chat">
                <b>{site.club}</b>
                <p className="bubble mine">BV-7K4Q</p>
                <p className="bubble">You&rsquo;re in. Go back to Byte Vault.</p>
              </div>
              <div className="phone-page phone-roll">
                <b>Your album</b>
                <div>
                  {roll.map((frame, i) => (
                    <span key={frame} className="negative" style={{ transitionDelay: `${250 + i * 70}ms` }}>
                      <Frame frame={frame} sizes="150px" />
                      <Frame frame={frame} sizes="150px" />
                    </span>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
          <Doodle name="spark" className="phone-spark" />
        </div>
      </div>
    </section>
  );
}
