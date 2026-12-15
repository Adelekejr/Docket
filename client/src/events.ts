import { Address, StrKey, nativeToScVal, scValToNative, xdr, type rpc } from "@stellar/stellar-sdk";
import type { NetworkConfig } from "./config.ts";
import { rpcServer } from "./tx.ts";

/** One SAC `transfer` event, located by (txHash, eventIndex). */
export interface TransferEvent {
  txHash: string;
  /** Position of the event among the transaction's contract events, in order. */
  eventIndex: number;
  ledger: number;
  /** Close time of the event's ledger, unix seconds. */
  ledgerClosedAt: bigint;
  token: string;
  from: string;
  to: string;
  amount: bigint;
  /** The invoice id carried by a transfer to a W address; null for a plain address. */
  toMuxedId: bigint | null;
  asset: string;
}

/** Reads a SAC transfer from its topics and data; null when it is not one. */
export function parseTransfer(
  topics: xdr.ScVal[],
  data: xdr.ScVal,
): Pick<TransferEvent, "from" | "to" | "amount" | "toMuxedId" | "asset"> | null {
  if (topics.length !== 4 || scValToNative(topics[0]) !== "transfer") return null;
  const value = scValToNative(data) as bigint | { amount: bigint; to_muxed_id?: bigint };
  const amount = typeof value === "bigint" ? value : value.amount;
  const muxed = typeof value === "bigint" ? undefined : value.to_muxed_id;
  return {
    from: String(scValToNative(topics[1])),
    to: String(scValToNative(topics[2])),
    amount: BigInt(amount),
    toMuxedId: muxed === undefined ? null : BigInt(muxed),
    asset: String(scValToNative(topics[3])),
  };
}

/** The network token's transfer events to `contractId` inside one transaction (RPC, last ~7 days). */
export async function transfersInTransaction(
  config: NetworkConfig,
  txHash: string,
  contractId: string,
): Promise<TransferEvent[]> {
  const tx = await rpcServer(config).getTransaction(txHash);
  if (tx.status !== "SUCCESS") throw new Error(`transaction ${txHash} is ${tx.status}`);
  const events = (tx.events?.contractEventsXdr ?? []).flat();
  const found: TransferEvent[] = [];
  events.forEach((event, eventIndex) => {
    if (!event.contractId) return;
    const token = StrKey.encodeContract(Uint8Array.from(event.contractId.value));
    const transfer = parseTransfer(event.body.v0.topics, event.body.v0.data);
    if (token !== config.token || !transfer || transfer.to !== contractId) return;
    found.push({
      txHash,
      eventIndex,
      ledger: tx.ledger,
      ledgerClosedAt: BigInt(tx.createdAt),
      token,
      ...transfer,
    });
  });
  return found;
}

/** The single transfer to `contractId` in a transaction. */
export async function transferEvent(
  config: NetworkConfig,
  txHash: string,
  contractId: string,
): Promise<TransferEvent> {
  const [first, ...rest] = await transfersInTransaction(config, txHash, contractId);
  if (!first || rest.length > 0) throw new Error(`expected one transfer to ${contractId} in ${txHash}`);
  return first;
}

export interface ContractScan {
  /** Transfers of the network token to the contract, in chain order. */
  transfers: TransferEvent[];
  /** Transactions that carry Docket's own payment_recorded event (`pay` calls). */
  payTxs: Set<string>;
  latestLedger: number;
}

const PAGE = 100;
const topic = (sym: string) => xdr.ScVal.scvSymbol(sym).toXDR("base64");

/** Event index from an RPC event id `<TOID>-<index>`. */
export function eventIndexFromId(id: string): number {
  const match = /^\d+-(\d+)$/.exec(id);
  if (!match) throw new Error(`unexpected event id ${id}`);
  return Number(match[1]);
}

function toTransfer(config: NetworkConfig, e: rpc.Api.EventResponse): TransferEvent | null {
  const transfer = parseTransfer(e.topic, e.value);
  if (!transfer) return null;
  return {
    txHash: e.txHash,
    eventIndex: eventIndexFromId(e.id),
    ledger: e.ledger,
    ledgerClosedAt: BigInt(Math.floor(Date.parse(e.ledgerClosedAt) / 1000)),
    token: config.token,
    ...transfer,
  };
}

/** Reads, from `startLedger` on, the token transfers to the contract and its `pay` transactions. */
export async function scanContract(
  config: NetworkConfig,
  contractId: string,
  startLedger: number,
): Promise<ContractScan> {
  const server = rpcServer(config);
  const filters: rpc.Api.EventFilter[] = [
    {
      type: "contract",
      contractIds: [config.token],
      topics: [[topic("transfer"), "*", Address.fromString(contractId).toScVal().toXDR("base64"), "*"]],
    },
    { type: "contract", contractIds: [contractId], topics: [[topic("payment_recorded"), "*"]] },
  ];
  const scan: ContractScan = { transfers: [], payTxs: new Set(), latestLedger: startLedger };
  let page = await server.getEvents({ startLedger, filters, limit: PAGE });
  for (;;) {
    scan.latestLedger = page.latestLedger;
    for (const e of page.events) {
      const from = e.contractId?.toString();
      if (from === contractId) scan.payTxs.add(e.txHash);
      else {
        const transfer = toTransfer(config, e);
        if (transfer) scan.transfers.push(transfer);
      }
    }
    if (page.events.length < PAGE) return scan;
    page = await server.getEvents({ cursor: page.cursor, filters, limit: PAGE });
  }
}

/** A `pay` call as Docket's own payment_recorded event shows it. */
export interface RecordedPayment {
  txHash: string;
  ledger: number;
  payer: string;
  amount: bigint;
}

/** The `pay` calls recorded for one invoice from `startLedger` on (RPC, last ~7 days). */
export async function recordedPayments(
  config: NetworkConfig,
  contractId: string,
  invoiceId: bigint,
  startLedger: number,
): Promise<RecordedPayment[]> {
  const server = rpcServer(config);
  const id = nativeToScVal(invoiceId, { type: "u64" }).toXDR("base64");
  const filters: rpc.Api.EventFilter[] = [
    { type: "contract", contractIds: [contractId], topics: [[topic("payment_recorded"), id]] },
  ];
  const found: RecordedPayment[] = [];
  let page = await server.getEvents({ startLedger, filters, limit: PAGE });
  for (;;) {
    for (const e of page.events) {
      const data = scValToNative(e.value) as { payer: string; amount: bigint };
      found.push({ txHash: e.txHash, ledger: e.ledger, payer: String(data.payer), amount: BigInt(data.amount) });
    }
    if (page.events.length < PAGE) return found;
    page = await server.getEvents({ cursor: page.cursor, filters, limit: PAGE });
  }
}
