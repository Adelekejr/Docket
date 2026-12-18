"use client";

import { TESTNET } from "@docket/client/config";
import { DocketError } from "@docket/client/errors";
import { AGING } from "@docket/client/evidence";
import { formatXlm } from "@/lib/format";
import { useMounted } from "@/lib/hooks";
import { formatDateTime } from "@/lib/time";
import styles from "./judge.module.css";

const LABEL: Record<string, string> = {
  "create_invoice (unbooked W payment)": "Invoice A created (3.00 XLM)",
  "create_invoice (short payment)": "Invoice B created (5.00 XLM)",
  "SAC transfer to W address, on time, not booked": "A: 3.00 XLM sent to its W address on time, left unbooked",
  "pay (short)": "B: 2.00 XLM paid with pay, an accidental short payment",
  "read back after seeding": "Read back: A Open, B Partially paid, 3.00 XLM unaccounted",
  "expire (unbooked W payment)": "A expired (72 hours after its due date)",
  "expire (short payment)": "B expired",
  "book of the on-time deposit after expiry: rejected (simulated)": "Booking A's on-time deposit is rejected: it stays an unmatched deposit",
  "unaccounted before return_stray": "Read back: unaccounted before the return",
  "return_stray to the payer": "Merchant returns A's deposit with return_stray",
  "refund_paid (short payment)": "B's 2.00 XLM goes back to the payer with refund_paid",
  "read back after finishing": "Read back after finishing",
};

const STATE: Record<string, string> = { Open: "Open", PartiallyPaid: "Partially paid", Expired: "Expired" };
const xlm = (stroops: unknown) => `${formatXlm(BigInt(String(stroops)))} XLM`;

/** What a step without a transaction returned: a simulated rejection or a read-back of the contract. */
function outcome(step: string, detail: Record<string, unknown>): string | null {
  if (typeof detail.error === "number") return `Rejected by the contract: ${new DocketError(detail.error, "").name} (simulated, nothing sent)`;
  if (step === "unaccounted before return_stray") return `Unaccounted: ${xlm(detail.unaccounted)}`;
  if (step === "read back after finishing")
    return `A ${STATE[String(detail.unbookedState)]}, B ${STATE[String(detail.shortPaidState)]}, held for B ${xlm(detail.shortPaidHeld)}, unaccounted ${xlm(detail.unaccounted)}`;
  return null;
}

/** The Expired path from the real transactions in deployments/aging.json (seeded 15 Dec, finished 18 Dec 2026). */
export function ExpiredPath() {
  const mounted = useMounted();
  return (
    <>
      <div className={styles.head}>
        <span className="label">Recorded real transactions · demo contract</span>
        <h2>Expired path</h2>
        <p className="muted">
          An invoice can only expire 72 hours after its due date, so this cannot run live. These are real Testnet transactions on the demo contract,
          made for this path: seeded on 15 Dec 2026 and finished on 18 Dec 2026, once the 72 hours had passed. A payment that arrives after expiry is not booked into the invoice: it stays an unmatched deposit and the merchant can
          return it.
        </p>
      </div>
      <ol className={styles.steps}>
        {AGING.steps.map((s) => (
          <li key={s.step} className={styles.step} data-state="done">
            <span className={styles.dot} aria-hidden="true">
              ✓
            </span>
            <div>
              <b>{LABEL[s.step] ?? s.step}</b>
              <p className="faint">{mounted ? formatDateTime(Date.parse(s.at) / 1000) : " "}</p>
              {outcome(s.step, s.detail) ? <p className="muted">{outcome(s.step, s.detail)}</p> : null}
              {s.tx ? (
                <a className={styles.tx} href={`${TESTNET.explorerUrl}/tx/${s.tx}`} target="_blank" rel="noreferrer">
                  <span className="label">ledger {s.ledger}</span>
                  <span className="mono">
                    {s.tx.slice(0, 10)}…{s.tx.slice(-6)} ↗
                  </span>
                </a>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
      <a className={styles.contract} href={`${TESTNET.explorerUrl}/contract/${AGING.contractId}`} target="_blank" rel="noreferrer">
        <span className="label">Demo contract</span>
        <span className="mono">{AGING.contractId} ↗</span>
      </a>
    </>
  );
}
