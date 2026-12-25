import Link from "next/link";
import { Doodle } from "@/components/doodles/doodle";

export default function NotFound() {
  return (
    <main className="wrap grid min-h-svh content-center justify-items-start gap-6">
      <Doodle name="cross" className="w-20 text-(--color-pencil)" />
      <h1 className="title">This frame didn&rsquo;t come out</h1>
      <p className="text-lg text-(--color-mute)">There&rsquo;s no page at this address.</p>
      <Link href="/" className="button">
        Back to Byte Vault
      </Link>
    </main>
  );
}
