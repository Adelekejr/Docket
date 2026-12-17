"use client";

import { useMemo, useState } from "react";
import { invoiceLabel } from "@docket/client/address";
import { formatXlm } from "@/lib/format";
import { inTab, TABS, type Tab } from "@/lib/invoices";
import type { Row } from "@/lib/session";
import { formatDay } from "@/lib/time";
import { StatusPill } from "../ui/Pill";
import { Skeleton } from "../ui/States";
import d from "./dash.module.css";

const ratio = (paid: bigint, due: bigint) => (due === 0n ? 0 : Math.min(1, Number((paid * 1000n) / due) / 1000));

export function InvoiceTable({ rows, selected, onSelect }: { rows: Row[] | null; selected: bigint | null; onSelect(id: bigint): void }) {
  const [tab, setTab] = useState<Tab>("All");
  const [query, setQuery] = useState("");
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (rows ?? []).filter((r) => {
      if (!r.ok) return tab === "All";
      const matches = !q || r.invoice.client.toLowerCase().includes(q) || invoiceLabel(r.id).toLowerCase().includes(q);
      return matches && inTab(tab, r.invoice.state);
    });
  }, [rows, tab, query]);
  const count = (t: Tab) => (rows ?? []).filter((r) => r.ok && inTab(t, r.invoice.state)).length;
  return (
    <section className={`${d.card} ${d.list}`} aria-label="Invoices">
      <div className={d.tools}>
        <div className={d.tabs} role="tablist" aria-label="Filter invoices">
          {TABS.map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>
              {t} <b>{rows ? count(t) : "–"}</b>
            </button>
          ))}
        </div>
        <label className="sr-only" htmlFor="invoice-search">Search client or invoice number</label>
        <input id="invoice-search" className={d.search} type="search" placeholder="Search client or INV" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div className={d.table} role="table" aria-label="Invoice list">
        <div className={`${d.tr} ${d.th}`} role="row">
          {["Invoice", "Client", "Amount", "Received", "Status", "Due"].map((h, i) => (
            <span key={h} role="columnheader" className={`label ${i === 2 || i === 5 ? d.r : ""} ${i === 3 ? d.recCol : ""}`}>{h}</span>
          ))}
        </div>
        {rows === null
          ? [0, 1, 2, 3].map((i) => (
              <div key={i} className={d.tr} aria-hidden="true">
                <Skeleton w={64} /><Skeleton w="70%" /><Skeleton w={60} style={{ justifySelf: "end" }} /><Skeleton w={100} /><Skeleton w={90} h={24} /><Skeleton w={40} />
              </div>
            ))
          : shown.map((r) =>
              r.ok ? (
                <button key={String(r.id)} type="button" role="row" className={`${d.tr} ${selected === r.id ? d.trOn : ""}`} onClick={() => onSelect(r.id)} aria-pressed={selected === r.id}>
                  <span className="mono" role="cell">{invoiceLabel(r.id)}</span>
                  <span className={d.client} role="cell" title={r.invoice.client}>{r.invoice.client}</span>
                  <span className={`mono ${d.r}`} role="cell">{formatXlm(r.invoice.due)}</span>
                  <span className={`${d.rec} ${d.recCol}`} role="cell">
                    <span className="mono">{formatXlm(r.invoice.paid)} XLM</span>
                    <span className={d.mini} aria-hidden="true">
                      <i
                        style={{
                          transform: `scaleX(${ratio(r.invoice.paid, r.invoice.due)})`,
                          background: r.invoice.state === "Expired" ? "var(--danger)" : r.invoice.state === "Settled" ? "#a1a1aa" : undefined,
                        }}
                      />
                    </span>
                  </span>
                  <span role="cell">
                    <StatusPill state={r.invoice.state} extra={r.invoice.state === "Overpaid" ? `+${formatXlm(r.invoice.paid - r.invoice.due)}` : undefined} />
                  </span>
                  <span className={`faint ${d.r}`} role="cell">{formatDay(r.invoice.dueDate)}</span>
                </button>
              ) : (
                <div key={String(r.id)} role="row" className={d.tr}>
                  <span className="mono" role="cell">{invoiceLabel(r.id)}</span>
                  <span className="muted" role="cell">Could not read this invoice</span>
                  <span role="cell" />
                  <span role="cell" />
                  <span role="cell"><StatusPill state="Unavailable" /></span>
                  <span role="cell" />
                </div>
              ),
            )}
        {rows !== null && shown.length === 0 ? (
          <p className={d.empty}>{rows.length === 0 ? "No invoices yet. Create the first one." : "Nothing matches this filter."}</p>
        ) : null}
      </div>
    </section>
  );
}
