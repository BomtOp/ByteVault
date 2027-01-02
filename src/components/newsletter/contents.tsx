"use client";

import { motion } from "motion/react";
import { Edge } from "@/components/site/edge";
import type { Issue, Part } from "@/features/issues/issue";
import { Sheet } from "./sheet";
import { Strips } from "./strips";

/** What's inside: every chapter on its own torn strip, sliding in from alternate sides. */
export function Contents({ issue, parts }: { issue: Issue; parts: Part[] }) {
  return (
    <section className="inside" aria-labelledby="inside-title">
      <Edge paper="var(--n-cream)" />
      <div className="wrap">
        <Strips id="inside-title" text={"What\u2019s inside?"} />
        {issue.summary && <p className="lead">{issue.summary}</p>}
        <ol className="inside-list">
          {parts.map((part, i) => (
            <motion.li key={part.page} initial={{ x: i % 2 ? "70%" : "-70%", rotate: i % 2 ? 5 : -5, opacity: 0 }} whileInView={{ x: 0, rotate: 0, opacity: 1 }} viewport={{ once: true, margin: "0px 0px -8% 0px" }} transition={{ type: "spring", bounce: 0.24, duration: 0.8 }}>
              <a href={`#chapter-${i + 1}`}>
                <span className="inside-page">{String(part.page).padStart(2, "0")}</span>
                <span className="inside-words"><strong>{part.title}</strong>{part.note && <span>{part.note}</span>}</span>
                <span className="inside-peek" aria-hidden="true"><Sheet issue={issue} page={part.page} sizes="180px" /></span>
              </a>
            </motion.li>
          ))}
        </ol>
      </div>
    </section>
  );
}
