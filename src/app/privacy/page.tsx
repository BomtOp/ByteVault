import type { Metadata } from "next";
import Link from "next/link";
import { PageFoot } from "@/components/site/page-foot";
import { PageNav } from "@/components/site/page-nav";
import { InstagramLink } from "@/components/site/instagram-link";
import { site } from "@/content/site";

export const metadata: Metadata = { title: "Privacy | Byte Vault", description: "What Byte Vault keeps about you, for how long, and how to have it deleted." };


export default function PrivacyPage() {
  return (
    <>
      <PageNav />
      <main className="page">
        <article className="wrap plain">
          <h1 className="title">Privacy</h1>
          <p className="lead">{site.name} is the photo archive of {site.club}, the CSE media club at {site.college}, {site.city}. You can look around without telling us anything. We only keep details when you unlock the albums.</p>
          <p>Last changed 2 January 2027.</p>

          <h2>What we keep when you unlock</h2>
          <ul>
            <li><strong>Your Instagram username</strong>, and the id number Instagram gives your account when you message the club.</li>
            <li><strong>Whether you follow the club</strong>, and when we last checked.</li>
            <li><strong>Which devices you unlocked</strong>, as random keys that say nothing about the device.</li>
            <li><strong>A scrambled form of your internet address</strong>, so that nobody can ask for codes without end.</li>
          </ul>
          <p>We read the one-time code in your message. The message itself stays in the club&rsquo;s Instagram inbox and is not copied here. We don&rsquo;t ask Instagram for your photos, your followers or your password.</p>

          <h2>What we use it for</h2>
          <p>Only to open the albums for people who follow @{site.instagram.handle}, and to close them again when someone unfollows. We don&rsquo;t sell it, show it to other visitors or use it for advertising. There are no advertising or tracking cookies: the few cookies here only remember that a device is unlocked, waiting for a code or signed in by the club&rsquo;s team, and which photos come up next.</p>

          <h2>How long we keep it</h2>
          <ul>
            <li>Access ends after 30 days. Your details go once 90 days have passed since we last checked your follow and no device is unlocked.</li>
            <li>A code and the scrambled address go within about three days of the code running out.</li>
            <li>When someone in the club approves you by hand, a record of that decision is kept. Your username is taken out of it after a year.</li>
          </ul>

          <h2>Who handles it</h2>
          <p>The club&rsquo;s admins, and the companies that run the site for us: Vercel serves the pages, Supabase stores the details, Google Drive stores the photographs, and Meta runs Instagram.</p>

          <h2 id="faces">Finding your photographs by face</h2>
          <p>People who have unlocked the albums can take a selfie to find the photographs they are in.</p>
          <ul>
            <li><strong>Your selfie stays on your device.</strong> Your browser turns the face in it into 128 numbers and sends only those. We compare them once and don&rsquo;t keep them.</li>
            <li><strong>Faces in the albums are kept as numbers too</strong>, so that they can be compared. They carry no name, aren&rsquo;t shown to anyone and aren&rsquo;t used for anything else. They go when the photograph goes.</li>
            <li><strong>We note when you searched</strong>, to limit it to 40 searches a day. The note goes within about two days.</li>
          </ul>
          <p>Use it only for your own face. If you don&rsquo;t want to be found this way, <InstagramLink to="chat">message the club on Instagram</InstagramLink> with the album and photograph you are in, and we&rsquo;ll take your face out of the search.</p>

          <h2>Photographs of you</h2>
          <p>If you are in a photograph and want it taken down, <InstagramLink to="chat">message the club on Instagram</InstagramLink> with the album&rsquo;s name and which photograph it is.</p>

          <h2>Have your details deleted</h2>
          <p>You can do it yourself, or ask us. <Link href="/privacy/delete">How to delete your details</Link>.</p>
        </article>
      </main>
      <PageFoot />
    </>
  );
}
