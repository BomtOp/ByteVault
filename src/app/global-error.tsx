"use client";

import { useEffect } from "react";
import "./globals.css";

/** The last resort, for when even the page's frame fails. It has to bring its own. */
export default function Broken({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <html lang="en">
      <body>
        <title>Byte Vault | Something went wrong</title>
        <main className="lost">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/crew/snap.webp" width={400} height={500} alt="" />
          <h1 className="title">The camera jammed</h1>
          <p className="lead">Something went wrong while opening Byte Vault. Trying again often fixes it.</p>
          <button type="button" className="button" onClick={() => retry()}>Try again</button>
        </main>
      </body>
    </html>
  );
}
