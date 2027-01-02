"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useDeferredValue, useMemo, useState, ViewTransition } from "react";
import { Scatter, type Mark } from "@/components/doodles/scatter";
import { Title } from "@/components/motion/title";
import { Cover } from "@/components/site/cover";
import { categories, dateLabel, type Album, type Category } from "@/features/gallery/album";
import { filterAlbums, sorts, toSearch, yearsOf, type ArchiveQuery } from "@/features/gallery/filter";
import { thrown } from "@/lib/motion";

const marks: Mark[] = [["camera", 88, 16, 7, "red", 8], ["star", 78, 58, 3.6, "purple", -10], ["spiral", 93, 78, 4, "purple"], ["spark", 64, 12, 3.4, "red"]];
const lean = [-1.6, 1.1, -0.7, 1.8, -1.2, 0.8];
const everything: ArchiveQuery = { q: "", year: null, category: null, sort: "newest" };

export function Archive({ albums, start }: { albums: Album[]; start: ArchiveQuery }) {
  const [query, setQuery] = useState(start);
  const shown = useDeferredValue(query);
  const found = useMemo(() => filterAlbums(albums, shown), [albums, shown]);
  const years = useMemo(() => yearsOf(albums), [albums]);
  const kinds = (Object.keys(categories) as Category[]).filter((k) => albums.some((a) => a.category === k));

  const change = (part: Partial<ArchiveQuery>) => {
    const next = { ...query, ...part };
    setQuery(next);
    // Keeps the address shareable without asking the server again.
    window.history.replaceState(null, "", `/archive${toSearch(next)}`);
  };
  const chips = <T extends string>(label: string, now: T | null, options: { value: T; label: string }[], pick: (v: T | null) => void) => (
    <div className="chips" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={now === o.value} onClick={() => pick(now === o.value ? null : o.value)}>{o.label}</button>
      ))}
    </div>
  );

  return (
    <>
      <section className="archive-head">
        <Scatter marks={marks} />
        <div className="wrap">
          <Title id="archive-title" as="h1" mark="album.">Every single album.</Title>
          <form role="search" className="archive-tools" onSubmit={(e) => e.preventDefault()}>
            <input type="search" aria-label="Search albums" placeholder="Try Ignite, or March" value={query.q} maxLength={80} onChange={(e) => change({ q: e.target.value })} />
            <select aria-label="Order" value={query.sort} onChange={(e) => change({ sort: e.target.value as ArchiveQuery["sort"] })}>
              {Object.entries(sorts).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </form>
          <Link href="/find" className="button archive-find">Find my photos by face</Link>
          {chips("Academic year", query.year, years, (year) => change({ year }))}
          {chips("Kind of event", query.category, kinds.map((value) => ({ value, label: categories[value] })), (category) => change({ category }))}
        </div>
      </section>

      <section id="albums" className="archive-table wrap" aria-label="Albums">
        <p className="archive-count" aria-live="polite">{found.length === 1 ? "1 album" : `${found.length} albums`}</p>
        <ul className="cards">
          <AnimatePresence mode="popLayout" initial={false}>
            {found.map((album, i) => (
              <motion.li key={album.slug} layout="position" initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.85, transition: { duration: 0.15 } }} transition={thrown}>
                <article className="card" style={{ rotate: `${lean[i % lean.length]}deg` }}>
                  {i % 4 === 1 && <span className="tape" aria-hidden="true" />}
                  <ViewTransition name={`cover-${album.slug}`} share="morph" default="none">
                    <div className="card-photo"><Cover album={{ id: album.slug }} sizes="(max-width: 620px) 92vw, (max-width: 1000px) 46vw, 30vw" eager={i < 2} /></div>
                  </ViewTransition>
                  <h2><Link href={`/events/${album.slug}`} className="cover-link">{album.title}</Link></h2>
                  <p>{[dateLabel(album), album.photoCount ? `${album.photoCount.toLocaleString("en-IN")} photos` : null].filter(Boolean).join(", ") || "Date to be confirmed"}</p>
                </article>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        {!found.length && (
          <div className="archive-none">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/crew/snap.webp" width={400} height={500} alt="" />
            <p className="lead">Snap looked everywhere. No album matches that.</p>
            <button type="button" className="button" onClick={() => change(everything)}>Show every album</button>
          </div>
        )}
      </section>
    </>
  );
}
