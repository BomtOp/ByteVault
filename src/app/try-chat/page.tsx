import type { Metadata } from "next";
import { chatTrials } from "@/features/unlock/instagram-links";

export const metadata: Metadata = { title: "Try the chat links", robots: { index: false, follow: false } };

/** Temporary, for the club: finds which address opens the chat on a real phone. Nothing links here. */
export default function TryChat() {
  return (
    <main className="try-chat">
      <h1>Which one opens the chat?</h1>
      <p>For the Byte Club team. Open this page inside Instagram, tap each number, then come back. Note the numbers that land in the Byte Club chat in the app.</p>
      <ol>
        {chatTrials.map((address, i) => (
          <li key={address}><a href={address} className="button">Try {i + 1}</a></li>
        ))}
      </ol>
    </main>
  );
}
