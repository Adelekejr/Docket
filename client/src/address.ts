import { StrKey } from "@stellar/stellar-sdk";

export const U64_MAX = (1n << 64n) - 1n;

/** The CAP-84 muxed contract address (W...) for one invoice of one Docket contract. */
export function invoiceAddress(contractId: string, invoiceId: bigint): string {
  if (!StrKey.isValidContract(contractId)) throw new Error("invalid contract id");
  if (invoiceId < 1n || invoiceId > U64_MAX) throw new Error("invoice id out of range");
  const payload = new Uint8Array(40);
  payload.set(StrKey.decodeContract(contractId), 0);
  new DataView(payload.buffer).setBigUint64(32, invoiceId, false);
  return StrKey.encodeMuxedContract(payload);
}

/** Splits a W address back into its contract id and invoice id. */
export function parseInvoiceAddress(address: string): { contractId: string; invoiceId: bigint } {
  if (!StrKey.isValidMuxedContract(address)) throw new Error("not a muxed contract address");
  const payload = StrKey.decodeMuxedContract(address);
  return {
    contractId: StrKey.encodeContract(payload.subarray(0, 32)),
    invoiceId: new DataView(payload.buffer, payload.byteOffset, 40).getBigUint64(32, false),
  };
}

export type PayLink =
  | { ok: true; contractId: string; invoiceId: bigint }
  | { ok: false };

/** Validates the two params of /pay/[contractId]/[invoiceId]. Anything else is an invalid link. */
export function parsePayLink(contractId: string, invoiceId: string): PayLink {
  if (!StrKey.isValidContract(contractId)) return { ok: false };
  if (!/^[1-9][0-9]{0,19}$/.test(invoiceId)) return { ok: false };
  const id = BigInt(invoiceId);
  if (id > U64_MAX) return { ok: false };
  return { ok: true, contractId, invoiceId: id };
}

export function invoiceLabel(invoiceId: bigint): string {
  return `INV-${invoiceId.toString().padStart(4, "0")}`;
}
