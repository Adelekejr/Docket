"use client";

import { HISTORY_GAP } from "@docket/client/keeper/runner";
import { formatXlm } from "@/lib/format";
import { useSession } from "@/lib/session";
import { buttonClass } from "../ui/button";
import d from "./dash.module.css";

/** Payments seen on-chain but not booked yet, and the one-click batch booking. Also keeper failures and skipped history. */
export function UnbookedBar() {
  const { keeper } = useSession();
  return (
    <>
      {keeper.gap ? (
        <div className={`${d.unb} ${d.unbWarn}`} role="status">
          <span><b>Older payments could not be scanned.</b><br /><span className="muted" style={{ fontSize: 13.5 }}>{HISTORY_GAP}</span></span>
        </div>
      ) : null}
      <BookingBar />
    </>
  );
}

function BookingBar() {
  const { keeper, merchant, bookNow, retryKeeper } = useSession();
  if (keeper.status === "Failed") {
    return (
      <div className={`${d.unb} ${d.unbBad}`} role="alert">
        <span><b>The keeper stopped.</b><br /><span className="muted" style={{ fontSize: 13.5 }}>{keeper.error}</span></span>
        <button type="button" className={buttonClass("ink")} onClick={retryKeeper}>Try again</button>
      </div>
    );
  }
  const n = keeper.pending.length;
  if (n === 0) return null;
  const total = keeper.pending.reduce((sum, e) => sum + e.amount, 0n);
  const booking = keeper.status === "Booking";
  return (
    <div className={d.unb} role="status">
      <span>
        <b>{n} {n === 1 ? "payment" : "payments"} received on-chain (unbooked) · {formatXlm(total)} XLM</b>
        <br />
        <span className="muted" style={{ fontSize: 13.5 }}>
          {keeper.error ?? (merchant?.kind === "judge" ? "Judge Mode books them automatically." : "Sent to invoice addresses. One signature books them all.")}
        </span>
      </span>
      {merchant && merchant.kind !== "judge" ? (
        <button type="button" className={buttonClass("ink")} onClick={bookNow} disabled={booking}>
          {booking ? (merchant.kind === "freighter" ? "Check Freighter…" : "Signing…") : `Book ${n} ${n === 1 ? "payment" : "payments"}`}
        </button>
      ) : null}
    </div>
  );
}
