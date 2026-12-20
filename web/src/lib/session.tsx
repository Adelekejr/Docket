"use client";

import { Keypair } from "@stellar/stellar-sdk";
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { TESTNET } from "@docket/client/config";
import { DocketContract, type Booking, type Invoice } from "@docket/client/contract";
import type { Stray } from "@docket/client/keeper/reducer";
import { JUDGE_INITIAL, judgeReducer, type JudgeState } from "@docket/client/flows/judge";
import { LOOKUP_INITIAL, lookupReducer, type LookupState } from "@docket/client/flows/lookup";
import { WALLET_INITIAL, walletReducer, type WalletState } from "@docket/client/flows/wallet";
import { fund } from "@docket/client/friendbot";
import { rpcPorts } from "@docket/client/keeper/ports";
import { INITIAL as KEEPER_INITIAL, type KeeperState } from "@docket/client/keeper/reducer";
import { KeeperRunner } from "@docket/client/keeper/runner";
import { deployInstance } from "@docket/client/sandbox";
import { keypairSigner, rpcServer, type Signer } from "@docket/client/tx";
import { plainError } from "./errors";
import { connectWallet, detectWallet, freighterSigner } from "./freighter";
import { fundOnTestnet } from "./fundAccount";
import { openStrays as openOf } from "./invoices";
import { forgetContract, lookUpContract, readReturned, readSaved, saveContract, saveReturned } from "./merchantStore";
import { usePrivyWallet } from "./privyContext";
import { singleFlight } from "./singleFlight";
import { useWalletWatch } from "./walletWatch";

/** The merchant this dashboard acts for: a Judge Mode throwaway key, a Freighter account or an email or passkey wallet. */
export interface Merchant {
  kind: "judge" | "freighter" | "privy";
  publicKey: string;
  contractId: string;
  deployLedger: number;
  signer: Signer;
}

/** An invoice as the dashboard holds it: read from the chain, or unreadable (never a guessed state). */
export type Row =
  | { id: bigint; ok: true; invoice: Invoice; bookings: Booking[] }
  | { id: bigint; ok: false; error: string };

type Load = { status: "loading" } | { status: "error"; error: string } | { status: "ready"; rows: Row[]; unaccounted: bigint };

interface ActionState {
  key: string;
  status: "pending" | "done" | "error";
  hash?: string;
  error?: string;
}

interface Session {
  judge: JudgeState;
  wallet: WalletState;
  merchant: Merchant | null;
  contract: DocketContract | null;
  keeper: KeeperState;
  load: Load;
  action: ActionState | null;
  needsContract: boolean;
  lookup: LookupState;
  /** Strays returned from this browser, by stray key, with the return transaction's hash. */
  returned: Record<string, string>;
  /** Strays that still need a decision: not returned and still returnable. These are the ones counted. */
  openStrays: Stray[];
  /** Records a successful return_stray so that stray stops counting. */
  markReturned(key: string, hash: string): void;
  startJudge(): void;
  retryJudge(): void;
  connectFreighter(): void;
  /** Funds the connected Freighter account from Friendbot; null when the account is not a Freighter one. */
  fundFreighter: (() => void) | null;
  deployContract(): Promise<void>;
  useExistingContract(contractId: string): Promise<void>;
  chooseOtherContract(): void;
  signOut(): void;
  reload(): void;
  bookNow(): void;
  retryKeeper(): void;
  rescanKeeper(): void;
  run(key: string, call: (contract: DocketContract, signer: Signer) => Promise<{ hash: string }>): Promise<string | null>;
}

const SessionContext = createContext<Session | null>(null);

const JUDGE_KEY = "docket:judge:testnet";

/** The merchant's own account: a signed-in email or passkey wallet first, else a connected Freighter. */
interface Account {
  kind: "freighter" | "privy";
  address: string;
  signer: Signer;
}

interface StoredJudge {
  secret: string;
  contractId: string;
  deployLedger: number;
}

function readJson<T>(storage: Storage, key: string): T | null {
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}


/** Reads every invoice with bounded parallel requests. One failed read marks that row unreadable. */
async function readAll(contract: DocketContract): Promise<{ rows: Row[]; unaccounted: bigint }> {
  const [count, unaccounted] = await Promise.all([contract.invoiceCount(), contract.unaccounted()]);
  const ids = Array.from({ length: Number(count) }, (_, i) => count - BigInt(i));
  const rows: Row[] = new Array(ids.length);
  let next = 0;
  const worker = async () => {
    while (next < ids.length) {
      const i = next++;
      const id = ids[i]!;
      try {
        const [invoice, bookings] = await Promise.all([contract.invoice(id), contract.bookings(id)]);
        rows[i] = { id, ok: true, invoice, bookings };
      } catch (failure) {
        rows[i] = { id, ok: false, error: plainError(failure) };
      }
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  return { rows, unaccounted };
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [judge, judgeDispatch] = useReducer(judgeReducer, JUDGE_INITIAL);
  const [wallet, walletDispatch] = useReducer(walletReducer, WALLET_INITIAL);
  const [merchant, setMerchant] = useState<Merchant | null>(null);
  const [keeper, setKeeper] = useState<KeeperState>(KEEPER_INITIAL);
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [action, setAction] = useState<ActionState | null>(null);
  const [needsContract, setNeedsContract] = useState(false);
  const [lookup, lookupDispatch] = useReducer(lookupReducer, LOOKUP_INITIAL);
  const [returned, setReturned] = useState<Record<string, string>>({});
  const runner = useRef<KeeperRunner | null>(null);
  // One pending call per action key: a double click on Create invoice cannot send two transactions.
  const flights = useRef(singleFlight());
  const judgeKey = useRef<Keypair | null>(null);

  const privy = usePrivyWallet();
  const privyAddress = privy?.state.address ?? null;
  const privySigner = privy?.signer ?? null;
  const account = useMemo<Account | null>(() => {
    if (privyAddress && privySigner) return { kind: "privy", address: privyAddress, signer: privySigner };
    if (wallet.status === "Connected" && wallet.address) return { kind: "freighter", address: wallet.address, signer: freighterSigner(wallet.address, walletDispatch) };
    return null;
  }, [privyAddress, privySigner, wallet.status, wallet.address]);

  const contract = useMemo(() => (merchant ? new DocketContract(TESTNET, merchant.contractId) : null), [merchant]);

  useEffect(() => {
    setReturned(merchant ? readReturned(localStorage, merchant.contractId) : {});
  }, [merchant]);

  const unaccounted = load.status === "ready" ? load.unaccounted : null;
  const openStrays = useMemo(() => openOf(keeper.strays, returned, unaccounted), [keeper.strays, returned, unaccounted]);

  // Restore a Judge Mode session from this tab, or look for Freighter.
  useEffect(() => {
    const stored = readJson<StoredJudge>(sessionStorage, JUDGE_KEY);
    if (stored) {
      const keypair = Keypair.fromSecret(stored.secret);
      judgeKey.current = keypair;
      judgeDispatch({ type: "START" });
      judgeDispatch({ type: "FUNDED", publicKey: keypair.publicKey() });
      judgeDispatch({ type: "DEPLOYED", contractId: stored.contractId, ledger: stored.deployLedger });
      setMerchant({ kind: "judge", publicKey: keypair.publicKey(), contractId: stored.contractId, deployLedger: stored.deployLedger, signer: keypairSigner(keypair) });
      return;
    }
    void detectWallet().then(walletDispatch);
  }, []);

  useWalletWatch(wallet.status, detectWallet, walletDispatch);

  // The merchant's own account uses the contract it deployed or attached before, if any.
  useEffect(() => {
    if (merchant?.kind === "judge") return;
    if (merchant?.kind === "privy" && merchant.publicKey !== privyAddress) {
      setMerchant(null);
      setNeedsContract(false);
      return;
    }
    if (!account || merchant?.publicKey === account.address) return;
    const saved = readSaved(localStorage, account.address);
    if (saved) {
      setMerchant({ kind: account.kind, publicKey: account.address, ...saved, signer: account.signer });
      setNeedsContract(false);
      return;
    }
    setNeedsContract(true);
    // Nothing saved in this browser: look the contract up from Testnet history, once per address.
    if (lookup.address !== account.address) {
      lookupDispatch({ type: "RESET" });
      lookupDispatch({ type: "LOOKUP", address: account.address });
    }
  }, [account, privyAddress, merchant, lookup.address]);

  const currentAccount = useRef<Account | null>(null);
  useEffect(() => {
    currentAccount.current = account;
  }, [account]);

  // Read-only and bounded (client/src/ownContract.ts). It never deploys or pays; any failure leaves deploy or paste.
  useEffect(() => {
    if (lookup.status !== "Looking" || !lookup.address) return;
    const address = lookup.address;
    let live = true;
    lookUpContract(localStorage, address).then(
      (found) => {
        if (!live) return;
        const owner = currentAccount.current;
        if (found && owner?.address === address) {
          setNeedsContract(false);
          setMerchant((now) => now ?? { kind: owner.kind, publicKey: address, ...found, signer: owner.signer });
          lookupDispatch({ type: "FOUND", contractId: found.contractId });
        } else lookupDispatch({ type: found ? "RESET" : "NONE" });
      },
      () => live && lookupDispatch({ type: "FAILED" }),
    );
    return () => {
      live = false;
    };
  }, [lookup.status, lookup.address]);

  const refresh = useCallback(async () => {
    if (!contract) return;
    try {
      setLoad({ status: "ready", ...(await readAll(contract)) });
    } catch (failure) {
      setLoad({ status: "error", error: plainError(failure) });
    }
  }, [contract]);

  // The keeper runs while the dashboard is open; Judge Mode books on its own.
  useEffect(() => {
    if (!contract || !merchant) return;
    setLoad({ status: "loading" });
    void refresh();
    const keeperRunner = new KeeperRunner(rpcPorts(contract, merchant.signer, merchant.deployLedger), {
      autoBook: merchant.kind === "judge",
      onChange: (state) => {
        setKeeper(state);
        if (state.status === "Synced") void refresh();
      },
    });
    runner.current = keeperRunner;
    void keeperRunner.start();
    const stopPolling = keeperRunner.startPolling();
    return () => {
      stopPolling();
      keeperRunner.stop();
      runner.current = null;
    };
  }, [contract, merchant, refresh]);

  const startJudge = useCallback(async () => {
    judgeDispatch({ type: "START" });
    try {
      const keypair = Keypair.random();
      await fund(TESTNET, keypair.publicKey());
      judgeDispatch({ type: "FUNDED", publicKey: keypair.publicKey() });
      const signer = keypairSigner(keypair);
      const deployed = await deployInstance(TESTNET, signer);
      judgeKey.current = keypair;
      sessionStorage.setItem(JUDGE_KEY, JSON.stringify({ secret: keypair.secret(), contractId: deployed.result, deployLedger: deployed.ledger }));
      judgeDispatch({ type: "DEPLOYED", contractId: deployed.result, ledger: deployed.ledger });
      setMerchant({ kind: "judge", publicKey: keypair.publicKey(), contractId: deployed.result, deployLedger: deployed.ledger, signer });
    } catch (failure) {
      judgeDispatch({ type: "FAILED", error: plainError(failure) });
    }
  }, []);

  const attach = useCallback((owner: Account, contractId: string, deployLedger: number) => {
    saveContract(localStorage, owner.address, { contractId, deployLedger });
    setNeedsContract(false);
    setMerchant({ kind: owner.kind, publicKey: owner.address, contractId, deployLedger, signer: owner.signer });
  }, []);

  const deployContract = useCallback(async () => {
    if (!account) return;
    setAction({ key: "deploy", status: "pending" });
    try {
      const deployed = await deployInstance(TESTNET, account.signer);
      attach(account, deployed.result, deployed.ledger);
      setAction({ key: "deploy", status: "done", hash: deployed.hash });
    } catch (failure) {
      setAction({ key: "deploy", status: "error", error: plainError(failure) });
      if (account.kind === "freighter") void detectWallet().then(walletDispatch);
    }
  }, [account, attach]);

  const fundFreighter = useCallback(async (address: string) => {
    setAction({ key: "fund", status: "pending" });
    try {
      await fundOnTestnet(address);
      setAction({ key: "fund", status: "done" });
    } catch (failure) {
      setAction({ key: "fund", status: "error", error: plainError(failure) });
    }
  }, []);

  const useExistingContract = useCallback(
    async (contractId: string) => {
      if (!account) return;
      setAction({ key: "attach", status: "pending" });
      try {
        const info = await new DocketContract(TESTNET, contractId).info();
        if (info.merchant !== account.address) throw new Error("That contract belongs to a different merchant account.");
        if (!TESTNET.knownWasmHashes.includes(info.wasmHash)) throw new Error("That contract does not run a known Docket build.");
        // Without its deploy ledger the keeper starts from the oldest ledger RPC still keeps.
        const { oldestLedger } = await rpcServer(TESTNET).getHealth();
        attach(account, contractId, oldestLedger);
        setAction({ key: "attach", status: "done" });
      } catch (failure) {
        setAction({ key: "attach", status: "error", error: plainError(failure) });
      }
    },
    [account, attach],
  );

  const run = useCallback<Session["run"]>(
    async (key, call) => {
      if (!contract || !merchant) return null;
      return flights.current.run(
        key,
        async () => {
          setAction({ key, status: "pending" });
          try {
            const { hash } = await call(contract, merchant.signer);
            setAction({ key, status: "done", hash });
            await refresh();
            return hash;
          } catch (failure) {
            setAction({ key, status: "error", error: plainError(failure) });
            if (merchant.kind === "freighter") void detectWallet().then(walletDispatch);
            return null;
          }
        },
        null,
      );
    },
    [contract, merchant, refresh],
  );

  const value: Session = {
    judge,
    wallet,
    merchant,
    contract,
    keeper,
    load,
    action,
    needsContract,
    lookup,
    returned,
    openStrays,
    markReturned: (key, hash) => {
      if (merchant) setReturned(saveReturned(localStorage, merchant.contractId, key, hash));
    },
    startJudge: () => void startJudge(),
    retryJudge: () => {
      judgeDispatch({ type: "RESET" });
      void startJudge();
    },
    connectFreighter: () => void connectWallet().then(walletDispatch),
    fundFreighter: account?.kind === "freighter" ? () => void fundFreighter(account.address) : null,
    deployContract,
    useExistingContract,
    chooseOtherContract: () => {
      if (!merchant || merchant.kind === "judge") return;
      forgetContract(localStorage, merchant.publicKey);
      lookupDispatch({ type: "CHOOSE_OTHER" });
      setMerchant(null);
      setKeeper(KEEPER_INITIAL);
      setLoad({ status: "loading" });
      setNeedsContract(true);
    },
    signOut: () => {
      if (merchant?.kind === "privy") privy?.signOut();
      sessionStorage.removeItem(JUDGE_KEY);
      judgeKey.current = null;
      judgeDispatch({ type: "RESET" });
      setMerchant(null);
      setKeeper(KEEPER_INITIAL);
      setLoad({ status: "loading" });
      void detectWallet().then(walletDispatch);
    },
    reload: () => {
      void refresh();
      void runner.current?.tick();
    },
    bookNow: () => void runner.current?.bookPending().finally(() => {
      if (merchant?.kind === "freighter") void detectWallet().then(walletDispatch);
    }),
    retryKeeper: () => void runner.current?.retry(),
    rescanKeeper: () => void runner.current?.rescan(),
    run,
  };
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession outside SessionProvider");
  return session;
}
