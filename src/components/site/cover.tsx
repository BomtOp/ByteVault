"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import type { Sample } from "@/content/home";
import { Frame } from "./frame";

const Ready = createContext<ReadonlySet<string>>(new Set());

/** Tells every cover on the page which albums have a photograph. */
export const Covers = ({ ready, children }: { ready: string[]; children: ReactNode }) => <Ready value={new Set(ready)}>{children}</Ready>;

/** An album's photograph from Drive, or its drawn stand-in when there is none or it can't be loaded. */
export function Cover({ album, sizes, eager }: { album: { id: string; frame: Sample }; sizes: string; eager?: boolean }) {
  const ready = useContext(Ready).has(album.id);
  const [failed, setFailed] = useState(false);
  if (!ready || failed) return <Frame frame={album.frame} sizes={sizes} eager={eager ? "first" : undefined} />;
  const src = (w: number) => `/covers/${album.id}?w=${w}`;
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
