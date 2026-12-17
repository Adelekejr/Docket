import type { BookEntry } from "../contract.ts";
import type { TransferEvent } from "../events.ts";

export type KeeperStatus =
  | "Idle"
  | "Scanning"
  | "PendingBooking"
  | "Booking"
  | "Synced"
  | "Failed";

export interface Stray {
  event: TransferEvent;
  /** The contract's error name, or NoInvoiceId for a transfer to the plain contract address. */
  reason: string;
}

/** Ledgers a scan skipped because RPC no longer keeps them. */
interface HistoryGap {
  from: number;
  to: number;
}

export interface KeeperState {
  status: KeeperStatus;
  pending: BookEntry[];
  strays: Stray[];
  scannedTo: number | null;
  error: string | null;
  gap: HistoryGap | null;
}

export type KeeperEvent =
  | { type: "START" }
  | { type: "SCAN_OK_PENDING"; pending: BookEntry[]; strays: Stray[]; scannedTo: number; gap?: HistoryGap }
  | { type: "SCAN_OK_NONE"; strays: Stray[]; scannedTo: number; gap?: HistoryGap }
  | { type: "BOOK_CLICKED" }
  | { type: "BOOK_OK" }
  | { type: "BOOK_REJECTED"; error: string }
  | { type: "USER_DECLINED" }
  | { type: "TICK" }
  | { type: "NETWORK_ERROR"; error: string }
  | { type: "RETRY" }
  | { type: "RESCAN" }
  | { type: "STOP" };

export const INITIAL: KeeperState = {
  status: "Idle",
  pending: [],
  strays: [],
  scannedTo: null,
  error: null,
  gap: null,
};

/** The keeper state machine of docs/KEEPER.md. A pair not in the table returns `state` unchanged. */
export function keeperReducer(state: KeeperState, event: KeeperEvent): KeeperState {
  switch (event.type) {
    case "STOP":
      return INITIAL;
    case "START":
      return state.status === "Idle" ? { ...state, status: "Scanning", error: null } : state;
    case "SCAN_OK_PENDING":
      return state.status === "Scanning" && event.pending.length > 0
        ? {
            ...state,
            status: "PendingBooking",
            pending: event.pending,
            strays: event.strays,
            scannedTo: event.scannedTo,
            error: null,
            gap: event.gap ?? state.gap,
          }
        : state;
    case "SCAN_OK_NONE":
      return state.status === "Scanning"
        ? {
            ...state,
            status: "Synced",
            pending: [],
            strays: event.strays,
            scannedTo: event.scannedTo,
            error: null,
            gap: event.gap ?? state.gap,
          }
        : state;
    case "BOOK_CLICKED":
      return state.status === "PendingBooking" ? { ...state, status: "Booking", error: null } : state;
    case "BOOK_OK":
      return state.status === "Booking" ? { ...state, status: "Scanning", pending: [] } : state;
    case "BOOK_REJECTED":
      return state.status === "Booking" ? { ...state, status: "PendingBooking", error: event.error } : state;
    case "USER_DECLINED":
      return state.status === "Booking"
        ? { ...state, status: "PendingBooking", error: "You declined the signature." }
        : state;
    case "TICK":
      return state.status === "Synced" ? { ...state, status: "Scanning" } : state;
    case "NETWORK_ERROR":
      return state.status === "Scanning" || state.status === "Booking"
        ? { ...state, status: "Failed", error: event.error }
        : state;
    case "RETRY":
      return state.status === "Failed" ? { ...state, status: "Scanning", error: null } : state;
    case "RESCAN":
      return state.status === "Synced" || state.status === "Failed"
        ? { ...state, status: "Scanning", strays: [], gap: null, error: null }
        : state;
  }
}
