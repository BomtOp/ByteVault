import Link from "next/link";

export default function NotFound() {
  return (
    <main className="lost">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/crew/snap.webp" width={400} height={500} alt="" />
      <h1 className="title">This frame didn&rsquo;t come out</h1>
      <p className="lead">There&rsquo;s no page at this address.</p>
      <Link href="/" className="button">
        Back to Byte Vault
      </Link>
    </main>
  );
}
