import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageNav } from "@/components/site/page-nav";
import { IssueList } from "@/components/team/issue-list";
import { TeamNav } from "@/components/team/team-nav";
import type { TeamIssue } from "@/features/issues/issue";
import { currentTeamMember } from "@/server/session";
import { asTeam } from "@/server/team";

export const metadata: Metadata = { title: "Newsletter, team | Byte Vault", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function TeamNewsletterPage() {
  const member = await currentTeamMember();
  if (!member) redirect("/team");
  return (
    <>
      <PageNav />
      <main className="page team">
        <div className="desk is-wide">
          <TeamNav member={member} here="newsletter" />
          <IssueList issues={(await asTeam<TeamIssue[]>("team_issues")) ?? []} />
        </div>
      </main>
    </>
  );
}
