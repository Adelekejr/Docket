"use client";

import { useSession } from "@/lib/session";
import s from "./app.module.css";

const TEXT: Record<string, string> = {
  Idle: "Keeper idle",
  Scanning: "Checking the chain",
  PendingBooking: "Payments to book",
  Booking: "Booking",
  Synced: "Keeper synced",
  Failed: "Keeper stopped",
};

/** The keeper's state in one line: it polls only while this tab is open and visible. */
export function KeeperStatus() {
  const { keeper, merchant } = useSession();
  if (!merchant) return <span className="faint">No merchant connected</span>;
  const dot =
    keeper.status === "Failed" ? s.dotBad : keeper.status === "PendingBooking" ? s.dotWarn : keeper.status === "Scanning" || keeper.status === "Booking" ? s.dotBusy : "";
  return (
    <div>
      <div className={s.live} role="status"><i className={`${s.dot} ${dot}`} aria-hidden="true" />{TEXT[keeper.status]}</div>
      <p className="muted" style={{ marginTop: 4 }}>The keeper is your open dashboard, which watches for deposits to W addresses. Polls every 5 s while this tab is open.</p>
    </div>
  );
}
