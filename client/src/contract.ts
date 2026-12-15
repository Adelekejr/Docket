import { Address, nativeToScVal, rpc, scValToNative, xdr } from "@stellar/stellar-sdk";
import type { NetworkConfig } from "./config.ts";
import { invokeContract, readContract, rpcServer, type Signer, type Submitted } from "./tx.ts";

export const STATES = [
  "Open",
  "PartiallyPaid",
  "Paid",
  "Overpaid",
  "Settled",
  "Voided",
  "Expired",
] as const;
export type State = (typeof STATES)[number];

export interface Invoice {
  id: bigint;
  client: string;
  note: string;
  due: bigint;
  dueDate: bigint;
  createdAt: bigint;
  state: State;
  payer: string | null;
  paid: bigint;
  held: bigint;
}

export interface Booking {
  source: "Pay" | "Book";
  amount: bigint;
  from: string;
  paidAt: bigint;
  ledger: number;
  txHash: string | null;
  eventIndex: number | null;
}

/** What the contract instance itself stores: who it belongs to, its token and code. */
export interface ContractInfo {
  merchant: string;
  token: string;
  wasmHash: string;
}

export interface BookEntry {
  id: bigint;
  amount: bigint;
  from: string;
  paidAt: bigint;
  txHash: string;
  ledger: number;
  eventIndex: number;
}

interface RawInstance {
  executable: { wasmHash: { value: Uint8Array } };
  storage: { key: xdr.ScVal; val: xdr.ScVal }[];
}

const u64 = (v: bigint) => nativeToScVal(v, { type: "u64" });
const i128 = (v: bigint) => nativeToScVal(v, { type: "i128" });
const u32 = (v: number) => nativeToScVal(v, { type: "u32" });
const str = (v: string) => nativeToScVal(v, { type: "string" });
const addr = (v: string) => Address.fromString(v).toScVal();

/** A #[contracttype] struct: a map with symbol keys in sorted order. */
function struct(fields: Record<string, xdr.ScVal>): xdr.ScVal {
  return xdr.ScVal.scvMap(
    Object.keys(fields)
      .sort()
      .map((key) => new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol(key), val: fields[key] })),
  );
}

function bookEntry(e: BookEntry): xdr.ScVal {
  return struct({
    amount: i128(e.amount),
    event_index: u32(e.eventIndex),
    from: addr(e.from),
    id: u64(e.id),
    ledger: u32(e.ledger),
    paid_at: u64(e.paidAt),
    tx_hash: xdr.ScVal.scvBytes(hexBytes(e.txHash)),
  });
}

function hexBytes(hex: string): Uint8Array {
  if (!/^[0-9a-f]{64}$/.test(hex)) throw new Error("tx hash must be 64 lowercase hex characters");
  return Uint8Array.from(hex.match(/../g)!.map((b) => parseInt(b, 16)));
}

const toHex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

interface RawInvoice {
  id: bigint;
  client: string;
  note: string;
  due: bigint;
  due_date: bigint;
  created_at: bigint;
  state: number;
  payer: string | undefined;
  paid: bigint;
  held: bigint;
}

interface RawBooking {
  source: number;
  amount: bigint;
  from: string;
  paid_at: bigint;
  ledger: number;
  tx_hash: Uint8Array | undefined;
  event_index: number | undefined;
}

function toInvoice(raw: RawInvoice): Invoice {
  const state = STATES[raw.state];
  if (!state) throw new Error(`unknown invoice state ${raw.state}`);
  return {
    id: BigInt(raw.id),
    client: raw.client,
    note: raw.note,
    due: BigInt(raw.due),
    dueDate: BigInt(raw.due_date),
    createdAt: BigInt(raw.created_at),
    state,
    payer: raw.payer ?? null,
    paid: BigInt(raw.paid),
    held: BigInt(raw.held),
  };
}

function toBooking(raw: RawBooking): Booking {
  return {
    source: raw.source === 0 ? "Pay" : "Book",
    amount: BigInt(raw.amount),
    from: raw.from,
    paidAt: BigInt(raw.paid_at),
    ledger: Number(raw.ledger),
    txHash: raw.tx_hash ? toHex(raw.tx_hash) : null,
    eventIndex: raw.event_index ?? null,
  };
}

/** Typed calls for one Docket contract instance. */
export class DocketContract {
  readonly config: NetworkConfig;
  readonly contractId: string;

  constructor(config: NetworkConfig, contractId: string = config.contractId) {
    this.config = config;
    this.contractId = contractId;
  }

  private call<T>(method: string, args: xdr.ScVal[], signer: Signer): Promise<Submitted<T>> {
    return invokeContract<T>(this.config, this.contractId, method, args, signer);
  }

  private read<T>(method: string, args: xdr.ScVal[] = []): Promise<T> {
    return readContract<T>(this.config, this.contractId, method, args);
  }

  async createInvoice(
    merchant: Signer,
    invoice: { client: string; note: string; due: bigint; dueDate: bigint },
  ): Promise<Submitted<bigint>> {
    const sent = await this.call<bigint>(
      "create_invoice",
      [str(invoice.client), str(invoice.note), i128(invoice.due), u64(invoice.dueDate)],
      merchant,
    );
    return { ...sent, result: BigInt(sent.result) };
  }

  pay(payer: Signer, id: bigint, amount: bigint): Promise<Submitted<void>> {
    return this.call("pay", [u64(id), addr(payer.publicKey), i128(amount)], payer);
  }

  book(merchant: Signer, entries: BookEntry[]): Promise<Submitted<void>> {
    return this.call("book", [xdr.ScVal.scvVec(entries.map(bookEntry))], merchant);
  }

  refundSurplus(caller: Signer, id: bigint): Promise<Submitted<void>> {
    return this.call("refund_surplus", [u64(id)], caller);
  }

  withdraw(caller: Signer, id: bigint): Promise<Submitted<void>> {
    return this.call("withdraw", [u64(id)], caller);
  }

  refundPaid(caller: Signer, id: bigint): Promise<Submitted<void>> {
    return this.call("refund_paid", [u64(id)], caller);
  }

  void(merchant: Signer, id: bigint): Promise<Submitted<void>> {
    return this.call("void", [u64(id)], merchant);
  }

  expire(caller: Signer, id: bigint): Promise<Submitted<void>> {
    return this.call("expire", [u64(id)], caller);
  }

  returnStray(merchant: Signer, token: string, amount: bigint, to: string): Promise<Submitted<void>> {
    return this.call("return_stray", [addr(token), i128(amount), addr(to)], merchant);
  }

  extendTtl(caller: Signer, id: bigint): Promise<Submitted<void>> {
    return this.call("extend_ttl", [u64(id)], caller);
  }

  /** Simulates a `book` without submitting it. Resolves when the contract would accept it. */
  async simulateBook(merchant: string, entries: BookEntry[]): Promise<void> {
    await readContract<void>(
      this.config,
      this.contractId,
      "book",
      [xdr.ScVal.scvVec(entries.map(bookEntry))],
      merchant,
    );
  }

  async invoice(id: bigint): Promise<Invoice> {
    return toInvoice(await this.read<RawInvoice>("invoice", [u64(id)]));
  }

  async bookings(id: bigint): Promise<Booking[]> {
    return (await this.read<RawBooking[]>("bookings", [u64(id)])).map(toBooking);
  }

  async invoiceCount(): Promise<bigint> {
    return BigInt(await this.read<bigint>("invoice_count"));
  }

  async lastBooking(): Promise<{ ledger: number; eventIndex: number } | null> {
    const raw = await this.read<[number, number] | undefined>("last_booking");
    return raw ? { ledger: Number(raw[0]), eventIndex: Number(raw[1]) } : null;
  }

  /** Ledgers left before the invoice record expires (archives). */
  async invoiceTtl(id: bigint): Promise<number> {
    const server = rpcServer(this.config);
    const key = xdr.ScVal.scvVec([xdr.ScVal.scvSymbol("Invoice"), u64(id)]);
    const [entry, latest] = await Promise.all([
      server.getContractData(this.contractId, key, rpc.Durability.Persistent),
      server.getLatestLedger(),
    ]);
    return (entry.liveUntilLedgerSeq ?? 0) - latest.sequence;
  }

  /** Reads the instance entry: merchant, token and the wasm hash it runs. */
  async info(): Promise<ContractInfo> {
    const entry = await rpcServer(this.config).getContractData(
      this.contractId,
      xdr.ScVal.scvLedgerKeyContractInstance(),
      rpc.Durability.Persistent,
    );
    const instance = (entry.val as unknown as { contractData: { val: { instance: RawInstance } } }).contractData.val
      .instance;
    const stored = new Map(instance.storage.map((e) => [String((scValToNative(e.key) as string[])[0]), scValToNative(e.val)]));
    return {
      merchant: String(stored.get("Merchant")),
      token: String(stored.get("Token")),
      wasmHash: Array.from(instance.executable.wasmHash.value, (b) => b.toString(16).padStart(2, "0")).join(""),
    };
  }

  async unaccounted(): Promise<bigint> {
    return BigInt(await this.read<bigint>("unaccounted"));
  }
}
