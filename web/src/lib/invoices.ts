import type { Booking, Invoice, State } from "@docket/client/contract";
import type { Stray } from "@docket/client/keeper/reducer";

/** 72 hours after the due date, in seconds (contract GRACE_PERIOD_SECS). */
export const GRACE_PERIOD_SECS = 259_200n;

export type Tab = "All" | "Open" | "Paid" | "Exceptions";
export const TABS: Tab[] = ["All", "Open", "Paid", "Exceptions"];

const TAB_STATES: Record<Exclude<Tab, "All">, State[]> = {
  Open: ["Open", "PartiallyPaid"],
  Paid: ["Paid", "Settled"],
  Exceptions: ["Overpaid", "Voided", "Expired"],
};

export function inTab(tab: Tab, state: State): boolean {
  return tab === "All" || TAB_STATES[tab].includes(state);
}

export interface Metrics {
  reconciled: bigint;
  reconciledInvoices: number;
  outstanding: bigint;
  outstandingInvoices: number;
  surplus: number;
  heldInClosed: number;
  unmatched: number;
}

/** The key a stray deposit is known by: its transfer's transaction hash and event index. */
export const strayKey = (st: Stray) => `${st.event.txHash}:${st.event.eventIndex}`;

/**
 * The strays that still need a decision: not returned from this dashboard, and still returnable
 * (no more than the contract holds unallocated). `unaccounted` null means not read yet.
 */
export function openStrays(strays: Stray[], returned: Record<string, string>, unaccounted: bigint | null): Stray[] {
  return strays.filter((st) => !returned[strayKey(st)] && (unaccounted === null || st.event.amount <= unaccounted));
}

/**
 * The three dashboard cards, computed only from contract data and the open strays (see openStrays).
 * Reconciled counts what each invoice still records, so a refunded overpay surplus is not counted:
 * the recorded bookings minus the surplus sent back, which equals the Received column.
 */
export function metrics(invoices: { invoice: Invoice; bookings: Booking[] }[], strays: Stray[]): Metrics {
  const m: Metrics = { reconciled: 0n, reconciledInvoices: 0, outstanding: 0n, outstandingInvoices: 0, surplus: 0, heldInClosed: 0, unmatched: strays.length };
  for (const { invoice, bookings } of invoices) {
    if (bookings.length > 0) {
      const booked = bookings.reduce((sum, b) => sum + b.amount, 0n);
      // refund_surplus lowers `paid` to `due`; nothing else lowers it.
      m.reconciled += booked < invoice.paid ? booked : invoice.paid;
      m.reconciledInvoices++;
    }
    if (invoice.state === "Open" || invoice.state === "PartiallyPaid") {
      m.outstanding += invoice.due - invoice.paid;
      m.outstandingInvoices++;
    }
    if (invoice.state === "Overpaid") m.surplus++;
    if ((invoice.state === "Expired" || invoice.state === "Voided") && invoice.held > 0n) m.heldInClosed++;
  }
  return m;
}

export type ActionKind = "refundSurplus" | "withdraw" | "void" | "expire" | "refundPaid";

interface ActionRule {
  kind: ActionKind;
  label: string;
  allowed: boolean;
  reason: string;
}

/** Which actions the state machine allows now, each with the reason when it does not. */
export function actions(invoice: Invoice, now: bigint): ActionRule[] {
  const st = invoice.state;
  const open = st === "Open" || st === "PartiallyPaid";
  const expireAt = invoice.dueDate + GRACE_PERIOD_SECS;
  return [
    {
      kind: "withdraw",
      label: "Withdraw",
      allowed: st === "Paid",
      reason: st === "Overpaid" ? "Refund the surplus first; then the invoice is Paid." : "Only a Paid invoice can be withdrawn.",
    },
    { kind: "refundSurplus", label: "Refund surplus", allowed: st === "Overpaid", reason: "Only an Overpaid invoice has a surplus." },
    { kind: "void", label: "Void", allowed: open, reason: "Only an Open or Partially paid invoice can be voided." },
    {
      kind: "expire",
      label: "Expire",
      allowed: open && now > expireAt,
      reason: open ? "Possible 72 hours after the due date." : "Only an unpaid or short-paid invoice can expire.",
    },
    {
      kind: "refundPaid",
      label: "Refund payer",
      allowed: (st === "Voided" || st === "Expired") && invoice.held > 0n,
      reason: st === "Voided" || st === "Expired" ? "Nothing is held for this invoice." : "Only a Voided or Expired invoice is refunded this way.",
    },
  ];
}

interface TrailStep {
  label: string;
  at: bigint | null;
  source?: Booking["source"];
  amount?: bigint;
}

/** Created, then each recorded payment, then the closing state when there is one. */
export function trail(invoice: Invoice, bookings: Booking[]): TrailStep[] {
  const steps: TrailStep[] = [{ label: "Created", at: invoice.createdAt }];
  for (const b of bookings) steps.push({ label: "Payment", at: b.paidAt, source: b.source, amount: b.amount });
  if (invoice.state === "Settled" || invoice.state === "Voided" || invoice.state === "Expired") {
    steps.push({ label: invoice.state, at: null });
  }
  return steps;
}

/** Plain words for why a deposit is unmatched (the contract's rejection, or no invoice number). */
export const STRAY_REASON: Record<string, string> = {
  NoInvoiceId: "Sent to the contract address without an invoice number.",
  UnknownInvoice: "Sent to an invoice number that does not exist.",
  LatePayment: "Arrived after the invoice's due date.",
  WrongState: "The invoice was already closed (Settled, Voided or Expired).",
  WrongPayer: "Sent from a different wallet than the invoice's payer.",
  ExceedsUnaccounted: "More than the contract holds unallocated.",
};
