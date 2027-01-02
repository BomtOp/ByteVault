import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { issueMetadata, IssueView } from "@/components/newsletter/issue-view";
import { getIssues } from "@/features/issues/repository";

type Props = PageProps<"/newsletter/[slug]">;
const find = async (slug: string) => (await getIssues()).find((i) => i.slug === slug);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const issue = await find((await params).slug);
  return issue ? issueMetadata(issue) : {};
}

export default async function IssuePage({ params }: Props) {
  const issue = await find((await params).slug);
  if (!issue) notFound();
  return <IssueView issue={issue} others={(await getIssues()).filter((i) => i !== issue && i.slug !== issue.slug)} />;
}
