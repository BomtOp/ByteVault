"use client";

import { useState } from "react";
import { pageSrc, type Issue } from "@/features/issues/issue";

type Props = { issue: Pick<Issue, "version" | "width" | "height">; page: number; sizes: string; alt?: string; eager?: boolean };

/** One page of the issue, as a picture. */
export function Sheet({ issue, page, sizes, alt = "", eager }: Props) {
  const [lost, setLost] = useState(false);
  const [small, large] = [pageSrc(issue.version, page, 640), pageSrc(issue.version, page, 1600)];
  if (lost) return <span className="issue-sheet is-lost" style={{ aspectRatio: `${issue.width} / ${issue.height}` }}>Page {page} didn&rsquo;t load</span>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="issue-sheet" src={small} srcSet={`${small} 640w, ${large} 1600w`} sizes={sizes} width={issue.width} height={issue.height} style={{ aspectRatio: `${issue.width} / ${issue.height}` }} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" draggable={false} onError={() => setLost(true)} ref={(img) => { if (img?.complete && !img.naturalWidth && img.currentSrc) setLost(true); }} />
  );
}
