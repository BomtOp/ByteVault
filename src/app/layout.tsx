import type { Metadata, Viewport } from "next";
import { Bagel_Fat_One, Covered_By_Your_Grace, Figtree } from "next/font/google";
import type { ReactNode } from "react";
import { Away } from "@/components/site/away";
import { Turns } from "@/components/site/turn";
import { currentTurn } from "@/server/turn";
import "./globals.css";

const sans = Figtree({ subsets: ["latin"], variable: "--font-figtree" });
const fat = Bagel_Fat_One({ subsets: ["latin"], weight: "400", variable: "--font-bagel" });
const hand = Covered_By_Your_Grace({ subsets: ["latin"], weight: "400", variable: "--font-grace" });

const home = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const metadata: Metadata = {
  metadataBase: new URL(home ? `https://${home}` : "http://localhost:3000"),
  title: "Byte Vault | Byte Club photo archive",
  description: "Event photographs from St. Martin's Engineering College, Hyderabad, by Byte Club, the CSE media club.",
};

export const viewport: Viewport = { themeColor: "#ffe3e6", colorScheme: "light" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const turn = await currentTurn();
  return (
    <html lang="en" className={`${sans.variable} ${fat.variable} ${hand.variable}`} data-scroll-behavior="smooth">
      <body>
        <Turns turn={turn}>{children}</Turns>
        <Away />
      </body>
    </html>
  );
}
