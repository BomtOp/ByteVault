import type { Metadata } from "next";
import { Desk, SignIn } from "@/components/unlock/desk";
import { PageNav } from "@/components/site/page-nav";
import { currentTeamMember, unlockMode } from "@/server/session";

export const metadata: Metadata = { title: "Team | Byte Vault", robots: { index: false } };

export const dynamic = "force-dynamic";

export default async function TeamPage() {
  const [member, mode] = await Promise.all([currentTeamMember(), unlockMode()]);
  return (
    <>
      <PageNav />
      <main className="page team">{member ? <Desk member={member} mode={mode} /> : <SignIn />}</main>
    </>
  );
}
