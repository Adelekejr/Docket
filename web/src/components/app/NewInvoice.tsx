"use client";

import Link from "next/link";
import { useState } from "react";
import { invoiceAddress, invoiceLabel } from "@docket/client/address";
import { formatXlm, parseXlm } from "@/lib/format";
import { useMounted } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { endOfLocalDay, formatDateTime, localDateInput, zoneName } from "@/lib/time";
import { AddressBox, CopyButton } from "../ui/Copy";
import { Wordmark } from "../ui/Logo";
import { StatusPill } from "../ui/Pill";
import { Qr } from "../ui/Qr";
import { buttonClass } from "../ui/button";
import { ActionResult } from "./ActionResult";
import f from "./form.module.css";
import d from "./dash.module.css";

const CLIENT_MAX = 48;
const NOTE_MAX = 96;
const bytes = (s: string) => new TextEncoder().encode(s).length;

/** Create-invoice form: a side panel next to a live preview on desktop, a full page on a phone. */
export function NewInvoice() {
  const { merchant, run, action } = useSession();
  const mounted = useMounted();
  const [client, setClient] = useState("");
  const [note, setNote] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => localDateInput(7));
  const [touched, setTouched] = useState(false);
  const [created, setCreated] = useState<bigint | null>(null);

  const due = parseXlm(amount);
  const dueDate = endOfLocalDay(date);
  const now = BigInt(Math.floor(Date.now() / 1000));
  const errors = {
    client: !client.trim() ? "Add the client's name." : bytes(client) > CLIENT_MAX ? `At most ${CLIENT_MAX} bytes.` : null,
    note: bytes(note) > NOTE_MAX ? `At most ${NOTE_MAX} bytes.` : null,
    amount: due === null ? "Enter an amount above 0, up to 7 decimals." : null,
    date: dueDate === null || dueDate <= now ? "Pick a date that has not passed." : null,
  };
  const valid = !Object.values(errors).some(Boolean);
  const creating = action?.key === "create" && action.status === "pending";

  if (!merchant) {
    return (
      <div className={`${d.card} ${f.form}`}>
        <h2 style={{ fontSize: 26 }}>Start first</h2>
        <p className="muted">Start Judge Mode or connect Freighter on the Invoices page, then create invoices here.</p>
        <Link href="/app" className={buttonClass("ink")}>Go to Invoices</Link>
      </div>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (creating || !valid || due === null || dueDate === null) return;
    let id: bigint | null = null;
    await run("create", async (c, signer) => {
      const sent = await c.createInvoice(signer, { client: client.trim(), note: note.trim(), due, dueDate });
      id = sent.result;
      return sent;
    });
    if (id !== null) setCreated(id);
  };

  const show = (k: keyof typeof errors) => (touched && errors[k] ? <span className={f.err} role="alert">{errors[k]}</span> : null);
  const address = created !== null ? invoiceAddress(merchant.contractId, created) : null;
  const link = created !== null && mounted ? `${window.location.origin}/pay/${merchant.contractId}/${created}` : "";

  return (
    <div className={f.wrap}>
      <div className={f.preview} aria-hidden="true">
        <div className={f.pcard}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <Wordmark id="preview-mark" size={15} />
            <StatusPill state="Open" />
          </div>
          <div className={f.amt}>{due ? formatXlm(due) : "0.00"} <small>XLM</small></div>
          <p style={{ fontWeight: 600 }}>{client.trim() || "Client name"}</p>
          <p className="muted" style={{ fontSize: 14, minHeight: 21 }}>{note.trim()}</p>
          <p className="faint" style={{ fontSize: 13, marginTop: 12 }}>Due {mounted && dueDate ? formatDateTime(dueDate) : "…"}</p>
        </div>
      </div>
      <section className={`${d.card} ${f.form}`} aria-labelledby="new-title">
        {created === null ? (
          <form onSubmit={submit} noValidate style={{ display: "contents" }}>
            <h2 id="new-title" style={{ fontSize: 28 }}>New invoice</h2>
            <div className={f.public}><span aria-hidden="true">●</span><span><b>Client name and note are stored on-chain, so they are public.</b> Don't put anything private in them.</span></div>
            <div className={f.field}>
              <label htmlFor="client">Client <span>{bytes(client)}/{CLIENT_MAX}</span></label>
              <input id="client" value={client} onChange={(e) => setClient(e.target.value)} placeholder="Halden & Oak Studio" aria-invalid={touched && !!errors.client} autoComplete="off" />
              {show("client")}
            </div>
            <div className={f.field}>
              <label htmlFor="note">Note <span>{bytes(note)}/{NOTE_MAX}</span></label>
              <textarea id="note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Brand refresh, round two" aria-invalid={touched && !!errors.note} />
              {show("note")}
            </div>
            <div className={f.field}>
              <label htmlFor="amount">Amount <span>XLM</span></label>
              <input id="amount" className={f.amountInput} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="250.00" aria-invalid={touched && !!errors.amount} autoComplete="off" />
              {show("amount")}
            </div>
            <div className={f.field}>
              <label htmlFor="due">Due date <span>{mounted ? zoneName() : ""}</span></label>
              <input id="due" type="date" value={date} min={localDateInput(0)} onChange={(e) => setDate(e.target.value)} aria-invalid={touched && !!errors.date} />
              {show("date")}
              <span className={f.hint}>Payment closes at the end of that day, your time{mounted && dueDate ? ` (${formatDateTime(dueDate)})` : ""}.</span>
            </div>
            <button type="submit" className={buttonClass("teal", "wide")} disabled={creating} aria-busy={creating}>
              {creating ? "Creating…" : "Create invoice"}
            </button>
            <ActionResult only={["create"]} />
          </form>
        ) : (
          <div className={f.done}>
            <span className="label" style={{ color: "var(--teal)" }}>Created on-chain</span>
            <h2 style={{ fontSize: 28 }}>{invoiceLabel(created)} for {client.trim()}</h2>
            <div className={f.qr}><Qr value={address!} label={`QR code of the invoice address for ${invoiceLabel(created)}`} /></div>
            <span className="label">Invoice address</span>
            <AddressBox value={address!} label="Copy invoice address" />
            <span className="label">Pay link</span>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <Link href={`/pay/${merchant.contractId}/${created}`} className={buttonClass("ink")} style={{ flex: 1 }} target="_blank" rel="noopener">Open pay page</Link>
              <CopyButton text={link} label="Copy pay link" />
            </div>
            <ActionResult only={["create"]} />
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className={buttonClass("soft")} onClick={() => { setCreated(null); setClient(""); setNote(""); setAmount(""); setTouched(false); }}>Create another</button>
              <Link href="/app" className={buttonClass("line")}>Back to invoices</Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
