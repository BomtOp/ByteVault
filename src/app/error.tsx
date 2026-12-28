"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function Broken({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main className="lost">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/crew/snap.webp" width={400} height={500} alt="" />
      <h1 className="title">The camera jammed</h1>
      <p className="lead">Something went wrong while loading this page. Trying again often fixes it.</p>
      <button type="button" className="button" onClick={() => retry()}>Try again</button>
      <Link href="/" className="lost-link">Back to Byte Vault</Link>
    </main>
  );
}
