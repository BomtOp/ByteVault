import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";
import { Doodle } from "@/components/doodles/doodle";
import { Roll } from "@/components/gallery/roll";
import { MotionSettings } from "@/components/motion/motion-settings";
import { Title } from "@/components/motion/title";
import { Sparks } from "@/components/play/sparks";
import { Cover, Covers } from "@/components/site/cover";
import { Edge } from "@/components/site/edge";
import { PageFoot } from "@/components/site/page-foot";
import { PageNav } from "@/components/site/page-nav";
import { categories, dateLabel, yearLabel } from "@/features/gallery/album";
import { getAlbums, getFolderLink, getPhotos } from "@/features/gallery/repository";
import { fromTurn } from "@/features/gallery/turns";
import { currentViewer, sessionToken, unlockMode } from "@/server/session";
import { currentTurn } from "@/server/turn";

async function find(slug: string) {
  const albums = await getAlbums();
  const at = albums.findIndex((a) => a.slug === slug);
  return { album: albums[at], next: albums.length > 1 ? albums[(at + 1) % albums.length] : undefined };
}

export async function generateMetadata({ params }: PageProps<"/events/[slug]">): Promise<Metadata> {
  const { album } = await find((await params).slug);
  if (!album) return {};
  const image = album.cover ? `/covers/${album.slug}?w=1600` : undefined;
  const description = `${album.title}, photographed by Byte Club at St. Martin's Engineering College.`;
  return { title: `${album.title} | Byte Vault`, description, openGraph: { title: album.title, description, images: image ? [image] : [] } };
}

export default async function EventPage({ params }: PageProps<"/events/[slug]">) {
  const { album, next } = await find((await params).slug);
  if (!album) notFound();
  const viewer = await currentViewer();
  const token = viewer ? await sessionToken() : undefined;
  const [{ total, photos }, mode, folder] = await Promise.all([getPhotos(album.slug, token), unlockMode(), getFolderLink(album.slug, token)]);
  // The previews take turns at being the large one. A whole album keeps its order.
  const first = viewer || photos.length < total ? photos : fromTurn(photos, await currentTurn());
  const locked = viewer || !album.photoCount ? 0 : album.photoCount - total;
  const facts = [dateLabel(album), album.category && categories[album.category], album.date || album.dateNote ? yearLabel(album.year) : null].filter((f) => f && f !== "Undated");

  return (
    <MotionSettings>
      <a href="#photos" className="skip">Skip to the photos</a>
      <PageNav />
      <main className="page">
        <Covers ready={[album, next].filter((a) => a?.cover).map((a) => a!.slug)}>
          <section className="event-head">
            <div className="wrap event-top">
              <Link href="/archive" className="event-back">All albums</Link>
              <h1 className="title">{album.title}</h1>
              {facts.length > 0 && <ul className="event-facts">{facts.map((f) => <li key={f}>{f}</li>)}</ul>}
              {album.summary && <p className="lead">{album.summary}</p>}
            </div>
            <div className="wrap event-cover">
              <span className="tape" aria-hidden="true" />
              <ViewTransition name={`cover-${album.slug}`} share="morph" default="none">
                <div className="event-photo"><Cover album={{ id: album.slug }} sizes="(max-width: 1440px) 92vw, 1312px" eager /></div>
              </ViewTransition>
            </div>
          </section>

          {(viewer || total > 0) && (
            <section id="photos" className="event-roll" aria-labelledby="roll-title">
              <Edge paper="var(--paper-film)" />
              <div className="wrap">
                <Title id="roll-title" mark={viewer ? "yours." : "peek."}>{viewer ? "The whole roll is yours." : "Take a peek."}</Title>
                {viewer && total > 0 && <Link href={`/find?album=${album.slug}`} className="button event-find">Find my photos</Link>}
                {folder && <a href={folder} target="_blank" rel="noopener noreferrer" className="button event-drive">Open in Google Drive</a>}
                {total ? <Roll slug={album.slug} title={album.title} total={total} first={first} /> : <p className="lead">This album&rsquo;s photos haven&rsquo;t been added to the site yet.</p>}
              </div>
            </section>
          )}

          {!viewer && (
            <section id={total ? undefined : "photos"} className="dark event-locked" aria-labelledby="locked-title">
              <Edge paper="var(--color-night)" />
              <div className="wrap">
                {!total && <div className="blanks" aria-hidden="true">{Array.from({ length: 5 }, (_, i) => <i key={i}><Doodle name={(["camera", "star", "mic", "heart", "bulb"] as const)[i]!} /></i>)}</div>}
                <Title id="locked-title" mark="dark.">{locked ? `${locked.toLocaleString("en-IN")} ${total ? "more" : "photos"} in the dark.` : "More waits in the dark."}</Title>
                <p className="lead">Full albums open for people who follow Byte Club on Instagram.</p>
                {mode === "off" ? <p className="event-soon">Unlocking isn&rsquo;t open yet.</p> : <Link href={`/unlock?from=${album.slug}`} className="button">Unlock with Instagram</Link>}
              </div>
            </section>
          )}

          {next && (
            <section className="event-next" aria-label="Next album">
              <Edge paper="var(--paper-years)" />
              <div className="wrap event-next-in">
                <div>
                  <p>Next album</p>
                  <h2 className="title"><Link href={`/events/${next.slug}`} className="cover-link">{next.title}</Link></h2>
                </div>
                <div className="card event-next-card">
                  <ViewTransition name={`cover-${next.slug}`} share="morph" default="none">
                    <div className="card-photo"><Cover album={{ id: next.slug }} sizes="(max-width: 760px) 80vw, 40vw" /></div>
                  </ViewTransition>
                </div>
              </div>
            </section>
          )}
        </Covers>
      </main>
      <PageFoot />
      <Sparks />
    </MotionSettings>
  );
}
