import Link from "next/link";
import { MotionSettings } from "@/components/motion/motion-settings";
import { Sparks } from "@/components/play/sparks";
import { Edge } from "@/components/site/edge";
import { PageFoot } from "@/components/site/page-foot";
import { PageNav } from "@/components/site/page-nav";
import { movesFor, partsOf, type Issue } from "@/features/issues/issue";
import { Chapter } from "./chapter";
import { Contents } from "./contents";
import { Finder } from "./finder";
import { poster } from "./font";
import { Opening } from "./opening";
import { Reader } from "./reader";
import { Sheet } from "./sheet";
import { Strips } from "./strips";
import "./newsletter.css";

const tones = ["blue", "yellow", "red", "green", "ink", "orange", "purple"] as const;

export function IssueView({ issue, others }: { issue: Issue; others: Issue[] }) {
  const parts = partsOf(issue);
  const moves = movesFor(parts);
  return (
    <MotionSettings>
      <a href="#find" className="skip">Skip to the pages</a>
      <PageNav />
      <main className={`page newsletter ${poster.variable}`}>
        {/* A new upload starts the page afresh. */}
        <Reader key={issue.version} issue={issue}>
          <Opening issue={issue} others={others} />
          <Contents issue={issue} parts={parts} />
          {parts.map((part, i) => <Chapter key={part.page} issue={issue} part={part} number={i + 1} move={moves[i]!} tone={tones[i % tones.length]!} />)}
          <Finder issue={issue} parts={parts} />
        </Reader>
        {others.length > 0 && (
          <section className="others" aria-labelledby="others-title">
            <Edge paper="var(--n-yellow)" />
            <div className="wrap">
              <Strips id="others-title" text="Other issues." />
              <ul>
                {others.map((o) => (
                  <li key={o.slug}><Link href={`/newsletter/${o.slug}`}><Sheet issue={o} page={1} sizes="(max-width: 760px) 44vw, 20vw" /><strong>{o.label ?? o.edition ?? o.name}</strong></Link></li>
                ))}
              </ul>
            </div>
          </section>
        )}
      </main>
      <PageFoot />
      <Sparks />
    </MotionSettings>
  );
}

export function issueMetadata(issue: Issue) {
  const title = [issue.name, issue.label].filter(Boolean).join(", ");
  const description = issue.summary ?? `${issue.name}, the newsletter of the CSE department at St. Martin\u2019s Engineering College.`;
  return { title: `${title} | Byte Vault`, description, alternates: { canonical: `/newsletter/${issue.slug}` }, openGraph: { title, description, images: [`/issue-pages/${issue.version}/1?w=1600`] } };
}
