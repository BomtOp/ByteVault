"use client";

import { useDeferredValue, useMemo, useRef, useState } from "react";
import { Edge } from "@/components/site/edge";
import { search, type Issue, type Part } from "@/features/issues/issue";
import { useReader } from "./reader";
import { Sheet } from "./sheet";
import { Strips } from "./strips";

const few = 24;

/** Every page, and a search through the words on them. */
export function Finder({ issue, parts }: { issue: Issue; parts: Part[] }) {
  const open = useReader();
  const [typed, setTyped] = useState("");
  const [part, setPart] = useState<number | null>(null);
  const [all, setAll] = useState(false);
  const [texts, setTexts] = useState<string[] | "lost" | null>(null);
  const asked = useRef(false);
  const words = useDeferredValue(typed.trim());

  // The words of a whole issue are only fetched by someone about to search it.
  const load = async () => {
    if (asked.current) return;
    asked.current = true;
    try {
      const answer = await fetch(`/api/newsletter/${issue.version}`);
      if (!answer.ok) throw new Error();
      setTexts((await answer.json()) as string[]);
    } catch {
      asked.current = false;
      setTexts("lost");
    }
  };
  const hits = useMemo(() => (words && Array.isArray(texts) ? search(texts, words) : null), [texts, words]);
  const within = part === null ? null : parts[part]!;
  const found = (hits ?? issue.titles.map((_, i) => ({ page: i + 1, before: "", match: "", after: "" }))).filter(({ page }) => !within || (page >= within.page && page <= within.last));
  const shown = all || words || within ? found : found.slice(0, few);
  const news = !words ? "" : texts === "lost" ? "The search didn\u2019t load. Check your connection and type again." : !hits ? "Looking" : `${found.length} ${found.length === 1 ? "page" : "pages"}`;

  return (
    <section id="find" className="finder" aria-labelledby="find-title">
      <Edge paper="var(--n-cream)" />
      <div className="wrap">
        <Strips id="find-title" text="Find yourself." />
        <p className="lead">Type a name, a club or an event to see every page that mentions it.</p>
        <label className="finder-box">
          <span className="sr-only">Search the newsletter</span>
          <input type="search" value={typed} onFocus={load} onChange={(e) => { setTyped(e.target.value); load(); }} placeholder="Your name" autoComplete="off" enterKeyHint="search" maxLength={60} />
        </label>
        {parts.length > 1 && (
          <div className="chips" role="group" aria-label="Part of the newsletter">
            <button type="button" aria-pressed={part === null} onClick={() => setPart(null)}>All of it</button>
            {parts.map((p, i) => <button key={p.page} type="button" aria-pressed={part === i} onClick={() => setPart(i)}>{p.title}</button>)}
          </div>
        )}
        <p role="status" className="finder-news">{news}</p>
        <ul className="finder-pages">
          {shown.map(({ page, before, match, after }) => (
            <li key={page}>
              <button type="button" onClick={(e) => open(page, e.currentTarget)} aria-label={`Open page ${page}${issue.titles[page - 1] ? `: ${issue.titles[page - 1]}` : ""}`}>
                <Sheet issue={issue} page={page} sizes="(max-width: 760px) 44vw, 18vw" />
              </button>
              <p><b>{page}</b>{match && <span>{before}<mark>{match}</mark>{after}</span>}</p>
            </li>
          ))}
        </ul>
        {hits && !found.length && <p className="lead">No page mentions &ldquo;{words}&rdquo;{within ? ` in ${within.title}` : ""}. Try just a first name.</p>}
        {shown.length < found.length && <div className="finder-more"><button type="button" className="button" onClick={() => setAll(true)}>Show all {found.length} pages</button></div>}
      </div>
    </section>
  );
}
