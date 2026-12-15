"use client";

import { invoiceLabel } from "@docket/client/address";
import { TESTNET } from "@docket/client/config";
import s from "@/components/app/app.module.css";
import d from "@/components/app/dash.module.css";
import { ProofInspector } from "@/components/app/ProofInspector";
import { Notice, Skeleton } from "@/components/ui/States";
import { formatXlm, shortKey } from "@/lib/format";
import { useMounted } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { formatTime } from "@/lib/time";

/** Every recorded payment of this contract, each checked against the chain in this browser. */
export default function Proof() {
  const { merchant, load } = useSession();
  const mounted = useMounted();
  if (!merchant) return <Notice title="No merchant yet">Start Judge Mode or connect Freighter on the Invoices page.</Notice>;
  const payments =
    load.status === "ready"
      ? load.rows.flatMap((r) => (r.ok ? r.bookings.map((b, i) => ({ id: r.id, client: r.invoice.client, b, i })) : []))
      : null;
  return (
    <>
      <div className={s.head}>
        <div><span className="label">Payment Proof Inspector</span><h1 style={{ marginTop: 8 }}>Proof</h1></div>
        <a href={`${TESTNET.explorerUrl}/contract/${merchant.contractId}`} target="_blank" rel="noreferrer" className="mono" style={{ textDecoration: "underline" }}>
          {shortKey(merchant.contractId, 6, 6)} on the explorer
        </a>
      </div>
      {payments === null ? (
        <div className={`${d.card} ${d.list}`} style={{ display: "grid", gap: 10, padding: 20 }}><Skeleton h={18} /><Skeleton h={18} w="70%" /></div>
      ) : payments.length === 0 ? (
        <Notice title="No recorded payments yet">Payments appear here once an invoice is paid through the pay page or a deposit is booked.</Notice>
      ) : (
        <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 380px), 1fr))" }}>
          {payments.map(({ id, client, b, i }) => (
            <section key={`${id}-${i}`} className={`${d.card} ${d.lift}`} style={{ padding: 18, display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <span className="label">{invoiceLabel(id)} · #{i + 1}</span>
                <span className="label">{mounted ? formatTime(b.paidAt) : ""}</span>
              </div>
              <h2 style={{ fontSize: 22 }}>{formatXlm(b.amount)} XLM <span className="muted" style={{ fontSize: 14, fontFamily: "var(--font-ui)", fontWeight: 500, letterSpacing: 0 }}>from {client}</span></h2>
              <ProofInspector contractId={merchant.contractId} invoiceId={id} booking={b} deployLedger={merchant.deployLedger} />
            </section>
          ))}
        </div>
      )}
    </>
  );
}
