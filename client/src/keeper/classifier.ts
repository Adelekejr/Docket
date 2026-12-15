import type { BookEntry } from "../contract.ts";
import { DocketError } from "../errors.ts";
import type { ContractScan, TransferEvent } from "../events.ts";
import type { Stray } from "./reducer.ts";

export const MAX_BOOK_BATCH = 20;

export interface Classified {
  pending: BookEntry[];
  strays: Stray[];
  /** Last ledger whose events were all classified. */
  classifiedTo: number;
}

export function toEntry(event: TransferEvent, invoiceId: bigint): BookEntry {
  return {
    id: invoiceId,
    amount: event.amount,
    from: event.from,
    paidAt: event.ledgerClosedAt,
    txHash: event.txHash,
    ledger: event.ledger,
    eventIndex: event.eventIndex,
  };
}

/**
 * Sorts a scan into entries to book and strays, asking the contract (by simulating `book`
 * with the growing batch) instead of re-implementing its rules. Stops at MAX_BOOK_BATCH.
 */
export async function classify(
  scan: Pick<ContractScan, "transfers" | "payTxs" | "latestLedger">,
  simulateBook: (entries: BookEntry[]) => Promise<void>,
): Promise<Classified> {
  const pending: BookEntry[] = [];
  const strays: Stray[] = [];
  for (const event of scan.transfers) {
    if (scan.payTxs.has(event.txHash)) continue;
    if (event.toMuxedId === null) {
      strays.push({ event, reason: "NoInvoiceId" });
      continue;
    }
    if (pending.length === MAX_BOOK_BATCH) {
      return { pending, strays, classifiedTo: event.ledger - 1 };
    }
    const entry = toEntry(event, event.toMuxedId);
    try {
      await simulateBook([...pending, entry]);
      pending.push(entry);
    } catch (failure) {
      if (!(failure instanceof DocketError) || failure.code === undefined) throw failure;
      if (failure.name !== "DuplicateEvent") strays.push({ event, reason: failure.name });
    }
  }
  return { pending, strays, classifiedTo: scan.latestLedger };
}
