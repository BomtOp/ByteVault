import type { Metadata } from "next";
import { MotionSettings } from "@/components/motion/motion-settings";
import { Sparks } from "@/components/play/sparks";
import { Covers } from "@/components/site/cover";
import { PageFoot } from "@/components/site/page-foot";
import { PageNav } from "@/components/site/page-nav";
import { Unlock } from "@/components/unlock/unlock";
import { getAlbums } from "@/features/gallery/repository";
import { unlockState } from "@/features/unlock/unlock";
import { db } from "@/server/db";
import { currentInstagram, currentViewer, readCookie, unlockMode } from "@/server/session";

export const metadata: Metadata = { title: "Unlock | Byte Vault", description: "Follow Byte Club on Instagram and open every album." };

export default async function UnlockPage({ searchParams }: PageProps<"/unlock">) {
  const [albums, viewer, mode, { from }] = await Promise.all([getAlbums(), currentViewer(), unlockMode(), searchParams]);
  const ticket = viewer || mode === "off" ? undefined : await readCookie("ticket");
  const state = ticket ? await unlockState(db, currentInstagram(), ticket) : null;
  const back = albums.find((a) => a.slug === from);
  const withCovers = albums.filter((a) => a.cover);
  const prints = (withCovers.length >= 6 ? withCovers : albums).slice(0, 6).map((a) => ({ id: a.slug, frame: a.frame }));
  return (
    <MotionSettings>
      <PageNav />
      <main className="page">
        <Covers ready={withCovers.map((a) => a.slug)}>
          <Unlock mode={mode} pending={state === "claimed" || state === "expired" ? null : state} viewer={viewer} prints={prints} back={back ? { href: `/events/${back.slug}`, label: `Open ${back.title}` } : { href: "/archive", label: "See every album" }} />
        </Covers>
      </main>
      <PageFoot />
      <Sparks />
    </MotionSettings>
  );
}
