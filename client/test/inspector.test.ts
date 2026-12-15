import { describe, expect, it } from "vitest";
import type { Booking } from "../src/contract.ts";
import { horizonAmount } from "../src/horizon.ts";
import { compareBooking, type ChainSide } from "../src/inspector.ts";

const booking: Booking = {
  source: "Book",
  amount: 30_000_000n,
  from: "GDJC",
  paidAt: 100n,
  ledger: 6259158,
  txHash: "8240",
  eventIndex: 0,
};
const chain: ChainSide = { source: "rpc", txHash: "8240", ledger: 6259158, from: "GDJC", amount: 30_000_000n, invoiceId: 1n };

describe("Payment Proof Inspector", () => {
  it("matches when every row equals the chain", () => {
    const r = compareBooking(1n, booking, chain);
    expect(r.verdict).toBe("Matches the chain");
    expect(r.rows.map((x) => x.match)).toEqual([true, true, true, true, true]);
  });

  it.each([
    ["Transaction", { txHash: "ffff" }],
    ["Ledger", { ledger: 1 }],
    ["From", { from: "GOTHER" }],
    ["Amount", { amount: 1n }],
    ["Invoice", { invoiceId: 2n }],
    ["Invoice", { invoiceId: null }],
  ] as const)("does not match when %s differs", (label, change) => {
    const r = compareBooking(1n, booking, { ...chain, ...change });
    expect(r.verdict).toBe("Does not match");
    expect(r.rows.find((x) => !x.match)?.label).toBe(label);
  });

  it("never gives a verdict without chain data", () => {
    expect(compareBooking(1n, booking, null)).toEqual({ rows: [], verdict: "Cannot check right now" });
  });

  it("reads Horizon amounts exactly", () => {
    expect(horizonAmount("3.0000000")).toBe(30_000_000n);
    expect(horizonAmount("0.0000001")).toBe(1n);
    expect(horizonAmount("12.5")).toBe(125_000_000n);
  });
});
