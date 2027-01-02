"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useState, useTransition } from "react";
import type { Note } from "@/app/team/actions";
import { publishIssue, saveIssue, startUpload, uploadAddresses, usePages as putPages } from "@/app/team/newsletter/actions";
import { writeChapters, type TeamIssue } from "@/features/issues/issue";
import { Said } from "./said";

const atOnce = 5;

/** A dropped connection shouldn't cost a whole upload. */
async function send(address: string, picture: Blob) {
  for (let tries = 1; ; tries++) {
    const answer = await fetch(address, { method: "PUT", headers: { "Content-Type": picture.type }, body: picture }).catch(() => null);
    if (answer?.ok) return;
    if (tries === 4) throw new Error(`The store answered ${answer?.status ?? "nothing"}`);
    await new Promise((done) => setTimeout(done, tries * 800));
  }
}

export function IssueEditor({ issue }: { issue: TeamIssue }) {
  const router = useRouter();
  const [saved, save, saving] = useActionState(saveIssue.bind(null, issue.slug), null);
  const [note, setNote] = useState<Note>(null);
  const [step, setStep] = useState<{ text: string; done: number; of: number } | null>(null);
  const [busy, start] = useTransition();
  const live = issue.files.find((f) => f.live);
  const before = issue.files.find((f) => !f.live);
  const late = live ? issue.chapters.filter((c) => c.page > live.pages) : [];
  const run = (work: () => Promise<Note>) => start(async () => setNote(await work()));

  // Leaving half-way loses the upload, so the browser asks first.
  const working = step !== null;
  useEffect(() => {
    if (!working) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [working]);

  const upload = async (file: File) => {
    setNote(null);
    setStep({ text: "Opening the PDF", done: 0, of: 1 });
    try {
      const { openPdf, readWords, drawPage } = await import("@/features/issues/read-pdf");
      const pdf = await openPdf(file).catch(() => null);
      if (!pdf) return setNote({ good: false, text: "That file didn\u2019t open as a PDF. In Canva, choose Share, Download, PDF Standard." });
      const { width, height, pages } = await readWords(pdf);
      const id = await startUpload(issue.slug, width, height, pages);
      if (!id) return setNote({ good: false, text: pages.length > 400 ? "An issue can have up to 400 pages." : "Your sign-in has ended. Open the team page and sign in again." });
      for (let from = 1; from <= pages.length; from += atOnce) {
        const some = Array.from({ length: Math.min(atOnce, pages.length - from + 1) }, (_, i) => from + i);
        setStep({ text: `Uploading page ${from} of ${pages.length}`, done: from - 1, of: pages.length });
        const addresses = await uploadAddresses(issue.slug, id, some);
        if (!addresses) throw new Error("No upload addresses");
        const sending: Promise<void>[] = [];
        for (const n of some) for (const { name, picture } of await drawPage(pdf, n)) sending.push(send(addresses[name]!, picture));
        await Promise.all(sending);
      }
      void pdf.loadingTask.destroy();
      setNote(await putPages(issue.slug, id));
      router.refresh();
    } catch (error) {
      console.error(error);
      setNote({ good: false, text: "The upload stopped part-way, so nothing on the site was changed. Check your connection and try again." });
    } finally {
      setStep(null);
    }
  };

  return (
    <>
      <h1>{[issue.name, issue.label].filter(Boolean).join(", ")}</h1>
      <p className="desk-small">{issue.published ? <>On the site. <Link href={`/newsletter/${issue.slug}`}>See it</Link></> : "Hidden from visitors."}{live && ` ${live.pages} pages.`}</p>

      <h2>Pages</h2>
      <p>After any change in Canva, choose Share, Download, PDF Standard, and pick that file here. The pages on the site stay as they are until the whole file has arrived.</p>
      <label>{live ? "Replace with a new PDF" : "The issue as a PDF"}
        <input type="file" accept="application/pdf,.pdf" disabled={working || busy} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void upload(file); }} />
      </label>
      {step && <div className="desk-step" role="status"><span>{step.text}</span><progress value={step.done} max={step.of} aria-label="Upload" /><span>Keep this page open.</span></div>}
      <Said note={note} />
      <div className="desk-row">
        <button type="button" className="button" disabled={working || busy || !live} onClick={() => run(() => publishIssue(issue.slug, !issue.published))}>{issue.published ? "Hide from visitors" : "Publish"}</button>
        {before && <button type="button" className="button is-plain" disabled={working || busy} onClick={() => run(() => putPages(issue.slug, before.id))}>Go back to the version before ({before.pages} pages)</button>}
      </div>

      <h2>Words</h2>
      <form onSubmit={(e) => { e.preventDefault(); const form = new FormData(e.currentTarget); startTransition(() => save(form)); }}>
        <label>Name<input name="name" defaultValue={issue.name} maxLength={60} required /></label>
        <label>Edition<input name="edition" defaultValue={issue.edition ?? ""} maxLength={60} /></label>
        <label>Date<input name="label" defaultValue={issue.label ?? ""} maxLength={60} /></label>
        <label>Description<textarea name="summary" defaultValue={issue.summary ?? ""} maxLength={400} rows={3} /></label>
        <label>Chapters, one a line: page | title | note<textarea name="chapters" defaultValue={writeChapters(issue.chapters)} rows={10} /></label>
        {late.length > 0 && <p className="desk-small">{late.map((c) => c.title).join(", ")} starts after the last page, so it isn&rsquo;t shown. Correct its page number.</p>}
        <button className="button" disabled={saving}>{saving ? "Saving" : "Save"}</button>
        <Said note={saved} />
      </form>
    </>
  );
}
