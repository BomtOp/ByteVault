import type { Metadata } from "next";
import Link from "next/link";
import { FindMe } from "@/components/faces/find-me";
import { MotionSettings } from "@/components/motion/motion-settings";
import { Title } from "@/components/motion/title";
import { PageFoot } from "@/components/site/page-foot";
import { PageNav } from "@/components/site/page-nav";
import { getAlbums } from "@/features/gallery/repository";
import { currentViewer } from "@/server/session";

export const metadata: Metadata = { title: "Find my photos | Byte Vault", description: "Take a selfie and see the Byte Club photographs you are in." };

export default async function FindPage({ searchParams }: PageProps<"/find">) {
  const [albums, viewer, { album: asked }] = await Promise.all([getAlbums(), currentViewer(), searchParams]);
  const album = albums.find((a) => a.slug === asked);
  return (
    <MotionSettings>
      <PageNav />
      <main className="page find">
        <div className="wrap">
          {album && <Link href={`/events/${album.slug}`} className="event-back">{album.title}</Link>}
          <Title id="find-title" as="h1" mark="you.">Every photo of you.</Title>
          {viewer ? (
            <FindMe album={album ? { slug: album.slug, title: album.title } : null} />
          ) : (
            <>
              <p className="lead">Take a selfie and see the photos you&rsquo;re in, across every album. First, unlock the albums by following Byte Club on Instagram.</p>
              <Link href={album ? `/unlock?from=${album.slug}` : "/unlock"} className="button">Unlock with Instagram</Link>
            </>
          )}
        </div>
      </main>
      <PageFoot />
    </MotionSettings>
  );
}
