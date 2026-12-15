import Link from "next/link";
import { Walkthrough } from "@/components/judge/Walkthrough";
import { Wordmark } from "@/components/ui/Logo";
import { buttonClass } from "@/components/ui/button";
import styles from "@/components/judge/judge.module.css";

export default function JudgePage() {
  return (
    <main className={styles.page}>
      <header className={styles.bar}>
        <Link href="/" aria-label="Docket home">
          <Wordmark id="judge-logo" />
        </Link>
        <nav className={styles.links} aria-label="Docket">
          <Link className={buttonClass("ghost", "small")} href="/proof">
            Proof
          </Link>
          <Link className={buttonClass("ink", "small")} href="/app">
            Dashboard
          </Link>
        </nav>
      </header>
      <section className={styles.hero}>
        <span className="label">Judge Walkthrough · Stellar Testnet</span>
        <h1>Run every path on Testnet.</h1>
        <p className="muted">
          One click per scenario. Each one sends real Testnet transactions from a temporary merchant and payer that live only in this tab, and shows
          every hash. The invoices also appear in your dashboard. The Expired path is the one exception: it takes 72 hours, so it is shown from
          transactions recorded earlier.
        </p>
      </section>
      <Walkthrough />
    </main>
  );
}
