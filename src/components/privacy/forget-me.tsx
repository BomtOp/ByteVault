"use client";

import { useState, useTransition } from "react";
import { forgetMe } from "@/app/unlock/actions";

export function ForgetMe({ username }: { username: string | null }) {
  const [busy, run] = useTransition();
  const [asked, setAsked] = useState(false);
  const [done, setDone] = useState<boolean | null>(null);
  if (done) return <p role="status">Done. Nothing about you is left here, and this device is locked.</p>;
  if (!username) return <p>This device isn&rsquo;t unlocked, so we can&rsquo;t tell who you are. Open this page on a device where the albums are open, and a delete button shows here.</p>;
  return (
    <>
      <p>This device was unlocked by @{username}.{asked && " Deleting can\u2019t be undone. You can unlock again later with a new code."}</p>
      <div className="gate-actions">
        {asked ? (
          <>
            <button type="button" className="button" disabled={busy} onClick={() => run(async () => setDone(await forgetMe()))}>{busy ? "Deleting" : "Yes, delete everything"}</button>
            <button type="button" className="gate-quiet" onClick={() => setAsked(false)} disabled={busy}>Keep it</button>
          </>
        ) : (
          <button type="button" className="button" onClick={() => setAsked(true)}>Delete my details</button>
        )}
      </div>
      {done === false && <p role="alert">That didn&rsquo;t work, so nothing was deleted. Try again, or ask us below.</p>}
    </>
  );
}
