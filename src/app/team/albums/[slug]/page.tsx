import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PageNav } from "@/components/site/page-nav";
import { AlbumEditor } from "@/components/team/album-editor";
import { TeamNav } from "@/components/team/team-nav";
import { currentTeamMember } from "@/server/session";
import { asTeam, type TeamAlbum } from "@/server/team";

export const metadata: Metadata = { title: "Edit an album | Byte Vault", robots: { index: false } };

export default async function TeamAlbumPage({ params, searchParams }: PageProps<"/team/albums/[slug]">) {
  const [{ slug }, { from }, member] = [await params, await searchParams, await currentTeamMember()];
  if (!member) redirect("/team");
  const start = typeof from === "string" && /^\d{1,6}$/.test(from) ? Number(from) : 0;
  const album = await asTeam<TeamAlbum>("team_album", { p_slug: slug, p_from: start });
  if (!album) notFound();
  if (start > 0 && start >= album.photoCount) redirect(`/team/albums/${album.slug}`);
  return (
    <>
      <PageNav />
      <main className="page team">
        <div className="desk is-wide">
          <TeamNav member={member} here="albums" />
          <AlbumEditor album={album} from={start} />
        </div>
      </main>
    </>
  );
}
