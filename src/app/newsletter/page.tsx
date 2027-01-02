import type { Metadata } from "next";
import { PageFoot } from "@/components/site/page-foot";
import { PageNav } from "@/components/site/page-nav";
import { issueMetadata, IssueView } from "@/components/newsletter/issue-view";
import { getIssues } from "@/features/issues/repository";

export async function generateMetadata(): Promise<Metadata> {
  const [issue] = await getIssues();
  return issue ? issueMetadata(issue) : { title: "Newsletter | Byte Vault" };
}

/** The newest issue. */
export default async function NewsletterPage() {
  const [issue, ...others] = await getIssues();
  if (!issue) {
    return (
      <>
        <PageNav />
        <main className="page"><div className="wrap plain"><h1 className="title">Newsletter</h1><p className="lead">No issue is out yet.</p></div></main>
        <PageFoot />
      </>
    );
  }
  return <IssueView issue={issue} others={others} />;
}
