import { describe, expect, it } from "vitest";
import type { BookEntry } from "../src/contract.ts";
import { DocketError } from "../src/errors.ts";
import type { ContractScan, TransferEvent } from "../src/events.ts";
import type { KeeperStatus } from "../src/keeper/reducer.ts";
import { KeeperRunner, UserDeclined, type KeeperPorts } from "../src/keeper/runner.ts";

function transfer(id: bigint | null, ledger: number, tx: number): TransferEvent {
  return {
    txHash: tx.toString(16).padStart(64, "0"),
    eventIndex: 0,
    ledger,
    ledgerClosedAt: 1n,
    token: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
    from: "GDJC2NRJBJJFAFWER4JOC4665S5D3CTXGUNY3NA4NHQZGBKUC6FDPRML",
    to: "CAU577DGR6ZQHFZEGKMOQWKDIROWYEU7HAO7MAH5KKONCJSKLTP5SJWF",
    amount: 10n,
    toMuxedId: id,
    asset: "native",
  };
}

/** A fake chain: transfers by ledger, a set of booked events, and a script of failures. */
function chain(transfers: TransferEvent[], options: { oldest?: number; bookFails?: unknown; scanFails?: unknown[] } = {}) {
  const booked = new Set<string>();
  const key = (e: { txHash: string; eventIndex: number }) => `${e.txHash}:${e.eventIndex}`;
  const log: string[] = [];
  let bookFails = options.bookFails;
  const scanFails = [...(options.scanFails ?? [])];
  const ports: KeeperPorts = {
    cursorLedger: async () => 10,
    deployLedger: () => 3,
    oldestLedger: async () => options.oldest ?? 1,
    scan: async (from): Promise<ContractScan> => {
      log.push(`scan ${from}`);
      if (scanFails.length) throw scanFails.shift();
      return { transfers: transfers.filter((t) => t.ledger >= from), payTxs: new Set(), latestLedger: 99 };
    },
    simulateBook: async (entries: BookEntry[]) => {
      const last = entries[entries.length - 1];
      if (booked.has(key(last))) throw new DocketError(110, "Error(Contract, #110)");
    },
    book: async (entries) => {
      if (bookFails) {
        const failure = bookFails;
        bookFails = undefined;
        throw failure;
      }
      log.push(`book ${entries.length}`);
      entries.forEach((e) => booked.add(key(e)));
    },
    keepAlive: async () => {
      log.push("keepAlive");
    },
  };
  return { ports, log };
}

function runner(ports: KeeperPorts, autoBook = false) {
  const seen: KeeperStatus[] = [];
  const r = new KeeperRunner(ports, { autoBook, onChange: (s) => seen.push(s.status), retryDelayMs: 0 });
  return { r, seen };
}

describe("keeper runner", () => {
  it("scans from the chain cursor, waits for a click, books, then syncs", async () => {
    const { ports, log } = chain([transfer(1n, 20, 1), transfer(null, 21, 2)]);
    const { r, seen } = runner(ports);
    await r.start();
    expect(r.state.status).toBe("PendingBooking");
    expect(r.state.pending.map((e) => e.id)).toEqual([1n]);
    expect(r.state.strays.map((s) => s.reason)).toEqual(["NoInvoiceId"]);
    await r.bookPending();
    expect(r.state.status).toBe("Synced");
    expect(seen).toEqual(["Scanning", "PendingBooking", "Booking", "Scanning", "Synced"]);
    expect(log[0]).toBe("scan 10");
    expect(log).toContain("book 1");
    expect(r.state.strays.length).toBe(1);
  });

  it("books automatically in Judge Mode", async () => {
    const { ports, log } = chain([transfer(1n, 20, 1)]);
    const { r } = runner(ports, true);
    await r.start();
    expect(r.state.status).toBe("Synced");
    expect(log.filter((l) => l.startsWith("book"))).toEqual(["book 1"]);
  });

  it("goes back to PendingBooking when the person declines, keeping the entries", async () => {
    const { ports } = chain([transfer(1n, 20, 1)], { bookFails: new UserDeclined() });
    const { r } = runner(ports);
    await r.start();
    await r.bookPending();
    expect(r.state.status).toBe("PendingBooking");
    expect(r.state.pending.length).toBe(1);
    await r.bookPending();
    expect(r.state.status).toBe("Synced");
  });

  it("goes back to PendingBooking with the contract's reason when the booking is rejected", async () => {
    const { ports } = chain([transfer(1n, 20, 1)], { bookFails: new DocketError(109, "Error(Contract, #109)") });
    const { r } = runner(ports);
    await r.start();
    await r.bookPending();
    expect(r.state).toMatchObject({ status: "PendingBooking", error: "The payment arrived after the due date." });
  });

  it("fails on a network error and recovers with RETRY", async () => {
    const { ports } = chain([transfer(1n, 20, 1)], { bookFails: new Error("fetch failed") });
    const { r } = runner(ports);
    await r.start();
    await r.bookPending();
    expect(r.state).toMatchObject({ status: "Failed", error: "fetch failed" });
    await r.retry();
    expect(r.state.status).toBe("PendingBooking");
  });

  it("retries a failed scan once on its own and stays Scanning until it works", async () => {
    const { ports, log } = chain([], { scanFails: [{ code: 429, message: "rate limited" }] });
    const { r, seen } = runner(ports);
    await r.start();
    expect(seen).toEqual(["Scanning", "Synced"]);
    expect(log.filter((l) => l.startsWith("scan"))).toHaveLength(2);
  });

  it("stops after the one retry also fails, with a readable reason", async () => {
    const { ports, log } = chain([], { scanFails: [new Error("fetch failed"), { code: 429, message: "rate limited" }] });
    const { r, seen } = runner(ports);
    await r.start();
    expect(seen).toEqual(["Scanning", "Failed"]);
    expect(r.state.error).toBe("rate limited");
    expect(log.filter((l) => l.startsWith("scan"))).toHaveLength(2);
    await r.retry();
    expect(r.state.status).toBe("Synced");
  });

  it("clamps a cursor older than the RPC window to the oldest ledger and records the gap", async () => {
    const { ports, log } = chain([transfer(1n, 60, 1)], { oldest: 50 });
    const { r, seen } = runner(ports);
    await r.start();
    expect(seen).toEqual(["Scanning", "PendingBooking"]);
    expect(log[0]).toBe("scan 50");
    expect(r.state.gap).toEqual({ from: 10, to: 49 });
    expect(r.state.pending).toHaveLength(1);
  });

  it("rescans from the deploy ledger, clamped to the window, with fresh strays", async () => {
    const { ports, log } = chain([transfer(null, 60, 1)], { oldest: 1 });
    const { r } = runner(ports);
    await r.start();
    expect(r.state.strays).toHaveLength(1);
    await r.rescan();
    expect(log.filter((l) => l.startsWith("scan"))).toEqual(["scan 10", "scan 3"]);
    expect(r.state.status).toBe("Synced");
    expect(r.state.strays).toHaveLength(1);
    expect(r.state.gap).toBeNull();
  });

  it("ignores a rescan while a booking is pending", async () => {
    const { ports, log } = chain([transfer(1n, 60, 1)]);
    const { r } = runner(ports);
    await r.start();
    await r.rescan();
    expect(r.state.status).toBe("PendingBooking");
    expect(log.filter((l) => l.startsWith("scan"))).toHaveLength(1);
  });

  it("only scans again on TICK from Synced, from the ledger after the last scan", async () => {
    const { ports, log } = chain([]);
    const { r } = runner(ports);
    await r.start();
    await r.tick();
    expect(log.filter((l) => l.startsWith("scan"))).toEqual(["scan 10", "scan 100"]);
    r.stop();
    expect(r.state.status).toBe("Idle");
    await r.tick();
    expect(log.filter((l) => l.startsWith("scan")).length).toBe(2);
  });

  it("polls only while visible", async () => {
    const { ports, log } = chain([]);
    const { r } = runner(ports);
    await r.start();
    let visible = false;
    const stop = r.startPolling(5, () => visible);
    await new Promise((done) => setTimeout(done, 30));
    expect(log.filter((l) => l.startsWith("scan")).length).toBe(1);
    visible = true;
    await new Promise((done) => setTimeout(done, 30));
    stop();
    expect(log.filter((l) => l.startsWith("scan")).length).toBeGreaterThan(1);
  });
});
