import { createContext, useContext } from "react";
import type { PrivyState } from "@docket/client/flows/privy";
import type { Signer } from "@docket/client/tx";
import type { WalletFigures } from "./withdraw";

/** The wallet's Testnet XLM: loading, read (null when the account is not funded yet), or unreadable. */
export type Balance = { status: "loading" } | { status: "ready"; figures: WalletFigures | null } | { status: "error"; error: string };

export interface PrivyWallet {
  ready: boolean;
  state: PrivyState;
  balance: Balance;
  signer: Signer | null;
  signIn(): void;
  signOut(): void;
  fundWallet(): Promise<void>;
  refreshBalance(): void;
  retry(): void;
}

/** Holds no Privy code, so pages without the provider (such as /judge) never load Privy. */
export const PrivyWalletContext = createContext<PrivyWallet | null>(null);

/** The email or passkey wallet, or null when Privy is not mounted or not configured. */
export function usePrivyWallet(): PrivyWallet | null {
  return useContext(PrivyWalletContext);
}
