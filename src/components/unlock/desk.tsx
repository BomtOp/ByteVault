"use client";

import { useActionState } from "react";
import { checkInstagram, decide, forget, signIn } from "@/app/team/actions";
import { Said } from "@/components/team/said";
import { TeamNav } from "@/components/team/team-nav";
import type { Mode } from "@/features/unlock/unlock";
import type { TeamMember } from "@/server/session";

export function SignIn() {
  const [note, send, busy] = useActionState(signIn, null);
  return (
    <form action={send} className="desk">
      <h1>Byte Club team</h1>
      <label>Email<input name="email" type="email" autoComplete="username" required /></label>
      <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
      <button className="button" disabled={busy}>{busy ? "Signing in" : "Sign in"}</button>
      <Said note={note} />
    </form>
  );
}

const about: Record<Mode, string> = {
  instagram: "Instagram checks codes by itself. Use this only when it can\u2019t.",
  admin: "Automatic checking isn\u2019t open to everyone yet, so codes need a person.",
  off: "Unlocking is closed until the server has all its settings.",
};

export function Desk({ member, mode }: { member: TeamMember; mode: Mode }) {
  const [note, send, busy] = useActionState(decide, null);
  const [link, check, checking] = useActionState(checkInstagram, null);
  const [gone, remove, removing] = useActionState(forget, null);
  return (
    <div className="desk">
      <TeamNav member={member} here="codes" />
      <h1>Approve a code</h1>
      <p>{about[mode]}</p>
      {member.role === "admin" ? (
        <form action={send}>
          <label>Code from the message<input name="code" autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="BV-7K4Q2M" required /></label>
          <label>Instagram username<input name="username" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="who sent it" required /></label>
          <label className="desk-tick"><input name="checked" type="checkbox" />I found them in the club&rsquo;s follower list</label>
          <div className="gate-actions">
            <button className="button" name="decision" value="approve" disabled={busy}>Approve</button>
            <button className="button is-plain" name="decision" value="reject" disabled={busy}>They don&rsquo;t follow</button>
          </div>
          <Said note={note} />
        </form>
      ) : (
        <p>Only admins can approve codes.</p>
      )}
      {member.role === "admin" && (
        <form action={check}>
          <h2>Instagram connection</h2>
          <p>Tries the club&rsquo;s keys and asks Meta to send new messages to this site.</p>
          <button className="button is-plain" disabled={checking}>{checking ? "Asking Meta" : "Check the connection"}</button>
          <Said note={link} />
        </form>
      )}
      {member.role === "admin" && (
        <form action={remove}>
          <h2>Delete someone&rsquo;s details</h2>
          <p>For people who ask. It ends their access and can&rsquo;t be undone.</p>
          <label>Their username<input name="username" autoComplete="off" autoCapitalize="none" spellCheck={false} required /></label>
          <label className="desk-tick"><input name="sure" type="checkbox" />They asked for this from that account</label>
          <button className="button is-plain" disabled={removing}>Delete their details</button>
          <Said note={gone} />
        </form>
      )}
    </div>
  );
}
