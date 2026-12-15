import type { Metrics as M } from "@/lib/invoices";
import { formatXlm } from "@/lib/format";
import { RollingNumber } from "../ui/RollingNumber";
import { Skeleton } from "../ui/States";
import d from "./dash.module.css";

export function Metrics({ m }: { m: M | null }) {
  if (!m) {
    return (
      <div className={d.mets} aria-busy="true">
        {[0, 1, 2].map((i) => (
          <div key={i} className={`${d.met} ${i === 0 ? d.metInk : d.card}`}>
            <Skeleton w={110} h={12} style={i === 0 ? { opacity: 0.2 } : undefined} />
            <Skeleton w="70%" h={34} style={{ marginTop: "auto", opacity: i === 0 ? 0.2 : 1 }} />
          </div>
        ))}
      </div>
    );
  }
  const decisions = m.surplus + m.heldInClosed + m.unmatched;
  return (
    <div className={d.mets}>
      <div className={`${d.met} ${d.metInk} ${d.lift}`}>
        <div className={d.metTop}><span className="label">Reconciled</span><span className="label">{m.reconciledInvoices} invoices</span></div>
        <div className={d.metVal}><RollingNumber value={formatXlm(m.reconciled)} /> <small>XLM</small></div>
        <p className={d.metNote}>Recorded payments, from bookings</p>
      </div>
      <div className={`${d.met} ${d.card} ${d.lift}`}>
        <div className={d.metTop}><span className="label">Outstanding</span><span className="label">{m.outstandingInvoices} invoices</span></div>
        <div className={d.metVal}><RollingNumber value={formatXlm(m.outstanding)} /> <small>XLM</small></div>
        <p className={d.metNote}>Open or short-paid</p>
      </div>
      <div className={`${d.met} ${d.card} ${d.lift}`}>
        <div className={d.metTop}><span className="label">Needs a decision</span></div>
        <div className={d.metVal}><RollingNumber value={String(decisions)} /></div>
        <div className={d.tags}>
          <span>{m.surplus} surplus</span>
          <span>{m.heldInClosed} held in closed</span>
          <span>{m.unmatched} unmatched</span>
        </div>
      </div>
    </div>
  );
}
