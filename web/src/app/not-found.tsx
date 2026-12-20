import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { Wordmark } from "@/components/ui/Logo";

export const metadata: Metadata = { title: "Page not found" };

/** Any unknown address. Plain links only: no wallet code (Privy) loads here. */
export default function NotFound() {
  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24 }}>
      <div style={{ display: "grid", gap: 16, maxWidth: 440, textAlign: "center", justifyItems: "center" }}>
        <Link href="/" aria-label="Docket home"><Wordmark id="nf-mark" /></Link>
        <span className="label">404</span>
        <h1 style={{ fontSize: 32 }}>This page does not exist</h1>
        <p className="muted">The address may be mistyped, or the page has moved. Docket runs on Stellar Testnet only.</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
          <Link href="/" className={buttonClass("ink")}>Back to the homepage</Link>
          <Link href="/app" className={buttonClass("line")}>Open the app</Link>
        </div>
      </div>
    </main>
  );
}
