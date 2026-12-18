import { Address, hash, StrKey, xdr } from "@stellar/stellar-sdk";
import type { NetworkConfig } from "./config.ts";
import { DocketContract } from "./contract.ts";

/** The fields of a Horizon `/accounts/{id}/operations` record the lookup reads. */
export interface HorizonOperation {
  type: string;
  function?: string;
  address?: string;
  salt?: string;
  transaction_successful: boolean;
  transaction_hash: string;
}

interface OperationsPage {
  records: HorizonOperation[];
  next: string | null;
}

/** The reads the lookup needs. All of them are read-only. */
export interface LookupReads {
  /** One page of an account's operations, or null when the account has no history (Horizon 404). */
  page(url: string): Promise<OperationsPage | null>;
  info(contractId: string): Promise<{ merchant: string; wasmHash: string }>;
  ledgerOf(txHash: string): Promise<number>;
}

export const LOOKUP_LIMITS = { pages: 3, perPage: 200, candidates: 10, timeoutMs: 20_000 };

/**
 * The contract ID the protocol gives a contract created from `deployer` and `salt` (a decimal
 * uint256, as Horizon reports it): SHA-256 of the ENVELOPE_TYPE_CONTRACT_ID preimage.
 */
export function createdContractId(passphrase: string, deployer: string, salt: string): string {
  const saltBytes = Uint8Array.from(BigInt(salt).toString(16).padStart(64, "0").match(/../g)!, (b) => parseInt(b, 16));
  const preimage = xdr.HashIdPreimage.envelopeTypeContractId(
    new xdr.HashIdPreimageContractId({
      networkId: hash(new TextEncoder().encode(passphrase)),
      contractIdPreimage: xdr.ContractIdPreimage.contractIdPreimageFromAddress(
        new xdr.ContractIdPreimageFromAddress({ address: new Address(deployer).toScAddress(), salt: saltBytes as never }),
      ),
    }),
  );
  return StrKey.encodeContract(hash(preimage.toXdr()));
}

/** Successful contract creations deployed by `owner`, in the order given (newest first). */
export function deployedBy(config: NetworkConfig, owner: string, records: HorizonOperation[]): { contractId: string; txHash: string }[] {
  return records
    .filter((o) => o.type === "invoke_host_function" && /CreateContract/.test(o.function ?? "") && o.transaction_successful && o.address === owner && o.salt)
    .map((o) => ({ contractId: createdContractId(config.passphrase, owner, o.salt!), txHash: o.transaction_hash }));
}

function horizonReads(config: NetworkConfig): LookupReads {
  return {
    async page(url) {
      const res = await fetch(url);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`Horizon answered ${res.status}`);
      const body = (await res.json()) as { _embedded: { records: HorizonOperation[] }; _links: { next?: { href: string } } };
      return { records: body._embedded.records, next: body._links.next?.href ?? null };
    },
    info: (contractId) => new DocketContract(config, contractId).info(),
    async ledgerOf(txHash) {
      const res = await fetch(`${config.horizonUrl}/transactions/${txHash}`);
      if (!res.ok) throw new Error(`Horizon answered ${res.status}`);
      return ((await res.json()) as { ledger: number }).ledger;
    },
  };
}

async function search(config: NetworkConfig, owner: string, reads: LookupReads, limits: typeof LOOKUP_LIMITS) {
  const candidates: { contractId: string; txHash: string }[] = [];
  let url: string | null = `${config.horizonUrl}/accounts/${owner}/operations?order=desc&limit=${limits.perPage}`;
  for (let n = 0; url && n < limits.pages; n++) {
    const page: OperationsPage | null = await reads.page(url);
    if (!page) break;
    candidates.push(...deployedBy(config, owner, page.records));
    url = page.records.length < limits.perPage ? null : page.next;
  }
  let unreadable = 0;
  for (const candidate of candidates.slice(0, limits.candidates)) {
    let info: { merchant: string; wasmHash: string };
    try {
      info = await reads.info(candidate.contractId);
    } catch {
      unreadable++;
      continue;
    }
    if (info.merchant === owner && config.knownWasmHashes.includes(info.wasmHash)) {
      return { contractId: candidate.contractId, deployLedger: await reads.ledgerOf(candidate.txHash) };
    }
  }
  if (unreadable > 0) throw new Error("Some contracts could not be read.");
  return null;
}

/**
 * Finds the newest Docket contract `owner` deployed whose own merchant is `owner` and whose code is a
 * known Docket build. Read-only and bounded; throws on any failure or after the time limit.
 */
export async function findOwnContract(
  config: NetworkConfig,
  owner: string,
  reads: LookupReads = horizonReads(config),
  limits = LOOKUP_LIMITS,
): Promise<{ contractId: string; deployLedger: number } | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("The lookup took too long.")), limits.timeoutMs);
  });
  try {
    return await Promise.race([search(config, owner, reads, limits), timeout]);
  } finally {
    clearTimeout(timer);
  }
}
