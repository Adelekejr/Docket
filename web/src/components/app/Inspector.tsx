"use client";

import { useState } from "react";
import { invoiceAddress, invoiceLabel } from "@docket/client/address";
import type { Booking, Invoice } from "@docket/client/contract";
import { actions, trail, type ActionKind } from "@/lib/invoices";
import { formatXlm } from "@/lib/format";
import { useMounted } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { formatDateTime, formatTime } from "@/lib/time";
import { AddressBox, CopyButton } from "../ui/Copy";
import { StatusPill } from "../ui/Pill";
import { buttonClass } from "../ui/button";
import { ActionResult } from "./ActionResult";
import { ProofInspector } from "./ProofInspector";
import d from "./dash.module.css";

const SOURCE_LABEL: Record<Booking["source"], string> = { Pay: "Recorded by contract", Book: "Booked by merchant" };

export function Inspector({ invoice, bookings, open, onClose }: { invoice: Invoice; bookings: Booking[]; open: boolean; onClose(): void }) {
  const { merchant, run, reload, keeper } = useSession();
  const mounted = useMounted();
  const [reason, setReason] = useState<string | null>(null);
  const [proofFor, setProofFor] = useState<number | null>(bookings.length ? bookings.length - 1 : null);
  if (!merchant) return null;
  const address = invoiceAddress(merchant.contractId, invoice.id);
  const link = typeof window === "undefined" ? `/pay/${merchant.contractId}/${invoice.id}` : `${window.location.origin}/pay/${merchant.contractId}/${invoice.id}`;
  const now = BigInt(Math.floor(Date.now() / 1000));
  const rules = actions(invoice, now);
  const runAction = (kind: ActionKind) =>
    run(kind, (c, signer) => {
      switch (kind) {
        case "withdraw": return c.withdraw(signer, invoice.id);
        case "refundSurplus": return c.refundSurplus(signer, invoice.id);
        case "void": return c.void(signer, invoice.id);
        case "expire": return c.expire(signer, invoice.id);
        case "refundPaid": return c.refundPaid(signer, invoice.id);
      }
    });
  const unbooked = keeper.pending.filter((e) => e.id === invoice.id).length;
  return (
    <>
      <div className={`${d.scrim} ${open ? d.scrimOn : ""}`} onClick={onClose} aria-hidden="true" />
      <aside className={`${d.card} ${d.insp} ${open ? d.inspOpen : ""}`} aria-label={`Invoice ${invoiceLabel(invoice.id)}`}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <span className="label">{invoiceLabel(invoice.id)}</span>
          <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <StatusPill state={invoice.state} extra={invoice.state === "Overpaid" ? `+${formatXlm(invoice.paid - invoice.due)}` : undefined} />
            <button type="button" className={`${buttonClass("soft", "small")} ${d.close}`} onClick={onClose} aria-label="Close">✕</button>
          </span>
        </div>
        <div>
          <h2 style={{ fontSize: 28, overflowWrap: "anywhere" }}>{invoice.client}</h2>
          {invoice.note ? <p className="muted" style={{ fontSize: 13.5, marginTop: 4 }}>{invoice.note}</p> : null}
          <p className="faint" style={{ fontSize: 13, marginTop: 4 }}>Due {mounted ? formatDateTime(invoice.dueDate) : "…"}</p>
        </div>
        <div className={d.blk}>
          <div className={d.kv}><span className="label">Amount due</span><span className="mono">{formatXlm(invoice.due)} XLM</span></div>
          <div className={d.kv}><span className="label">Recorded</span><span className="mono">{formatXlm(invoice.paid)} XLM</span></div>
          <div className={d.kv}><span className="label">Held</span><span className="mono">{formatXlm(invoice.held)} XLM</span></div>
          {unbooked > 0 ? <div className={d.kv}><span className="label">Unbooked</span><span>Received on-chain ({unbooked})</span></div> : null}
        </div>
        <div className={d.blk}>
          <h4 className="label">State trail</h4>
          {trail(invoice, bookings).map((t, i) => (
            <div key={i} className={d.step}>
              <i>{i + 1}</i>
              <span>{t.label === "Payment" ? `${formatXlm(t.amount!)} · ${SOURCE_LABEL[t.source!]}` : t.label}</span>
              <span className="mono faint" style={{ fontSize: 11.5 }}>{t.at !== null && mounted ? formatTime(t.at) : ""}</span>
            </div>
          ))}
        </div>
        <div className={d.blk}>
          <h4 className="label">Invoice address</h4>
          <AddressBox value={address} label="Copy invoice address" className="" />
          <div className={d.kv} style={{ marginTop: 6 }}>
            <span className="label">Pay link</span>
            <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <a href={`/pay/${merchant.contractId}/${invoice.id}`} target="_blank" rel="noreferrer" style={{ fontWeight: 600, color: "var(--teal)" }}>Open</a>
              <CopyButton text={link} label="Copy pay link" />
            </span>
          </div>
        </div>
        {bookings.length > 0 ? (
          <div className={d.blk}>
            <h4 className="label">Payment Proof Inspector</h4>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
              {bookings.map((b, i) => (
                <button key={i} type="button" className={buttonClass(proofFor === i ? "ink" : "soft", "small")} onClick={() => setProofFor(i)} aria-pressed={proofFor === i}>
                  #{i + 1} {formatXlm(b.amount)}
                </button>
              ))}
            </div>
            {proofFor !== null && bookings[proofFor] ? (
              <ProofInspector contractId={merchant.contractId} invoiceId={invoice.id} booking={bookings[proofFor]!} deployLedger={merchant.deployLedger} />
            ) : null}
          </div>
        ) : null}
        <div className={d.acts}>
          <button type="button" className={buttonClass("soft")} onClick={reload}>Sync events</button>
          {rules.map((r) => (
            <button
              key={r.kind}
              type="button"
              className={buttonClass(r.allowed ? (r.kind === "void" ? "line" : "ink") : "soft")}
              aria-disabled={!r.allowed}
              title={r.allowed ? undefined : r.reason}
              style={r.allowed ? undefined : { opacity: 0.5 }}
              onClick={() => (r.allowed ? (setReason(null), void runAction(r.kind)) : setReason(`${r.label}: ${r.reason}`))}
            >
              {r.label}{r.kind === "withdraw" && r.allowed ? ` ${formatXlm(invoice.held)}` : ""}
            </button>
          ))}
        </div>
        {reason ? <p className={d.reason} role="status">{reason}</p> : null}
        <ActionResult only={["withdraw", "refundSurplus", "void", "expire", "refundPaid"]} />
      </aside>
    </>
  );
}
