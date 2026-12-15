import type { Booking } from "./contract.ts";

/** The chain's side of one payment, from RPC (exact event) or Horizon (no event index). */
export interface ChainSide {
  source: "rpc" | "horizon";
  txHash: string;
  ledger: number;
  from: string;
  amount: bigint;
  invoiceId: bigint | null;
}

export interface InspectorRow {
  label: string;
  chain: string;
  booked: string;
  match: boolean;
}

export type Verdict = "Matches the chain" | "Does not match" | "Cannot check right now";

/** Puts a booking next to what the chain says. No chain data means no verdict, never a green tick. */
export function compareBooking(invoiceId: bigint, booking: Booking, chain: ChainSide | null): { rows: InspectorRow[]; verdict: Verdict } {
  if (!chain) return { rows: [], verdict: "Cannot check right now" };
  const rows: InspectorRow[] = [
    { label: "Transaction", chain: chain.txHash, booked: booking.txHash ?? "", match: chain.txHash === booking.txHash },
    { label: "Ledger", chain: String(chain.ledger), booked: String(booking.ledger), match: chain.ledger === booking.ledger },
    { label: "From", chain: chain.from, booked: booking.from, match: chain.from === booking.from },
    { label: "Amount", chain: chain.amount.toString(), booked: booking.amount.toString(), match: chain.amount === booking.amount },
    {
      label: "Invoice",
      chain: chain.invoiceId === null ? "no id" : chain.invoiceId.toString(),
      booked: invoiceId.toString(),
      match: chain.invoiceId === invoiceId,
    },
  ];
  return { rows, verdict: rows.every((r) => r.match) ? "Matches the chain" : "Does not match" };
}
