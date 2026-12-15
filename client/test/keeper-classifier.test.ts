import { describe, expect, it } from "vitest";
import type { BookEntry } from "../src/contract.ts";
import { DocketError } from "../src/errors.ts";
import type { TransferEvent } from "../src/events.ts";
import { MAX_BOOK_BATCH, classify } from "../src/keeper/classifier.ts";

const PAYER = "GDJC2NRJBJJFAFWER4JOC4665S5D3CTXGUNY3NA4NHQZGBKUC6FDPRML";
const CONTRACT = "CAU577DGR6ZQHFZEGKMOQWKDIROWYEU7HAO7MAH5KKONCJSKLTP5SJWF";

let n = 0;
function transfer(toMuxedId: bigint | null, ledger = 100, amount = 10n): TransferEvent {
  n += 1;
  return {
    txHash: n.toString(16).padStart(64, "0"),
    eventIndex: 0,
    ledger,
    ledgerClosedAt: 1_000n,
    token: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
    from: PAYER,
    to: CONTRACT,
    amount,
    toMuxedId,
    asset: "native",
  };
}

/** A fake contract: rejects by invoice id, as the real `book` simulation would. */
function contract(rules: Record<string, number>) {
  const calls: BookEntry[][] = [];
  const simulate = async (entries: BookEntry[]) => {
    calls.push(entries);
    const code = rules[entries[entries.length - 1].id.toString()];
    if (code) throw new DocketError(code, `Error(Contract, #${code})`);
  };
  return { calls, simulate };
}

describe("keeper classifier", () => {
  it("books what the contract accepts and lists the rest as strays with its reason", async () => {
    const events = [transfer(1n), transfer(null), transfer(7n), transfer(2n), transfer(3n)];
    const fake = contract({ "7": 102, "3": 109 });
    const out = await classify({ transfers: events, payTxs: new Set(), latestLedger: 150 }, fake.simulate);
    expect(out.pending.map((e) => e.id)).toEqual([1n, 2n]);
    expect(out.strays.map((s) => s.reason)).toEqual(["NoInvoiceId", "UnknownInvoice", "LatePayment"]);
    expect(out.classifiedTo).toBe(150);
    expect(fake.calls[fake.calls.length - 1].map((e) => e.id)).toEqual([1n, 2n, 3n]);
  });

  it("drops already-booked events silently", async () => {
    const fake = contract({ "4": 110 });
    const out = await classify(
      { transfers: [transfer(4n)], payTxs: new Set(), latestLedger: 100 },
      fake.simulate,
    );
    expect(out).toEqual({ pending: [], strays: [], classifiedTo: 100 });
  });

  it("skips the transfer inside a pay transaction", async () => {
    const paid = transfer(1n);
    const fake = contract({});
    const out = await classify(
      { transfers: [paid], payTxs: new Set([paid.txHash]), latestLedger: 100 },
      fake.simulate,
    );
    expect(out.pending).toEqual([]);
    expect(fake.calls).toEqual([]);
  });

  it("stops at the batch cap and reports how far it classified", async () => {
    const events = Array.from({ length: MAX_BOOK_BATCH + 3 }, (_, i) => transfer(1n, 100 + i));
    const out = await classify({ transfers: events, payTxs: new Set(), latestLedger: 200 }, contract({}).simulate);
    expect(out.pending.length).toBe(MAX_BOOK_BATCH);
    expect(out.classifiedTo).toBe(100 + MAX_BOOK_BATCH - 1);
  });

  it("builds entries from the event: id from to_muxed_id, paid_at from the ledger time", async () => {
    const e = transfer(9n, 321, 55n);
    const out = await classify({ transfers: [e], payTxs: new Set(), latestLedger: 400 }, contract({}).simulate);
    expect(out.pending[0]).toEqual({
      id: 9n,
      amount: 55n,
      from: PAYER,
      paidAt: 1_000n,
      txHash: e.txHash,
      ledger: 321,
      eventIndex: 0,
    });
  });

  it("lets network failures through", async () => {
    const failing = async () => {
      throw new Error("fetch failed");
    };
    await expect(
      classify({ transfers: [transfer(1n)], payTxs: new Set(), latestLedger: 1 }, failing),
    ).rejects.toThrow("fetch failed");
  });
});
