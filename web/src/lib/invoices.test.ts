import { describe, expect, it } from "vitest";
import type { Booking, Invoice, State } from "@docket/client/contract";
import type { Stray } from "@docket/client/keeper/reducer";
import { actions, GRACE_PERIOD_SECS, inTab, metrics, openStrays, strayKey, trail } from "./invoices";

const inv = (state: State, over: Partial<Invoice> = {}): Invoice => ({
  id: 1n, client: "Lumen Bakery Co.", note: "", due: 100n, dueDate: 1_000n, createdAt: 10n, state, payer: null, paid: 0n, held: 0n, ...over,
});
const XLM = 10_000_000n;
const stray = (amount: bigint, txHash: string, eventIndex = 0): Stray => ({
  reason: "NoInvoiceId",
  event: { txHash, eventIndex, amount, from: "GPAYER", toMuxedId: null, ledger: 1 } as unknown as Stray["event"],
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

  it("Reconciled agrees with the rows after an overpay is refunded (13 paid, 3 sent back)", () => {
    const due = 10n * XLM;
    // Before the refund: Overpaid, 13 recorded.
    const before = metrics([{ invoice: inv("Overpaid", { due, paid: 13n * XLM, held: 13n * XLM }), bookings: [book(13n * XLM)] }], []);
    expect(before.reconciled).toBe(13n * XLM);
    // refund_surplus sets paid = held = due; the booking of 13 stays on record.
    const rows = [
      { invoice: inv("Paid", { due, paid: due, held: due }), bookings: [book(13n * XLM)] },
      { invoice: inv("Settled", { due: 25n * XLM, paid: 25n * XLM, held: 0n }), bookings: [book(25n * XLM)] },
    ];
    const after = metrics(rows, []);
    const received = rows.reduce((sum, r) => sum + r.invoice.paid, 0n);
    expect(after.reconciled).toBe(35n * XLM);
    expect(after.reconciled).toBe(received);
    expect(after.surplus).toBe(0);
  });

  it("counts a refunded or voided invoice's bookings as before when nothing was refunded as surplus", () => {
    const m = metrics([{ invoice: inv("Voided", { paid: 40n, held: 0n }), bookings: [book(40n)] }], []);
    expect(m.reconciled).toBe(40n);
  });
});

describe("unmatched deposits that need a decision", () => {
  const a = stray(2n * XLM, "a".repeat(64));
  const b = stray(3n * XLM, "b".repeat(64));

  it("counts only strays that are still returnable", () => {
    expect(openStrays([a, b], {}, 5n * XLM)).toEqual([a, b]);
    // Only 2 XLM is unallocated now: the 3 XLM stray cannot be returned any more.
    expect(openStrays([a, b], {}, 2n * XLM)).toEqual([a]);
    expect(openStrays([a, b], {}, 0n)).toEqual([]);
    // Not read yet: nothing is dropped on a guess.
    expect(openStrays([a, b], {}, null)).toEqual([a, b]);
  });

  it("stops counting a stray after a successful return, even while other money is unallocated", () => {
    const returned = { [strayKey(a)]: "c".repeat(64) };
    expect(openStrays([a, b], returned, 3n * XLM)).toEqual([b]);
    const m = metrics([], openStrays([a, b], returned, 3n * XLM));
    expect(m.unmatched).toBe(1);
  });

  it("the stray from the walkthrough no longer counts once it was returned (unallocated falls to 0)", () => {
    expect(metrics([], openStrays([a], {}, 0n)).unmatched).toBe(0);
  });
});
