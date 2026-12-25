import type { Metadata } from "next";
import Link from "next/link";
import { ForgetMe } from "@/components/privacy/forget-me";
import { PageFoot } from "@/components/site/page-foot";
import { PageNav } from "@/components/site/page-nav";
import { InstagramLink } from "@/components/site/instagram-link";
import { site } from "@/content/site";
import { currentViewer } from "@/server/session";

export const metadata: Metadata = { title: "Delete your details | Byte Vault", description: "How to have everything Byte Vault knows about you deleted." };

// Asked on every visit: the page depends on who is looking.
export const dynamic = "force-dynamic";

export default async function DeletePage() {
  const viewer = await currentViewer();
  return (
    <>
      <PageNav />
      <main className="page">
        <article className="wrap plain">
          <h1 className="title">Delete your details</h1>
          <p className="lead">This removes your Instagram username, id and follow check from {site.name}, and locks the albums on all your devices.</p>

          <h2>Do it yourself</h2>
          <ForgetMe username={viewer?.username ?? null} />

          <h2>Or ask us</h2>
          <p>Send &ldquo;delete my data&rdquo; to <InstagramLink to="chat">@{site.instagram.handle} on Instagram</InstagramLink>, from the account you unlocked with. An admin deletes it by hand.</p>
          <p>Your messages to the club are in Instagram, not here. You can remove those in the Instagram app.</p>
          <p><Link href="/privacy">What we keep, and for how long</Link></p>
        </article>
      </main>
      <PageFoot />
    </>
  );
}
