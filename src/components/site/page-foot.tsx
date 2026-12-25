import Link from "next/link";
import { site } from "@/content/site";
import { Edge } from "./edge";

export function PageFoot({ drawn }: { drawn?: boolean }) {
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
        <p>{drawn && "Drawn scenes hold the place until the club picks a photograph."}</p>
        <a href={site.instagram.url} target="_blank" rel="noreferrer" className="button">@{site.instagram.handle}</a>
      </div>
    </footer>
  );
}
