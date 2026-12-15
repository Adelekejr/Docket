"use client";

import { useEffect, useState } from "react";
import { invoiceLabel } from "@docket/client/address";
import { TESTNET } from "@docket/client/config";
import { DocketContract, type Booking, type Invoice } from "@docket/client/contract";
import { PROOF } from "@docket/client/evidence";
import { ProofInspector } from "@/components/app/ProofInspector";
import { StatusPill } from "@/components/ui/Pill";
import { Skeleton, Notice } from "@/components/ui/States";
import { buttonClass } from "@/components/ui/button";
import { plainError } from "@/lib/errors";
import { formatXlm } from "@/lib/format";
import styles from "./proof.module.css";

type Read = { status: "loading" } | { status: "error"; error: string } | { status: "ready"; invoice: Invoice; bookings: Booking[] };

/** Reads the featured W-address payment from the chain now and checks its booking. */
export function LiveInspect() {
  const { contractId, invoiceId: raw, title } = PROOF.inspect;
  const invoiceId = BigInt(raw);
  const [read, setRead] = useState<Read>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    const contract = new DocketContract(TESTNET, contractId);
    Promise.all([contract.invoice(invoiceId), contract.bookings(invoiceId)])
      .then(([invoice, bookings]) => live && setRead({ status: "ready", invoice, bookings }))
      .catch((failure) => live && setRead({ status: "error", error: plainError(failure) }));
    return () => {
      live = false;
    };
  }, [contractId, invoiceId, attempt]);

  return (
    <section className={styles.feature} aria-labelledby="inspect-title">
      <div className={styles.featureHead}>
        <div>
          <span className="label">Checked live in your browser</span>
          <h2 id="inspect-title">{title}</h2>
        </div>
        {read.status === "ready" ? <StatusPill state={read.invoice.state} /> : null}
      </div>
      {read.status === "loading" ? <Skeleton h={220} style={{ borderRadius: 16 }} /> : null}
      {read.status === "error" ? (
        <Notice
          title="The contract cannot be read right now"
          tone="error"
          action={
            <button type="button" className={buttonClass("ink", "small")} onClick={() => setAttempt((a) => a + 1)}>
              Try again
            </button>
          }
        >
          {read.error} The record may also be archived and need a restore. Nothing is shown as checked until it can be read.
        </Notice>
      ) : null}
      {read.status === "ready" ? (
        <>
          <p className="muted">
            {invoiceLabel(invoiceId)} for {read.invoice.client}: {formatXlm(read.invoice.paid)} of {formatXlm(read.invoice.due)} XLM recorded, read from the
            contract just now. Below, the Payment Proof Inspector re-fetches the transfer from the chain and puts it next to the merchant's booking.
          </p>
          {read.bookings.map((b) => (
            <div key={`${b.txHash}:${b.eventIndex}`} style={{ display: "grid", gap: 10 }}>
              <span className={styles.source}>
                {b.source === "Book" ? "Booked by merchant" : "Recorded by contract"} · {formatXlm(b.amount)} XLM
              </span>
              <ProofInspector contractId={contractId} invoiceId={invoiceId} booking={b} deployLedger={b.ledger} />
            </div>
          ))}
        </>
      ) : null}
    </section>
  );
}
