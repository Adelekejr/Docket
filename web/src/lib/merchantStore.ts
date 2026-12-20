import { TESTNET } from "@docket/client/config";
import { findOwnContract } from "@docket/client/ownContract";

/** Where this browser remembers the contract an own wallet (Freighter or email or passkey) uses. */
interface SavedContract {
  contractId: string;
  deployLedger: number;
}

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const merchantKey = (address: string) => `docket:merchant:testnet:${address}`;

export function readSaved(storage: Store, address: string): SavedContract | null {
  try {
    const raw = storage.getItem(merchantKey(address));
    return raw ? (JSON.parse(raw) as SavedContract) : null;
  } catch {
    return null;
  }
}

export function saveContract(storage: Store, address: string, saved: SavedContract): void {
  storage.setItem(merchantKey(address), JSON.stringify(saved));
}

export function forgetContract(storage: Store, address: string): void {
  storage.removeItem(merchantKey(address));
}

const returnedKey = (contractId: string) => `docket:returned:testnet:${contractId}`;

/** Strays this browser returned with return_stray, by stray key, with the return transaction's hash. */
export function readReturned(storage: Store, contractId: string): Record<string, string> {
  try {
    const raw = storage.getItem(returnedKey(contractId));
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === "object" ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function saveReturned(storage: Store, contractId: string, key: string, hash: string): Record<string, string> {
  const next = { ...readReturned(storage, contractId), [key]: hash };
  storage.setItem(returnedKey(contractId), JSON.stringify(next));
  return next;
}

/** Looks the wallet's contract up from Testnet history (read-only) and saves it again when found. */
export async function lookUpContract(storage: Store, address: string, find = findOwnContract): Promise<SavedContract | null> {
  const found = await find(TESTNET, address);
  if (found) saveContract(storage, address, found);
  return found;
}
