"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { picturesEach } from "@/features/gallery/turns";
import { useTurn } from "./turn";

const Ready = createContext<ReadonlySet<string>>(new Set());

/** Tells everything on the page which albums have a cover, newest first. */
export function Covers({ ready, children }: { ready: string[]; children: ReactNode }) {
  const slugs = ready.join(" ");
  const value = useMemo(() => new Set(slugs.split(" ").filter(Boolean)), [slugs]);
  return <Ready value={value}>{children}</Ready>;
}

/** So many covers, spread over the whole archive, starting one album further along each turn. They repeat when there are too few. */
export function useSomeCovers(count: number, from = 0): string[] {
  const slugs = [...useContext(Ready)];
  const start = from + useTurn();
  const step = Math.max(1, Math.floor(slugs.length / count));
  return Array.from({ length: count }, (_, i) => slugs[(start + i * step) % slugs.length] ?? "");
}

/** Plain paper, the shape of a picture. Shown for an album nobody has picked a cover for, or when Drive doesn't answer. */
const paper = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000"><path fill="#d9c8ff" d="M0 0h1600v1000H0z"/></svg>')}`;

/** An album's photograph from Drive, a different one each turn. */
export function Cover({ album, sizes, eager }: { album: { id: string }; sizes: string; eager?: boolean }) {
  const ready = useContext(Ready).has(album.id);
  const pick = useTurn() % picturesEach;
  const [failed, setFailed] = useState(false);
  // eslint-disable-next-line @next/next/no-img-element
  if (!ready || failed) return <img src={paper} width={1600} height={1000} alt="" draggable={false} />;
  const src = (w: number) => `/covers/${album.id}?w=${w}&n=${pick}`;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src(1600)}
      srcSet={`${src(640)} 640w, ${src(1600)} 1600w`}
      sizes={sizes}
      width={1600}
      height={1000}
      alt=""
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : undefined}
      decoding="async"
      draggable={false}
      onError={() => setFailed(true)}
      ref={(img) => {
        // It may have failed before React was listening.
        if (img?.complete && !img.naturalWidth && img.currentSrc) setFailed(true);
      }}
    />
  );
}
