"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { InstagramLink } from "@/components/site/instagram-link";
import { site } from "@/content/site";

const links = [["/archive", "Albums"], ["/newsletter", "Newsletter"], ["/unlock", "Unlock"]] as const;

/** The same paper pill as the home page, for pages without sections to track. */
export function PageNav() {
  const here = usePathname();
  return (
    <header className="nav">
      <div className="nav-bar">
        <Link href="/" className="nav-name">{site.name}</Link>
        <nav aria-label="Pages">
          {links.map(([href, label]) => (
            <Link key={href} href={href} className="nav-link" aria-current={here.startsWith(href) ? "page" : undefined}>
              {here.startsWith(href) && <i />}
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        <InstagramLink to="profile" className="button small nav-insta">Instagram</InstagramLink>
      </div>
    </header>
  );
}
