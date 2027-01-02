import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PageNav } from "@/components/site/page-nav";
import { IssueEditor } from "@/components/team/issue-editor";
import { TeamNav } from "@/components/team/team-nav";
import type { TeamIssue } from "@/features/issues/issue";
import { currentTeamMember } from "@/server/session";
import { asTeam } from "@/server/team";

export const metadata: Metadata = { title: "Newsletter, team | Byte Vault", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function TeamIssuePage({ params }: PageProps<"/team/newsletter/[slug]">) {
  const member = await currentTeamMember();
  if (!member) redirect("/team");
  const { slug } = await params;
  const issue = (await asTeam<TeamIssue[]>("team_issues"))?.find((i) => i.slug === slug);
  if (!issue) notFound();
  return (
    <>
      <PageNav />
      <main className="page team">
        <div className="desk is-wide">
          <TeamNav member={member} here="newsletter" />
          <IssueEditor issue={issue} />
        </div>
      </main>
    </>
  );
}
