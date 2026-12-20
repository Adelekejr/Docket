"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Inspector } from "@/components/app/Inspector";
import { InvoiceTable } from "@/components/app/InvoiceTable";
import { Metrics } from "@/components/app/Metrics";
import { Onboarding } from "@/components/app/Onboarding";
import { UnbookedBar } from "@/components/app/UnbookedBar";
import s from "@/components/app/app.module.css";
import d from "@/components/app/dash.module.css";
import { buttonClass } from "@/components/ui/button";
import { Notice } from "@/components/ui/States";
import { metrics } from "@/lib/invoices";
import { useSession } from "@/lib/session";

export default function Dashboard() {
  const { merchant, load, openStrays, reload, lookup, chooseOtherContract } = useSession();
  const [selected, setSelected] = useState<bigint | null>(null);
  const [open, setOpen] = useState(false);
  const rows = load.status === "ready" ? load.rows : null;
  const readable = rows?.flatMap((r) => (r.ok ? [r] : [])) ?? [];

  useEffect(() => {
    if (selected === null && readable[0] && window.matchMedia("(min-width: 1280px)").matches) setSelected(readable[0].id);
  }, [selected, readable]);

  if (!merchant) {
    return (
      <>
        <div className={s.head}><div><span className="label">Get started</span><h1 style={{ marginTop: 8 }}>Invoices</h1></div></div>
        <Onboarding />
      </>
    );
  }
  const current = readable.find((r) => r.id === selected) ?? null;
  return (
    <>
      <div className={s.head}>
        <div><span className="label">{merchant.kind === "judge" ? "Judge Mode · temporary Testnet wallet" : "Your contract"}</span><h1 style={{ marginTop: 8 }}>Invoices</h1></div>
        <Link href="/app/new" className={buttonClass("teal")}>+ New invoice</Link>
      </div>
      {lookup.status === "Found" && lookup.contractId === merchant.contractId && lookup.address === merchant.publicKey ? (
        <Notice
          title="Reopened your contract from Testnet history"
          action={
            <button type="button" className={buttonClass("line", "small")} onClick={chooseOtherContract}>
              Use a different contract
            </button>
          }
        >
          This browser had no note of it, so Docket found the newest Docket contract your wallet deployed for itself:{" "}
          <span className="mono" style={{ wordBreak: "break-all", color: "var(--ink)" }}>{merchant.contractId}</span>
        </Notice>
      ) : null}
      <div className={d.grid}>
        <div className={d.col}>
          <Metrics m={rows ? metrics(readable, openStrays) : null} />
          <UnbookedBar />
          {load.status === "error" ? (
            <Notice title="Could not read your invoices" tone="error" action={<button type="button" className={buttonClass("ink", "small")} onClick={reload}>Try again</button>}>
              {load.error}
            </Notice>
          ) : (
            <InvoiceTable rows={rows} selected={selected} onSelect={(id) => { setSelected(id); setOpen(true); }} />
          )}
        </div>
        {current ? (
          <Inspector key={String(current.id)} invoice={current.invoice} bookings={current.bookings} open={open} onClose={() => setOpen(false)} />
        ) : null}
      </div>
    </>
  );
}
