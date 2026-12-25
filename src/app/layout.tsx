import type { Metadata, Viewport } from "next";
import { Covered_By_Your_Grace, Figtree } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const sans = Figtree({ subsets: ["latin"], variable: "--font-figtree" });
const hand = Covered_By_Your_Grace({ subsets: ["latin"], weight: "400", variable: "--font-grace" });

export const metadata: Metadata = {
  title: "Byte Vault | Byte Club photo archive",
  description: "Event photographs from St. Martin's Engineering College, Hyderabad, by Byte Club, the CSE media club.",
};

export const viewport: Viewport = { themeColor: "#0e0d10", colorScheme: "dark" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${hand.variable}`} data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
