"use client";

import { useEffect, useReducer, useRef } from "react";
import { TESTNET } from "@docket/client/config";
import type { Booking } from "@docket/client/contract";
import { recordedPayments, transfersInTransaction } from "@docket/client/events";
import { horizonTransfers } from "@docket/client/horizon";
import { compareBooking, type ChainSide, type InspectorRow, type Verdict } from "@docket/client/inspector";
import { rpcServer } from "@docket/client/tx";
import { formatXlm, shortKey } from "@/lib/format";
import { bookingKey, inspectorView, type InspectorEvent, type InspectorView } from "@/lib/inspectorView";
import { CopyButton } from "../ui/Copy";
import { Skeleton } from "../ui/States";
import d from "./dash.module.css";
import p from "./proof.module.css";

type Result =
  | { status: "book"; rows: InspectorRow[]; verdict: Verdict; source: ChainSide["source"] | null }
  | { status: "pay"; txHash: string | null; transfer: { from: string; amount: bigint } | null };

/** Reads one transfer back from the chain: RPC first, then Horizon for older history. */
async function chainSide(contractId: string, booking: Booking): Promise<ChainSide | null> {
  const txHash = booking.txHash!;
  try {
    const transfers = await transfersInTransaction(TESTNET, txHash, contractId);
    const t = transfers.find((x) => x.eventIndex === booking.eventIndex);
    if (t) return { source: "rpc", txHash, ledger: t.ledger, from: t.from, amount: t.amount, invoiceId: t.toMuxedId };
  } catch {
    // Not in the RPC window (or RPC unreachable): try Horizon below.
  }
  try {
    const found = await horizonTransfers(TESTNET, txHash, contractId);
    return found.length === 1 ? { source: "horizon", ...found[0]!, invoiceId: found[0]!.toMuxedId } : null;
  } catch {
    return null;
  }
}

async function inspect(contractId: string, invoiceId: bigint, booking: Booking, deployLedger: number): Promise<Result> {
  if (booking.source === "Book") {
    const chain = await chainSide(contractId, booking);
    return { status: "book", ...compareBooking(invoiceId, booking, chain), source: chain?.source ?? null };
  }
  try {
    const { oldestLedger } = await rpcServer(TESTNET).getHealth();
    const start = Math.max(oldestLedger, deployLedger, booking.ledger - 1);
    const pay = (await recordedPayments(TESTNET, contractId, invoiceId, start)).find((x) => x.ledger === booking.ledger && x.amount === booking.amount);
    if (!pay) return { status: "pay", txHash: null, transfer: null };
    const t = (await transfersInTransaction(TESTNET, pay.txHash, contractId))[0];
    return { status: "pay", txHash: pay.txHash, transfer: t ? { from: t.from, amount: t.amount } : null };
  } catch {
    return { status: "pay", txHash: null, transfer: null };
  }
}

const show = (label: string, v: string) => (label === "Amount" ? `${formatXlm(BigInt(v))}` : label === "Invoice" || label === "Ledger" ? v : shortKey(v, 6, 6));

/** Payment Proof Inspector: the raw chain event next to Docket's record of it. Never defaults to a tick. */
export function ProofInspector({ contractId, invoiceId, booking, deployLedger }: { contractId: string; invoiceId: bigint; booking: Booking; deployLedger: number }) {
  const key = bookingKey(booking);
  const [view, dispatch] = useReducer(
    (state: InspectorView<Result>, event: InspectorEvent<Result>) => inspectorView(state, event),
    { key, status: "loading" },
  );
  // The dashboard hands over a fresh booking object on every refresh; only its own fields decide a new check.
  const latest = useRef(booking);
  useEffect(() => {
    latest.current = booking;
  }, [booking]);
  useEffect(() => {
    let live = true;
    dispatch({ type: "CHECK", key });
    void inspect(contractId, invoiceId, latest.current, deployLedger).then((result) => live && dispatch({ type: "RESULT", key, result }));
    return () => {
      live = false;
    };
  }, [contractId, invoiceId, key, deployLedger]);

  if (view.status === "loading" || view.key !== key) return <div className={p.box}><Skeleton h={14} w="60%" /><Skeleton h={14} /><Skeleton h={14} w="80%" /></div>;
  const { result } = view;
  if (result.status === "pay") {
    return (
      <div className={p.box}>
        <p className={p.verdict} data-tone="contract">Recorded by contract</p>
        <p className="muted" style={{ fontSize: 13 }}>The transfer and the record are one transaction, so there is no claim to check.</p>
        {result.txHash ? (
          <>
            <div className={d.kv}><span className="label">Transaction</span><Hash hash={result.txHash} /></div>
            {result.transfer ? (
              <>
                <div className={d.kv}><span className="label">Transfer from</span><span className="mono">{shortKey(result.transfer.from, 6, 6)}</span></div>
                <div className={d.kv}><span className="label">Amount</span><span className="mono">{formatXlm(result.transfer.amount)} XLM</span></div>
              </>
            ) : null}
          </>
        ) : (
          <p className="faint" style={{ fontSize: 12.5 }}>The transaction is older than the RPC window, so its hash is not shown here. The record itself is on-chain.</p>
        )}
      </div>
    );
  }
  return (
    <div className={p.box}>
      <p className={p.verdict} data-tone={result.verdict === "Matches the chain" ? "ok" : result.verdict === "Does not match" ? "bad" : "unknown"}>{result.verdict}</p>
      {result.rows.length > 0 ? (
        <div className={p.cmp} role="table" aria-label="Chain event compared with Docket booking">
          <div className={p.cr} role="row"><span role="columnheader" /><span className="label" role="columnheader">Chain{result.source === "horizon" ? " (Horizon)" : ""}</span><span className="label" role="columnheader">Booking</span><span role="columnheader" /></div>
          {result.rows.map((r) => (
            <div key={r.label} className={p.cr} role="row">
              <span className="label" role="cell">{r.label}</span>
              <span className="mono" role="cell">{show(r.label, r.chain)}</span>
              <span className="mono" role="cell">{show(r.label, r.booked)}</span>
              <span role="cell" className={r.match ? p.ok : p.bad} aria-label={r.match ? "matches" : "differs"} />
            </div>
          ))}
        </div>
      ) : (
        <p className="muted" style={{ fontSize: 13 }}>The chain could not be read right now. Try again, or look the transaction up on an explorer.</p>
      )}
      {booking.txHash ? <div className={d.kv}><span className="label">Transaction</span><Hash hash={booking.txHash} /></div> : null}
    </div>
  );
}

export function Hash({ hash }: { hash: string }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
      <a className="mono" href={`${TESTNET.explorerUrl}/tx/${hash}`} target="_blank" rel="noreferrer" style={{ textDecoration: "underline", textUnderlineOffset: 3 }}>
        {shortKey(hash, 6, 6)}
      </a>
      <CopyButton text={hash} label="Copy hash" />
    </span>
  );
}
