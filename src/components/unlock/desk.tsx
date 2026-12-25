"use client";

import { useActionState } from "react";
import { decide, signIn, signOut, type Note } from "@/app/team/actions";
import type { Mode } from "@/features/unlock/unlock";
import type { TeamMember } from "@/server/session";

const Said = ({ note }: { note: Note }) => <p role="status" className="desk-note" data-good={note?.good || undefined}>{note?.text}</p>;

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
  admin: "Automatic checking is off because Instagram isn\u2019t connected. Every code needs a person.",
  off: "Unlocking is closed until the server has all its settings.",
};

export function Desk({ member, mode }: { member: TeamMember; mode: Mode }) {
  const [note, send, busy] = useActionState(decide, null);
  return (
    <div className="desk">
      <div className="desk-who">
        <span>{member.name}</span>
        <form action={signOut}><button className="gate-quiet">Sign out</button></form>
      </div>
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
    </div>
  );
}
