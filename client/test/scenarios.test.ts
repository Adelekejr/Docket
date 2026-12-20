import { describe, expect, it, vi } from "vitest";
import type { DocketContract, Invoice } from "../src/contract.ts";
import { SCENARIOS, stateLabel, type ScenarioContext } from "../src/scenarios.ts";
import type { Signer } from "../src/tx.ts";

const XLM = 10_000_000n;
const invoice = (over: Partial<Invoice>): Invoice => ({
  id: 7n,
  client: "Mira Kovač",
  note: "Walkthrough: accidental short payment",
  due: 10n * XLM,
  dueDate: 1_900_000_000n,
  createdAt: 1_800_000_000n,
  state: "PartiallyPaid",
  payer: "GPAYER",
  paid: 4n * XLM,
  held: 4n * XLM,
  ...over,
});

function context(states: Invoice[]) {
  const reads = [...states];
  const pay = vi.fn(async () => ({ hash: "f".repeat(64), ledger: 1, result: undefined }));
  const contract = { invoice: vi.fn(async () => reads.shift() ?? states.at(-1)!), pay } as unknown as DocketContract;
  const payer: Signer = { publicKey: "GPAYER", signTransaction: async (x) => x };
  const ctx: ScenarioContext = { contract, merchant: payer, payer: async () => payer, invoiceId: 7n };
  return { ctx, pay };
}

const restStep = () => SCENARIOS.find((s) => s.id === "short")!.steps[2]!;

describe("accidental short payment, paying the rest", () => {
  it("pays the remaining 6 XLM while the invoice is PartiallyPaid", async () => {
    const { ctx, pay } = context([invoice({}), invoice({ state: "Paid", paid: 10n * XLM, held: 10n * XLM })]);
    const result = await restStep().run(ctx);
    expect(pay).toHaveBeenCalledOnce();
    expect(pay.mock.calls[0]!.slice(1)).toEqual([7n, 6n * XLM]);
    expect(result.txs).toHaveLength(1);
  });

  it("on a retry after the 6 XLM was already recorded, sends nothing and marks the step done", async () => {
    const { ctx, pay } = context([invoice({ state: "Paid", paid: 10n * XLM, held: 10n * XLM })]);
    const result = await restStep().run(ctx);
    expect(pay).not.toHaveBeenCalled();
    expect(result.txs).toEqual([]);
    expect(result.note).toMatch(/^The remaining payment is already recorded\. INV-0007 is Paid: 10\.00 of 10\.00 XLM recorded\.$/);
  });

  it("only skips on Paid with the full amount recorded; otherwise the contract decides", async () => {
    const { ctx, pay } = context([invoice({ state: "Overpaid", paid: 12n * XLM, held: 12n * XLM })]);
    await restStep().run(ctx).catch(() => undefined);
    expect(pay).toHaveBeenCalledOnce();
  });
});

describe("walkthrough wording and the keeper step", () => {
  it("names states as people read them and titles pay steps without 'with pay'", () => {
    expect(stateLabel("PartiallyPaid")).toBe("Partially paid");
    expect(stateLabel("Paid")).toBe("Paid");
    const titles = SCENARIOS.flatMap((s) => s.steps.map((st) => st.title));
    expect(titles).toContain("Pay 10.00 XLM");
    expect(titles.some((t) => t.includes("with pay"))).toBe(false);
  });

  it("says 'Partially paid' in the short payment's note", async () => {
    const { ctx } = context([invoice({})]);
    const step = SCENARIOS.find((s) => s.id === "short")!.steps[1]!;
    const result = await step.run(ctx);
    expect(result.note).toContain("INV-0007 is Partially paid: 4.00 of 10.00 XLM recorded");
    expect(result.note).not.toContain("PartiallyPaid");
  });

  it("shows the booked transfer's hash on 'Keeper books it'", async () => {
    const transferHash = "e".repeat(64);
    const contract = {
      bookings: vi.fn(async () => [{ source: "Book", amount: 5n * XLM, from: "GPAYER", paidAt: 1n, ledger: 1, txHash: transferHash, eventIndex: 0 }]),
      invoice: vi.fn(async () => invoice({ state: "Paid", due: 5n * XLM, paid: 5n * XLM, held: 5n * XLM })),
    } as unknown as DocketContract;
    const payer: Signer = { publicKey: "GPAYER", signTransaction: async (x) => x };
    const step = SCENARIOS.find((s) => s.id === "waddress")!.steps[2]!;
    expect(step.title).toBe("Keeper books it");
    const result = await step.run({ contract, merchant: payer, payer: async () => payer, invoiceId: 7n });
    expect(result.txs).toEqual([{ label: "booked transfer", hash: transferHash }]);
  });
});
