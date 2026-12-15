import type { Metadata } from "next";
import Link from "next/link";
import { TESTNET } from "@docket/client/config";
import { PROOF } from "@docket/client/evidence";
import { CopyButton } from "@/components/ui/Copy";
import { Wordmark } from "@/components/ui/Logo";
import { buttonClass } from "@/components/ui/button";
import { LiveInspect } from "@/components/proof/LiveInspect";
import judge from "@/components/judge/judge.module.css";
import styles from "@/components/proof/proof.module.css";

export const metadata: Metadata = { title: "Proof on Testnet · Docket" };

const short = (key: string) => `${key.slice(0, 8)}…${key.slice(-6)}`;

export default function ProofPage() {
  return (
    <main className={judge.page}>
      <header className={judge.bar}>
        <Link href="/" aria-label="Docket home">
          <Wordmark id="proof-logo" />
        </Link>
        <nav className={judge.links} aria-label="Docket">
          <Link className={buttonClass("ghost", "small")} href="/judge">
            Walkthrough
          </Link>
          <Link className={buttonClass("ink", "small")} href="/app">
            Dashboard
          </Link>
        </nav>
      </header>
      <section className={judge.hero}>
        <span className="label">Proof · Stellar Testnet only</span>
        <h1>Real transactions, made by Docket.</h1>
        <p className="muted">
          Every hash on this page is a Testnet transaction this project made while it was built. Each one opens on stellar.expert. Testnet XLM has no
          real value.
        </p>
      </section>
      <LiveInspect />
      <div className={styles.groups}>
        {PROOF.groups.map((group) => (
          <section key={group.title} className={styles.group} aria-labelledby={`g-${group.contractId}-${group.title.length}`}>
            <h3 id={`g-${group.contractId}-${group.title.length}`}>{group.title}</h3>
            <p className="muted">{group.note}</p>
            <a className={`${styles.contract} mono`} href={`${TESTNET.explorerUrl}/contract/${group.contractId}`} target="_blank" rel="noreferrer">
              {short(group.contractId)} ↗
            </a>
            <ol className={styles.rows}>
              {group.items.map((item) => (
                <li key={item.tx} className={styles.row}>
                  <span>
                    {item.label}
                    {item.contractId ? <span className="faint mono"> · {short(item.contractId)}</span> : null}
                  </span>
                  <a className="mono" href={`${TESTNET.explorerUrl}/tx/${item.tx}`} target="_blank" rel="noreferrer">
                    {short(item.tx)} ↗
                  </a>
                  <CopyButton text={item.tx} label="Copy transaction hash" />
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
      <p className={`${styles.check} faint`}>
        The Expired path's transactions are on the <Link href="/judge">walkthrough</Link>. To check every hash yourself: <span className="mono">npm run check-proof</span>.
      </p>
    </main>
  );
}
