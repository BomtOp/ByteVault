"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Photo, PhotoPage } from "@/features/gallery/album";
import { Viewer } from "./viewer";

type Props = { slug: string; title: string; total: number; first: Photo[] };

/** An album's photographs. More arrive as the end comes near, here and in the viewer. */
export function Roll({ slug, title, total, first }: Props) {
  const [photos, setPhotos] = useState(first);
  const [open, setOpen] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const have = photos.length;

  const more = useCallback(async () => {
    if (busy.current || have >= total) return;
    busy.current = true;
    setFailed(false);
    try {
      const answer = await fetch(`/api/photos/${slug}?from=${have}`, { cache: "no-store" });
      const page = (await answer.json()) as PhotoPage;
      if (!answer.ok || !page.photos.length) throw new Error();
      setPhotos((old) => [...old, ...page.photos.filter((p) => !old.some((o) => o.id === p.id))]);
    } catch {
      setFailed(true);
    }
    busy.current = false;
  }, [have, slug, total]);

  useEffect(() => {
    const near = new IntersectionObserver((seen) => seen[0]?.isIntersecting && more(), { rootMargin: "900px" });
    if (end.current) near.observe(end.current);
    return () => near.disconnect();
  }, [more]);

  const move = (i: number) => {
    setOpen(i);
    if (i > have - 6) more();
  };

  // An open photo has its own step in the history, so the phone's Back button puts it away instead of leaving the album.
  const list = useRef<HTMLUListElement>(null);
  const stepped = useRef(false);
  const step = useCallback(() => {
    if (stepped.current) return;
    stepped.current = true;
    window.history.scrollRestoration = "manual";
    window.history.pushState(null, "");
  }, []);
  useEffect(() => {
    const gone = () => {
      if (!stepped.current) return;
      stepped.current = false;
      setTimeout(() => (window.history.scrollRestoration = "auto"), 100);
    };
    window.addEventListener("popstate", gone);
    return () => {
      window.removeEventListener("popstate", gone);
      window.history.scrollRestoration = "auto";
    };
  }, []);
  const thumb = useCallback((i: number) => list.current?.children[i]?.querySelector("button") ?? null, []);
  const shut = useCallback(() => {
    if (stepped.current) window.history.back();
    setOpen((i) => {
      if (i !== null) requestAnimationFrame(() => thumb(i)?.focus({ preventScroll: true }));
      return null;
    });
  }, [thumb]);

  /** Five previews fill a block: one large, four small. */
  const five = total === 5;

  return (
    <>
      <ul ref={list} className={five ? "roll roll-five" : "roll"}>
        {photos.map((p, i) => (
          <li key={p.id} data-out={open === i ? "" : undefined}>
            <button type="button" onClick={() => { step(); move(i); }} aria-label={`Open photo ${i + 1} of ${total}${p.alt ? `: ${p.alt}` : ""}`}>
              <Thumb id={p.id} large={five && i === 0} />
            </button>
          </li>
        ))}
      </ul>
      {have < total && (
        <div ref={end} className="roll-more">
          {failed ? <button type="button" className="button" onClick={more}>Load more photos</button> : <p role="status">Developing more</p>}
        </div>
      )}
      {open !== null && <Viewer photos={photos} total={total} title={title} at={open} thumb={thumb} onMove={move} onStay={step} onClose={shut} />}
    </>
  );
}

function Thumb({ id, large }: { id: string; large: boolean }) {
  const [lost, setLost] = useState(false);
  if (lost) return <span className="roll-lost">This photo didn&rsquo;t load</span>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/photos/${id}?w=${large ? 1600 : 640}`} width={640} height={480} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setLost(true)} ref={(img) => { if (img?.complete && !img.naturalWidth && img.currentSrc) setLost(true); }} />
  );
}
