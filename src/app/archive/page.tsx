import type { Metadata } from "next";
import { Archive } from "@/components/gallery/archive";
import { MotionSettings } from "@/components/motion/motion-settings";
import { Sparks } from "@/components/play/sparks";
import { Covers } from "@/components/site/cover";
import { PageFoot } from "@/components/site/page-foot";
import { PageNav } from "@/components/site/page-nav";
import { readQuery } from "@/features/gallery/filter";
import { getAlbums } from "@/features/gallery/repository";

export const metadata: Metadata = { title: "Every album | Byte Vault", description: "Search Byte Club's event photographs by name, year and kind of event." };

export default async function ArchivePage({ searchParams }: PageProps<"/archive">) {
  const [albums, query] = [await getAlbums(), readQuery(await searchParams)];
  return (
    <MotionSettings>
      <a href="#albums" className="skip">Skip to the albums</a>
      <PageNav />
      <main className="page">
        <Covers ready={albums.filter((a) => a.cover).map((a) => a.slug)}>
          <Archive albums={albums} start={query} />
        </Covers>
      </main>
      <PageFoot drawn={albums.some((a) => !a.cover)} />
      <Sparks />
    </MotionSettings>
  );
}
