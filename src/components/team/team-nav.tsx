import Link from "next/link";
import { signOut } from "@/app/team/actions";
import type { TeamMember } from "@/server/session";

export function TeamNav({ member, here }: { member: TeamMember; here: "codes" | "albums" }) {
  return (
    <div className="desk-who">
      <nav aria-label="Team pages">
        <Link href="/team" aria-current={here === "codes" ? "page" : undefined}>Codes</Link>
        <Link href="/team/albums" aria-current={here === "albums" ? "page" : undefined}>Albums</Link>
      </nav>
      <span>{member.name}</span>
      <form action={signOut}><button className="gate-quiet">Sign out</button></form>
    </div>
  );
}
