"use client";

import { motion, useMotionValueEvent, useScroll } from "motion/react";
import Link from "next/link";
import { useRef, useState } from "react";
import { Doodle } from "@/components/doodles/doodle";
import { Scatter, type Mark } from "@/components/doodles/scatter";
import { Title } from "@/components/motion/title";
import { Edge } from "@/components/site/edge";
import { Frame } from "@/components/site/frame";
import { unlockSteps, type Sample } from "@/content/home";
import { site } from "@/content/site";
import { settle } from "@/lib/motion";

const roll: Sample[] = ["01", "09", "03", "02", "07", "04", "05", "10"];

const marks: Mark[] = [["heart", 46, 16, 4.4, "red", -12], ["plane", 56, 84, 5, "purple", 4], ["spark", 62, 34, 4.2, "red"], ["crown", 64, 62, 4.6, "purple", 12], ["squiggle", 3, 88, 4.4, "red"]];

export function UnlockSteps({ open }: { open: boolean }) {
  const scene = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);
  const { scrollYProgress } = useScroll({ target: scene, offset: ["start start", "end end"] });
  useMotionValueEvent(scrollYProgress, "change", (p) => setStep(p < 0.3 ? 0 : p < 0.62 ? 1 : 2));

  return (
    <section ref={scene} id="unlock" className="unlock" aria-labelledby="unlock-title">
      <Edge paper="var(--paper-unlock)" />
      <div className="unlock-hold">
        <Scatter marks={marks} />
      <div className="unlock-stage wrap">
        <div className="unlock-copy">
          <Title id="unlock-title" mark="everything.">Follow once, see everything.</Title>
          <ol className="unlock-list">
            {unlockSteps.map((s, i) => (
              <li key={s.title} data-on={step === i ? "" : undefined}>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </li>
            ))}
          </ol>
          {open ? (
            <Link href="/unlock" className="button unlock-go">Get my code</Link>
          ) : (
            <p className="unlock-note">Unlocking isn&rsquo;t open yet. This is how it will work.</p>
          )}
        </div>

        <div className="phone" data-step={step} aria-hidden="true">
          <div className="phone-screen">
            <motion.div className="phone-view" animate={{ x: `${step * -100}%` }} transition={settle} initial={false}>
              <div className="phone-page phone-follow">
                <span className="phone-avatar">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/crew/snap.webp" width={400} height={500} alt="" loading="lazy" />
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
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <span className="phone-avatar"><img src="/crew/snap.webp" width={400} height={500} alt="" loading="lazy" /></span>
                <b>{site.club}</b>
                <span>Send your code to say hello</span>
                <p className="bubble mine">BV-7K4Q2M</p>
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
      </div>
    </section>
  );
}
