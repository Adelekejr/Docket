import { describe, expect, it } from "vitest";
import type { Booking, Invoice, State } from "@docket/client/contract";
import { actions, GRACE_PERIOD_SECS, inTab, metrics, trail } from "./invoices";

const inv = (state: State, over: Partial<Invoice> = {}): Invoice => ({
  id: 1n, client: "Lumen Bakery Co.", note: "", due: 100n, dueDate: 1_000n, createdAt: 10n, state, payer: null, paid: 0n, held: 0n, ...over,
});
const book = (amount: bigint, source: Booking["source"] = "Pay"): Booking => ({ source, amount, from: "G", paidAt: 20n, ledger: 1, txHash: null, eventIndex: null });

describe("dashboard logic", () => {
  it("allows each action exactly where the state machine does", () => {
    const allowed = (st: State, over: Partial<Invoice> = {}, now = 0n) =>
      actions(inv(st, over), now).filter((a) => a.allowed).map((a) => a.kind);
    expect(allowed("Paid")).toEqual(["withdraw"]);
    expect(allowed("Overpaid")).toEqual(["refundSurplus"]);
    expect(allowed("Open")).toEqual(["void"]);
    expect(allowed("PartiallyPaid", {}, 1_000n + GRACE_PERIOD_SECS)).toEqual(["void"]);
    expect(allowed("PartiallyPaid", {}, 1_001n + GRACE_PERIOD_SECS)).toEqual(["void", "expire"]);
    expect(allowed("Voided", { held: 5n })).toEqual(["refundPaid"]);
    expect(allowed("Expired", { held: 0n })).toEqual([]);
    expect(allowed("Settled")).toEqual([]);
  });

  it("computes the cards from contract data only", () => {
    const m = metrics(
      [
        { invoice: inv("Paid", { paid: 100n, held: 100n }), bookings: [book(100n)] },
        { invoice: inv("PartiallyPaid", { paid: 40n, held: 40n }), bookings: [book(40n, "Book")] },
        { invoice: inv("Open"), bookings: [] },
        { invoice: inv("Overpaid", { paid: 120n, held: 120n }), bookings: [book(120n)] },
        { invoice: inv("Expired", { paid: 10n, held: 10n }), bookings: [book(10n)] },
      ],
      [],
    );
    expect(m).toEqual({ reconciled: 270n, reconciledInvoices: 4, outstanding: 160n, outstandingInvoices: 2, surplus: 1, heldInClosed: 1, unmatched: 0 });
  });

  it("puts states in the right tabs", () => {
    expect(inTab("Open", "PartiallyPaid")).toBe(true);
    expect(inTab("Paid", "Settled")).toBe(true);
    expect(inTab("Exceptions", "Overpaid")).toBe(true);
    expect(inTab("Open", "Paid")).toBe(false);
  });

  it("builds the trail from bookings and the closing state", () => {
    expect(trail(inv("Settled"), [book(100n)]).map((t) => t.label)).toEqual(["Created", "Payment", "Settled"]);
  });
});
