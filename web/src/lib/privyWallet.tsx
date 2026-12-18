"use client";

import { PrivyProvider, useLogin, useLogout, usePrivy, type User } from "@privy-io/react-auth";
import { useCreateWallet, useSignRawHash } from "@privy-io/react-auth/extended-chains";
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { TESTNET } from "@docket/client/config";
import { PRIVY_INITIAL, privyReducer, type PrivyState } from "@docket/client/flows/privy";
import { fund } from "@docket/client/friendbot";
import { UserDeclined } from "@docket/client/keeper/runner";
import type { Signer } from "@docket/client/tx";
import { plainError } from "./errors";
import { privySigner, type SignRawHash } from "./privy";
import { readWallet, type WalletFigures } from "./withdraw";

// A literal read, so Next.js inlines it at build time. Unset hides every email or passkey option.
const APP_ID = process.env.NEXT_PUBLIC_PRIVY_APP_ID;

/** The wallet's Testnet XLM: loading, read (null when the account is not funded yet), or unreadable. */
type Balance = { status: "loading" } | { status: "ready"; figures: WalletFigures | null } | { status: "error"; error: string };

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

const PrivyWalletContext = createContext<PrivyWallet | null>(null);

/** The email or passkey wallet, or null when Privy is not configured. */
export function usePrivyWallet(): PrivyWallet | null {
  return useContext(PrivyWalletContext);
}

function stellarAddress(user: User | null): string | null {
  const wallet = user?.linkedAccounts.find((account) => account.type === "wallet" && account.chainType === "stellar");
  return wallet && "address" in wallet ? wallet.address : null;
}

function WalletState({ children }: { children: ReactNode }) {
  const { ready, authenticated, user } = usePrivy();
  const { createWallet } = useCreateWallet();
  const { signRawHash } = useSignRawHash();
  const { logout } = useLogout();
  const [state, dispatch] = useReducer(privyReducer, PRIVY_INITIAL);
  const [balance, setBalance] = useState<Balance>({ status: "loading" });
  const asked = useRef(false);
  const sign = useRef<SignRawHash>(signRawHash);
  useEffect(() => {
    sign.current = signRawHash;
  }, [signRawHash]);

  const ensureWallet = useCallback(
    async (signedIn: User | null) => {
      const existing = stellarAddress(signedIn);
      if (existing) {
        dispatch({ type: "LOGGED_IN", address: existing });
        return;
      }
      dispatch({ type: "NEEDS_WALLET" });
      try {
        const { wallet } = await createWallet({ chainType: "stellar" });
        dispatch({ type: "WALLET_CREATED", address: wallet.address });
      } catch (failure) {
        dispatch({ type: "FAILED", error: plainError(failure) });
      }
    },
    [createWallet],
  );

  const { login } = useLogin({
    onComplete: ({ user: signedIn }) => {
      if (!asked.current) return;
      asked.current = false;
      void ensureWallet(signedIn);
    },
    onError: (code) => {
      if (!asked.current) return;
      asked.current = false;
      dispatch(code === "exited_auth_flow" ? { type: "CANCELLED" } : { type: "FAILED", error: `Sign-in did not finish (${code}).` });
    },
  });

  // A visit after an earlier sign-in returns to the same wallet. A wallet is never created here.
  const restorable = ready && authenticated ? stellarAddress(user) : null;
  useEffect(() => {
    if (restorable) dispatch({ type: "RESTORED", address: restorable });
  }, [restorable]);

  const address = state.address;
  const refreshBalance = useCallback(() => {
    if (!address) return;
    setBalance({ status: "loading" });
    readWallet(address).then(
      (figures) => setBalance({ status: "ready", figures }),
      (failure) => setBalance({ status: "error", error: plainError(failure) }),
    );
  }, [address]);

  useEffect(refreshBalance, [refreshBalance]);

  const signer = useMemo<Signer | null>(() => {
    if (!address) return null;
    const inner = privySigner(address, (input) => sign.current(input));
    return {
      publicKey: address,
      async signTransaction(txXdr, passphrase) {
        dispatch({ type: "RETRY" });
        dispatch({ type: "SIGN_REQUESTED" });
        try {
          const signed = await inner.signTransaction(txXdr, passphrase);
          dispatch({ type: "SIGNED" });
          return signed;
        } catch (failure) {
          dispatch(failure instanceof UserDeclined ? { type: "DECLINED" } : { type: "FAILED", error: plainError(failure) });
          throw failure;
        }
      },
    };
  }, [address]);

  const value: PrivyWallet = {
    ready,
    state,
    balance,
    signer,
    signIn: () => {
      dispatch({ type: "SIGN_IN" });
      if (authenticated) {
        void ensureWallet(user);
        return;
      }
      asked.current = true;
      login({ loginMethods: ["email", "passkey"] });
    },
    signOut: () => {
      dispatch({ type: "SIGN_OUT" });
      setBalance({ status: "loading" });
      void logout();
    },
    fundWallet: async () => {
      if (!address) return;
      dispatch({ type: "FUND" });
      try {
        await fund(TESTNET, address);
        dispatch({ type: "FUNDED" });
        refreshBalance();
      } catch (failure) {
        dispatch({ type: "FAILED", error: plainError(failure) });
      }
    },
    refreshBalance,
    retry: () => dispatch({ type: "RETRY" }),
  };
  return <PrivyWalletContext.Provider value={value}>{children}</PrivyWalletContext.Provider>;
}

/** Mounts Privy for the pages that offer the email or passkey wallet. Without an App ID it renders only its children. */
export function PrivyWalletProvider({ children }: { children: ReactNode }) {
  if (!APP_ID) return children;
  return (
    <PrivyProvider
      appId={APP_ID}
      config={{
        loginMethods: ["email", "passkey"],
        appearance: { theme: "light", accentColor: "#07705C" },
        embeddedWallets: { ethereum: { createOnLogin: "off" }, solana: { createOnLogin: "off" } },
      }}
    >
      <WalletState>{children}</WalletState>
    </PrivyProvider>
  );
}
