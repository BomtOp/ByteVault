import Link from "next/link";
import { InstagramLink } from "@/components/site/instagram-link";
import { site } from "@/content/site";
import { Edge } from "./edge";

export function PageFoot() {
  return (
    <footer className="page-foot">
      <Edge paper="var(--paper-deep)" />
      <div className="wrap signoff-foot">
        <p>
          {site.club}, the CSE media club
          <br />
          {site.college}, {site.city}
          <br />
          <Link href="/privacy">Privacy</Link>
        </p>
        <InstagramLink to="profile" className="button">@{site.instagram.handle}</InstagramLink>
      </div>
    </footer>
  );
}
