"use client";

import { useCallback, useRef, useState } from "react";
import { Viewer } from "@/components/gallery/viewer";
import type { FoundPhoto } from "@/features/faces/answer";
import { useBackStep } from "@/lib/use-back-step";

const page = 60;
const count = (n: number, what: string) => `${n.toLocaleString("en-IN")} ${what}${n === 1 ? "" : "s"}`;

/** Sure matches first, then the ones worth a look. They arrive closest first, so that is already the order. */
export function Found({ photos, unread, where }: { photos: FoundPhoto[]; unread: number; where: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const [shown, setShown] = useState(page);
  const box = useRef<HTMLDivElement>(null);
  const { step, back } = useBackStep();
  const sure = photos.filter((p) => p.sure).length;

  const thumb = useCallback((i: number) => box.current?.querySelector<HTMLElement>(`[data-at="${i}"]`) ?? null, []);
  const shut = useCallback(() => {
    back();
    setOpen((i) => {
      if (i !== null) requestAnimationFrame(() => thumb(i)?.focus({ preventScroll: true }));
      return null;
    });
  }, [back, thumb]);

  const roll = (from: number, to: number) => (
    <ul className="roll">
      {photos.slice(from, Math.min(to, shown)).map((p, n) => {
        const i = from + n;
        return (
          <li key={p.id} data-out={open === i ? "" : undefined}>
            <button type="button" data-at={i} onClick={() => { step(); setOpen(i); }} aria-label={`Open photo ${i + 1} of ${photos.length}, from ${p.album}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/photos/${p.id}?w=640`} width={640} height={480} alt="" loading="lazy" decoding="async" draggable={false} />
            </button>
            <p className="find-from">{p.album}</p>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div ref={box}>
      <p className="lead" role="status">{sure ? `We found you in ${count(sure, "photo")} in ${where}.` : `We couldn\u2019t be sure of any photo of you in ${where}.`}</p>
      {unread > 0 && <p>{count(unread, "photo")} here {unread === 1 ? "hasn\u2019t" : "haven\u2019t"} been searched yet, so there may be more.</p>}
      {sure > 0 && roll(0, sure)}
      {photos.length > sure && shown > sure && (
        <section aria-labelledby="maybe">
          <h2 id="maybe" className="title find-maybe">Is this you?</h2>
          <p>These look similar. Some will be other people.</p>
          {roll(sure, photos.length)}
        </section>
      )}
      {shown < photos.length && <div className="roll-more"><button type="button" className="button" onClick={() => setShown(shown + page)}>Show more</button></div>}
      {open !== null && <Viewer photos={photos} total={photos.length} title={photos[open]!.album} at={open} thumb={thumb} onMove={(i) => { setShown((s) => Math.max(s, i + 1)); setOpen(i); }} onStay={step} onClose={shut} original />}
    </div>
  );
}
