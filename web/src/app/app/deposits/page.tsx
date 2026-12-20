"use client";

import { TESTNET } from "@docket/client/config";
import s from "@/components/app/app.module.css";
import d from "@/components/app/dash.module.css";
import { ActionResult } from "@/components/app/ActionResult";
import { Hash } from "@/components/app/ProofInspector";
import { UnbookedBar } from "@/components/app/UnbookedBar";
import { buttonClass } from "@/components/ui/button";
import { Notice, Skeleton } from "@/components/ui/States";
import { formatXlm, shortKey } from "@/lib/format";
import { STRAY_REASON, strayKey } from "@/lib/invoices";
import { useSession } from "@/lib/session";

/** Unmatched deposits: money the contract holds that no invoice owns, and how to send it back. */
export default function Deposits() {
  const { merchant, keeper, load, run, rescanKeeper, returned, markReturned } = useSession();
  if (!merchant) {
    return <Notice title="No merchant yet">Start Judge Mode or connect Freighter on the Invoices page.</Notice>;
  }
  const unaccounted = load.status === "ready" ? load.unaccounted : null;
  const canRescan = keeper.status === "Synced" || keeper.status === "Failed";
  return (
    <>
      <div className={s.head}><div><span className="label">Unmatched deposits</span><h1 style={{ marginTop: 8 }}>Deposits</h1></div>
        <button
          type="button"
          className={buttonClass("line")}
          disabled={!canRescan}
          title={canRescan ? "Scan again from the contract's deploy ledger, as far back as RPC keeps (about 7 days)." : "Wait until the keeper has finished its current scan or booking."}
          onClick={rescanKeeper}
        >
          {keeper.status === "Scanning" ? "Scanning…" : "Rescan history"}
        </button>
      </div>
      <div className={d.mets} style={{ gridTemplateColumns: "1fr 2fr" }}>
        <div className={`${d.met} ${d.metInk}`}>
          <div className={d.metTop}><span className="label">Unallocated in the contract</span></div>
          <div className={d.metVal}>{unaccounted === null ? <Skeleton w={140} h={34} style={{ opacity: 0.2 }} /> : <>{formatXlm(unaccounted)} <small>XLM</small></>}</div>
          <p className={d.metNote}>Balance minus everything held for invoices. Only this can be returned.</p>
        </div>
        <div className={`${d.met} ${d.card}`}>
          <div className={d.metTop}><span className="label">Why deposits end up here</span></div>
          <p className="muted" style={{ fontSize: 14, marginTop: 12 }}>
            Sent without an invoice number, to an unknown invoice, after the due date, from a second wallet, or into an invoice that was already closed. A payment to an invoice address that was not booked before the invoice expired lands here too. The keeper (your open dashboard, which watches for deposits to W addresses) finds them by reading the last ~7 days of the chain.
          </p>
        </div>
      </div>
      <UnbookedBar />
      <section className={`${d.card} ${d.list}`} aria-label="Unmatched deposits">
        <div className={d.table}>
          {keeper.status === "Scanning" && keeper.strays.length === 0 ? (
            <div style={{ padding: 16, display: "grid", gap: 10 }}><Skeleton h={18} /><Skeleton h={18} w="80%" /></div>
          ) : keeper.strays.length === 0 ? (
            <p className={d.empty}>No unmatched deposits in the last ~7 days.</p>
          ) : (
            keeper.strays.map((st) => {
              const key = `return:${strayKey(st)}`;
              const returnHash = returned[strayKey(st)];
              const capped = unaccounted !== null && st.event.amount > unaccounted;
              return (
                <div key={key} className={d.tr} style={{ gridTemplateColumns: "minmax(0,1.4fr) 120px minmax(0,1fr) auto" }}>
                  <span>
                    <b style={{ display: "block" }}>{STRAY_REASON[st.reason] ?? st.reason}</b>
                    <span className="label">{st.event.toMuxedId === null ? "no invoice number" : `invoice ${st.event.toMuxedId}`} · from {shortKey(st.event.from)}</span>
                  </span>
                  <span className="mono">{formatXlm(st.event.amount)} XLM</span>
                  <Hash hash={st.event.txHash} />
                  {returnHash ? (
                    <span style={{ display: "grid", gap: 6, justifyItems: "start" }}>
                      <b style={{ color: "var(--teal)" }}>Returned to sender</b>
                      <Hash hash={returnHash} />
                    </span>
                  ) : (
                  <span style={{ display: "grid", gap: 6, justifyItems: "start" }}>
                    <button
                      type="button"
                      className={buttonClass("ink", "small")}
                      disabled={capped}
                      aria-describedby={capped ? `${key}:why` : undefined}
                      onClick={async () => {
                        const hash = await run(key, (c, signer) => c.returnStray(signer, TESTNET.token, st.event.amount, st.event.from));
                        if (hash) markReturned(strayKey(st), hash);
                      }}
                    >
                      Return to sender
                    </button>
                    {capped ? (
                      <span id={`${key}:why`} className="faint" style={{ fontSize: 12.5, maxWidth: 220 }}>
                        This amount is no longer unallocated in the contract, so there is nothing left to return.
                      </span>
                    ) : null}
                  </span>
                  )}
                </div>
              );
            })
          )}
        </div>
        <div style={{ padding: "12px 8px 4px" }}>
          <ActionResult only={keeper.strays.map((st) => `return:${strayKey(st)}`)} />
        </div>
      </section>
    </>
  );
}
