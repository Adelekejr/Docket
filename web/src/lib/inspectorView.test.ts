import { describe, expect, it } from "vitest";
import type { Booking } from "@docket/client/contract";
import { bookingKey, inspectorView, type InspectorView } from "./inspectorView";

const booking = (over: Partial<Booking> = {}): Booking => ({
  source: "Book",
  amount: 20_000_000n,
  from: "GBPAYER",
  paidAt: 1_800_000_000n,
  ledger: 6_300_000,
  txHash: "ab".repeat(32),
  eventIndex: 0,
  ...over,
});

type R = { verdict: string };
const start: InspectorView<R> = { key: "", status: "loading" };

describe("Payment Proof Inspector view", () => {
  it("gives a fresh copy of the same booking the same key", () => {
    expect(bookingKey(booking())).toBe(bookingKey({ ...booking() }));
    expect(bookingKey(booking())).not.toBe(bookingKey(booking({ eventIndex: 1 })));
    expect(bookingKey(booking())).not.toBe(bookingKey(booking({ amount: 1n })));
  });

  it("does not return to loading when the dashboard refresh passes the same booking again", () => {
    const key = bookingKey(booking());
    let view = inspectorView(start, { type: "CHECK", key });
    expect(view.status).toBe("loading");
    view = inspectorView(view, { type: "RESULT", key, result: { verdict: "Matches the chain" } });
    view = inspectorView(view, { type: "CHECK", key: bookingKey({ ...booking() }) });
    expect(view).toEqual({ key, status: "shown", result: { verdict: "Matches the chain" }, rechecking: true });
  });

  it("replaces an old tick with the recheck's result, including Cannot check right now", () => {
    const key = bookingKey(booking());
    let view = inspectorView(start, { type: "CHECK", key });
    view = inspectorView(view, { type: "RESULT", key, result: { verdict: "Matches the chain" } });
    view = inspectorView(view, { type: "CHECK", key });
    view = inspectorView(view, { type: "RESULT", key, result: { verdict: "Cannot check right now" } });
    expect(view).toEqual({ key, status: "shown", result: { verdict: "Cannot check right now" }, rechecking: false });
  });

  it("shows loading for a different booking and never its predecessor's result", () => {
    const first = bookingKey(booking());
    const second = bookingKey(booking({ txHash: "cd".repeat(32) }));
    let view = inspectorView(start, { type: "CHECK", key: first });
    view = inspectorView(view, { type: "RESULT", key: first, result: { verdict: "Matches the chain" } });
    view = inspectorView(view, { type: "CHECK", key: second });
    expect(view).toEqual({ key: second, status: "loading" });
    view = inspectorView(view, { type: "RESULT", key: first, result: { verdict: "Matches the chain" } });
    expect(view).toEqual({ key: second, status: "loading" });
  });
});
