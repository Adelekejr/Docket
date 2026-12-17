"use client";

import { Keypair } from "@stellar/stellar-sdk";
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { TESTNET } from "@docket/client/config";
import { DocketContract, type Booking, type Invoice } from "@docket/client/contract";
import { JUDGE_INITIAL, judgeReducer, type JudgeState } from "@docket/client/flows/judge";
import { WALLET_INITIAL, walletReducer, type WalletState } from "@docket/client/flows/wallet";
import { fund } from "@docket/client/friendbot";
import { rpcPorts } from "@docket/client/keeper/ports";
import { INITIAL as KEEPER_INITIAL, type KeeperState } from "@docket/client/keeper/reducer";
import { KeeperRunner } from "@docket/client/keeper/runner";
import { deployInstance } from "@docket/client/sandbox";
import { keypairSigner, rpcServer, type Signer } from "@docket/client/tx";
import { plainError } from "./errors";
import { connectWallet, detectWallet, freighterSigner } from "./freighter";

/** The merchant this dashboard acts for: a Judge Mode throwaway key or a Freighter account. */
export interface Merchant {
  kind: "judge" | "freighter";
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
  startJudge(): void;
  retryJudge(): void;
  connectFreighter(): void;
  deployWithFreighter(): Promise<void>;
  useExistingContract(contractId: string): Promise<void>;
  signOut(): void;
  reload(): void;
  bookNow(): void;
  retryKeeper(): void;
  rescanKeeper(): void;
  run(key: string, call: (contract: DocketContract, signer: Signer) => Promise<{ hash: string }>): Promise<string | null>;
}

const SessionContext = createContext<Session | null>(null);

const JUDGE_KEY = "docket:judge:testnet";
const merchantKey = (address: string) => `docket:merchant:testnet:${address}`;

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
  const runner = useRef<KeeperRunner | null>(null);
  const judgeKey = useRef<Keypair | null>(null);

  const contract = useMemo(() => (merchant ? new DocketContract(TESTNET, merchant.contractId) : null), [merchant]);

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

  // A connected Freighter account uses the contract it deployed or attached before, if any.
  useEffect(() => {
    if (wallet.status !== "Connected" || !wallet.address || merchant?.kind === "judge") return;
    if (merchant?.publicKey === wallet.address) return;
    const saved = readJson<{ contractId: string; deployLedger: number }>(localStorage, merchantKey(wallet.address));
    if (saved) {
      setMerchant({ kind: "freighter", publicKey: wallet.address, ...saved, signer: freighterSigner(wallet.address, walletDispatch) });
      setNeedsContract(false);
    } else setNeedsContract(true);
  }, [wallet.status, wallet.address, merchant]);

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

  const attach = useCallback((address: string, contractId: string, deployLedger: number) => {
    localStorage.setItem(merchantKey(address), JSON.stringify({ contractId, deployLedger }));
    setNeedsContract(false);
    setMerchant({ kind: "freighter", publicKey: address, contractId, deployLedger, signer: freighterSigner(address, walletDispatch) });
  }, []);

  const deployWithFreighter = useCallback(async () => {
    if (!wallet.address) return;
    setAction({ key: "deploy", status: "pending" });
    try {
      const deployed = await deployInstance(TESTNET, freighterSigner(wallet.address, walletDispatch));
      attach(wallet.address, deployed.result, deployed.ledger);
      setAction({ key: "deploy", status: "done", hash: deployed.hash });
    } catch (failure) {
      setAction({ key: "deploy", status: "error", error: plainError(failure) });
      void detectWallet().then(walletDispatch);
    }
  }, [wallet.address, attach]);

  const useExistingContract = useCallback(
    async (contractId: string) => {
      if (!wallet.address) return;
      setAction({ key: "attach", status: "pending" });
      try {
        const info = await new DocketContract(TESTNET, contractId).info();
        if (info.merchant !== wallet.address) throw new Error("That contract belongs to a different merchant account.");
        if (!TESTNET.knownWasmHashes.includes(info.wasmHash)) throw new Error("That contract does not run a known Docket build.");
        // Without its deploy ledger the keeper starts from the oldest ledger RPC still keeps.
        const { oldestLedger } = await rpcServer(TESTNET).getHealth();
        attach(wallet.address, contractId, oldestLedger);
        setAction({ key: "attach", status: "done" });
      } catch (failure) {
        setAction({ key: "attach", status: "error", error: plainError(failure) });
      }
    },
    [wallet.address, attach],
  );

  const run = useCallback<Session["run"]>(
    async (key, call) => {
      if (!contract || !merchant) return null;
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
    startJudge: () => void startJudge(),
    retryJudge: () => {
      judgeDispatch({ type: "RESET" });
      void startJudge();
    },
    connectFreighter: () => void connectWallet().then(walletDispatch),
    deployWithFreighter,
    useExistingContract,
    signOut: () => {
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
