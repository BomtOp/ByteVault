import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageNav } from "@/components/site/page-nav";
import { AlbumList } from "@/components/team/album-list";
import { TeamNav } from "@/components/team/team-nav";
import { currentTeamMember } from "@/server/session";
import { asTeam, type TeamAlbumRow } from "@/server/team";

export const metadata: Metadata = { title: "Albums, team | Byte Vault", robots: { index: false } };

export const dynamic = "force-dynamic";

export default async function TeamAlbumsPage() {
  const member = await currentTeamMember();
  if (!member) redirect("/team");
  return (
    <>
      <PageNav />
      <main className="page team">
        <div className="desk is-wide">
          <TeamNav member={member} here="albums" />
          <AlbumList albums={(await asTeam<TeamAlbumRow[]>("team_albums")) ?? []} />
        </div>
      </main>
    </>
  );
}
