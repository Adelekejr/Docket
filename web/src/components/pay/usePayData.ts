"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { TESTNET } from "@docket/client/config";
import { DocketContract, type Booking, type ContractInfo, type Invoice } from "@docket/client/contract";
import { DocketError, toDocketError } from "@docket/client/errors";
import { scanContract, type TransferEvent } from "@docket/client/events";
import { rpcServer } from "@docket/client/tx";
import { plainError } from "@/lib/errors";
import { usePageVisible } from "@/lib/hooks";

export type PayData =
  | { status: "loading" }
  | { status: "notFound" }
  | { status: "unreadable"; error: string }
  | { status: "ready"; info: ContractInfo; known: boolean; invoice: Invoice; bookings: Booking[]; unbooked: TransferEvent[] };

const POLL_MS = 6_000;

/** Reads the invoice from the chain and keeps watching for payments while the tab is visible. */
export function usePayData(contractId: string, invoiceId: bigint) {
  const [data, setData] = useState<PayData>({ status: "loading" });
  const visible = usePageVisible();
  const seen = useRef(new Map<string, TransferEvent>());
  const payTxs = useRef(new Set<string>());
  const cursor = useRef<number | null>(null);
  const contract = useRef(new DocketContract(TESTNET, contractId));
  const busy = useRef(false);

  const load = useCallback(async () => {
    const c = contract.current;
    let read: Omit<Extract<PayData, { status: "ready" }>, "status" | "unbooked">;
    try {
      const [info, invoice, bookings] = await Promise.all([c.info(), c.invoice(invoiceId), c.bookings(invoiceId)]);
      read = { info, known: TESTNET.knownWasmHashes.includes(info.wasmHash), invoice, bookings };
    } catch (failure) {
      const docket = failure instanceof DocketError ? failure : toDocketError(failure);
      if (docket.name === "UnknownInvoice") setData({ status: "notFound" });
      else setData((prev) => (prev.status === "ready" ? prev : { status: "unreadable", error: plainError(failure) }));
      return;
    }
    const booked = new Set(read.bookings.map((b) => `${b.txHash}:${b.eventIndex}`));
    const unbooked = () =>
      [...seen.current.values()].filter(
        (t) => t.toMuxedId === invoiceId && !payTxs.current.has(t.txHash) && !booked.has(`${t.txHash}:${t.eventIndex}`),
      );
    setData({ status: "ready", ...read, unbooked: unbooked() });
    try {
      if (cursor.current === null) cursor.current = (await rpcServer(TESTNET).getHealth()).oldestLedger;
      const scan = await scanContract(TESTNET, contractId, cursor.current);
      for (const t of scan.transfers) seen.current.set(`${t.txHash}:${t.eventIndex}`, t);
      for (const tx of scan.payTxs) payTxs.current.add(tx);
      cursor.current = scan.latestLedger;
      setData({ status: "ready", ...read, unbooked: unbooked() });
    } catch {
      // The watch is best effort; the invoice itself was read and is shown.
    }
  }, [contractId, invoiceId]);

  /** One read at a time: a slow first scan must not overlap the next poll. */
  const refresh = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      await load();
    } finally {
      busy.current = false;
    }
  }, [load]);

  useEffect(() => {
    if (!visible) return;
    void refresh();
    const t = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(t);
  }, [visible, refresh]);

  return { data, refresh, contract: contract.current };
}
