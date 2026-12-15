import { describe, expect, it } from "vitest";
import type { BookEntry } from "../src/contract.ts";
import {
  INITIAL,
  keeperReducer,
  type KeeperEvent,
  type KeeperState,
  type KeeperStatus,
  type Stray,
} from "../src/keeper/reducer.ts";

const entry: BookEntry = {
  id: 1n,
  amount: 10n,
  from: "GDJC2NRJBJJFAFWER4JOC4665S5D3CTXGUNY3NA4NHQZGBKUC6FDPRML",
  paidAt: 1n,
  txHash: "ab".repeat(32),
  ledger: 5,
  eventIndex: 0,
};
const stray = { reason: "NoInvoiceId" } as Stray;

const EVENTS: Record<KeeperEvent["type"], KeeperEvent> = {
  START: { type: "START" },
  GAP_TOO_LARGE: { type: "GAP_TOO_LARGE" },
  SCAN_OK_PENDING: { type: "SCAN_OK_PENDING", pending: [entry], strays: [stray], scannedTo: 9 },
  SCAN_OK_NONE: { type: "SCAN_OK_NONE", strays: [stray], scannedTo: 9 },
  BOOK_CLICKED: { type: "BOOK_CLICKED" },
  BOOK_OK: { type: "BOOK_OK" },
  BOOK_REJECTED: { type: "BOOK_REJECTED", error: "LatePayment" },
  USER_DECLINED: { type: "USER_DECLINED" },
  TICK: { type: "TICK" },
  NETWORK_ERROR: { type: "NETWORK_ERROR", error: "RPC unreachable" },
  RETRY: { type: "RETRY" },
  STOP: { type: "STOP" },
};

const STATUSES: KeeperStatus[] = [
  "Idle",
  "Scanning",
  "ScanningHorizon",
  "PendingBooking",
  "Booking",
  "Synced",
  "Failed",
];

/** docs/KEEPER.md rows 1 to 13. */
const ALLOWED: Record<string, KeeperStatus> = {
  "Idle START": "Scanning",
  "Scanning GAP_TOO_LARGE": "ScanningHorizon",
  "Scanning SCAN_OK_PENDING": "PendingBooking",
  "Scanning SCAN_OK_NONE": "Synced",
  "ScanningHorizon SCAN_OK_PENDING": "PendingBooking",
  "ScanningHorizon SCAN_OK_NONE": "Synced",
  "PendingBooking BOOK_CLICKED": "Booking",
  "Booking BOOK_OK": "Scanning",
  "Booking BOOK_REJECTED": "PendingBooking",
  "Booking USER_DECLINED": "PendingBooking",
  "Synced TICK": "Scanning",
  "Scanning NETWORK_ERROR": "Failed",
  "ScanningHorizon NETWORK_ERROR": "Failed",
  "Booking NETWORK_ERROR": "Failed",
  "Failed RETRY": "Scanning",
  ...Object.fromEntries(STATUSES.map((s) => [`${s} STOP`, "Idle"])),
};

const at = (status: KeeperStatus): KeeperState => ({
  ...INITIAL,
  status,
  pending: status === "PendingBooking" || status === "Booking" ? [entry] : [],
});

describe("keeper reducer", () => {
  for (const status of STATUSES) {
    for (const [type, event] of Object.entries(EVENTS)) {
      const to = ALLOWED[`${status} ${type}`];
      it(`${status} + ${type} -> ${to ?? "rejected"}`, () => {
        const before = at(status);
        const after = keeperReducer(before, event);
        if (to) expect(after.status).toBe(to);
        else expect(after).toBe(before);
      });
    }
  }

  it("lists rows 1 to 13 (rows 9 and 11 cover several events or states, row 13 every state)", () => {
    expect(Object.keys(ALLOWED).length).toBe(15 + STATUSES.length);
  });

  it("rejects SCAN_OK_PENDING with nothing pending", () => {
    const before = at("Scanning");
    const empty: KeeperEvent = { type: "SCAN_OK_PENDING", pending: [], strays: [], scannedTo: 1 };
    expect(keeperReducer(before, empty)).toBe(before);
  });

  it("keeps pending entries when a booking is declined or rejected", () => {
    const booking = at("Booking");
    expect(keeperReducer(booking, EVENTS.USER_DECLINED).pending).toEqual([entry]);
    const rejected = keeperReducer(booking, EVENTS.BOOK_REJECTED);
    expect(rejected.pending).toEqual([entry]);
    expect(rejected.error).toBe("LatePayment");
  });

  it("carries scan results and clears them on STOP", () => {
    const pending = keeperReducer(at("Scanning"), EVENTS.SCAN_OK_PENDING);
    expect(pending).toMatchObject({ pending: [entry], strays: [stray], scannedTo: 9 });
    expect(keeperReducer(pending, EVENTS.STOP)).toEqual(INITIAL);
    const failed = keeperReducer(at("Booking"), EVENTS.NETWORK_ERROR);
    expect(failed.error).toBe("RPC unreachable");
    expect(keeperReducer(failed, EVENTS.RETRY).error).toBeNull();
  });
});
