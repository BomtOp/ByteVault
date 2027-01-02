"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createIssue } from "@/app/team/newsletter/actions";
import type { TeamIssue } from "@/features/issues/issue";
import { Said } from "./said";

export function IssueList({ issues }: { issues: TeamIssue[] }) {
  const [note, send, busy] = useActionState(createIssue, null);
  return (
    <>
      <h1>Newsletter</h1>
      <form action={send} className="desk-new">
        <label>Name<input name="name" maxLength={60} defaultValue={issues[0]?.name} placeholder="Name of the newsletter" autoComplete="off" required /></label>
        <label>Date<input name="label" maxLength={60} placeholder="June 2027" autoComplete="off" required /></label>
        <button className="button" disabled={busy}>{busy ? "Adding" : "Add issue"}</button>
      </form>
      <Said note={note} />
      <ul className="desk-list">
        {issues.map((i) => (
          <li key={i.slug}>
            <Link href={`/team/newsletter/${i.slug}`}>
              <strong>{[i.name, i.label].filter(Boolean).join(", ")}</strong>
              <span>{i.published ? "On the site" : "Hidden"}, {i.files.find((f) => f.live)?.pages ?? "no"} pages</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
