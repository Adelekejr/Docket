import type { NetworkConfig } from "./config.ts";

/** A transfer to the contract as Horizon reports it for a known transaction. */
export interface HorizonTransfer {
  txHash: string;
  ledger: number;
  from: string;
  amount: bigint;
  toMuxedId: bigint | null;
}

interface BalanceChange {
  asset_type: string;
  from?: string;
  to?: string;
  amount: string;
  destination_muxed_id?: string;
}

/** "3.0000000" -> 30000000n. */
export function horizonAmount(amount: string): bigint {
  const [whole = "0", fraction = ""] = amount.split(".");
  return BigInt(whole) * 10_000_000n + BigInt(fraction.padEnd(7, "0").slice(0, 7));
}

/**
 * Reads the native-token transfers to `contractId` in one transaction from Horizon, which keeps
 * history past the RPC window. Horizon cannot give the event index (docs/KEEPER.md), so the
 * Inspector compares the other fields only.
 */
export async function horizonTransfers(config: NetworkConfig, txHash: string, contractId: string): Promise<HorizonTransfer[]> {
  const [tx, ops] = await Promise.all([
    fetch(`${config.horizonUrl}/transactions/${txHash}`),
    fetch(`${config.horizonUrl}/transactions/${txHash}/operations?limit=200`),
  ]);
  if (!tx.ok || !ops.ok) throw new Error(`Horizon answered ${tx.ok ? ops.status : tx.status}`);
  const ledger = Number(((await tx.json()) as { ledger: number }).ledger);
  const records = ((await ops.json()) as { _embedded: { records: { asset_balance_changes?: BalanceChange[] }[] } })._embedded.records;
  return records
    .flatMap((r) => r.asset_balance_changes ?? [])
    .filter((c) => c.asset_type === "native" && c.to === contractId && c.from)
    .map((c) => ({
      txHash,
      ledger,
      from: c.from!,
      amount: horizonAmount(c.amount),
      toMuxedId: c.destination_muxed_id === undefined ? null : BigInt(c.destination_muxed_id),
    }));
}
