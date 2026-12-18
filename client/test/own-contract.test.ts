import { Keypair } from "@stellar/stellar-sdk";
import { describe, expect, it, vi } from "vitest";
import { TESTNET } from "../src/config.ts";
import { createdContractId, deployedBy, findOwnContract, LOOKUP_LIMITS, type HorizonOperation, type LookupReads } from "../src/ownContract.ts";

const MERCHANT = "GC7YH63JO3O4FIYVPXVLMHCUYMHDKASUG2LCYXJWT7RAVL7BW7XRH2AT";
const DEMO = "CAU577DGR6ZQHFZEGKMOQWKDIROWYEU7HAO7MAH5KKONCJSKLTP5SJWF";
const WASM = TESTNET.knownWasmHashes[0]!;

/**
 * Real Horizon record, fetched read-only on 18 Dec 2026 from
 * /accounts/GC7Y…H2AT/operations?order=desc&limit=200 (trimmed to the fields Docket reads; links dropped).
 * The record carries the deployer (`address`) and `salt` but not the new contract ID, and
 * /transactions/e6c179be… no longer returns `result_meta_xdr`. RPC getTransaction for the same hash
 * (inside its ~7-day window on that day) returned the contract address CAU577…SJWF as `returnValue`.
 */
const DEMO_DEPLOY: HorizonOperation & Record<string, unknown> = {
  id: "26882110111375361",
  transaction_successful: true,
  source_account: MERCHANT,
  type: "invoke_host_function",
  type_i: 24,
  created_at: "2026-12-15T07:09:08Z",
  transaction_hash: "e6c179beeaeda8e73268337fe960116ecdda467bd52f586473eda0c76e97b4bb",
  function: "HostFunctionTypeHostFunctionTypeCreateContractV2",
  parameters: [
    { value: "AAAAEgAAAAAAAAAAv4P7aXbdwqMVfeq2HFTDDjUCVDaWLF02n+IKr+G37xM=", type: "Address" },
    { value: "AAAAEgAAAAHXkotywnA8z+r365/0701QSlWouXn8m0UOoshCtNHOYQ==", type: "Address" },
  ],
  address: MERCHANT,
  salt: "32782455475298252369184469463516322332839172805699868293177007015859403657223",
  asset_balance_changes: null,
};

const INVOKE: HorizonOperation = { type: "invoke_host_function", function: "HostFunctionTypeHostFunctionTypeInvokeContract", address: "", salt: "", transaction_successful: true, transaction_hash: "9730ed99".padEnd(64, "0") };

const deploy = (deployer: string, salt: string, tx: string): HorizonOperation => ({ ...DEMO_DEPLOY, address: deployer, salt, transaction_hash: tx.padEnd(64, "0") });

function reads(records: HorizonOperation[], info: Record<string, { merchant: string; wasmHash: string } | Error>, pages = 1): LookupReads & { page: ReturnType<typeof vi.fn> } {
  const page = vi.fn(async (url: string) => ({ records, next: pages > 1 ? `${url}&more` : null }));
  return {
    page,
    info: async (id) => {
      const found = info[id];
      if (!found || found instanceof Error) throw found ?? new Error("not a contract");
      return found;
    },
    ledgerOf: async () => 6258979,
  };
}

describe("finding a merchant's existing contract", () => {
  it("derives the demo contract ID from the real Horizon record's deployer and salt", () => {
    expect(createdContractId(TESTNET.passphrase, MERCHANT, DEMO_DEPLOY.salt!)).toBe(DEMO);
    expect(deployedBy(TESTNET, MERCHANT, [INVOKE, DEMO_DEPLOY])).toEqual([{ contractId: DEMO, txHash: DEMO_DEPLOY.transaction_hash }]);
  });

  it("finds the contract when this browser has nothing saved, and returns its deploy ledger", async () => {
    const r = reads([INVOKE, DEMO_DEPLOY], { [DEMO]: { merchant: MERCHANT, wasmHash: WASM } });
    expect(await findOwnContract(TESTNET, MERCHANT, r)).toEqual({ contractId: DEMO, deployLedger: 6258979 });
  });

  it("opens the most recent match when there are several", async () => {
    const newer = deploy(MERCHANT, "7", "aa");
    const newerId = createdContractId(TESTNET.passphrase, MERCHANT, "7");
    const r = reads([newer, DEMO_DEPLOY], { [newerId]: { merchant: MERCHANT, wasmHash: WASM }, [DEMO]: { merchant: MERCHANT, wasmHash: WASM } });
    expect((await findOwnContract(TESTNET, MERCHANT, r))?.contractId).toBe(newerId);
  });

  it("does not pick a contract someone else deployed, even if it names this wallet as merchant", async () => {
    const other = Keypair.random().publicKey();
    const theirs = deploy(other, "9", "bb");
    const theirsId = createdContractId(TESTNET.passphrase, other, "9");
    const r = reads([theirs], { [theirsId]: { merchant: MERCHANT, wasmHash: WASM } });
    expect(await findOwnContract(TESTNET, MERCHANT, r)).toBeNull();
  });

  it("does not pick a contract with a wrong wasm hash", async () => {
    const r = reads([DEMO_DEPLOY], { [DEMO]: { merchant: MERCHANT, wasmHash: "00".repeat(32) } });
    expect(await findOwnContract(TESTNET, MERCHANT, r)).toBeNull();
  });

  it("does not pick a contract this wallet deployed for a different merchant", async () => {
    const r = reads([DEMO_DEPLOY], { [DEMO]: { merchant: Keypair.random().publicKey(), wasmHash: WASM } });
    expect(await findOwnContract(TESTNET, MERCHANT, r)).toBeNull();
  });

  it("ignores failed transactions", async () => {
    const r = reads([{ ...DEMO_DEPLOY, transaction_successful: false }], { [DEMO]: { merchant: MERCHANT, wasmHash: WASM } });
    expect(await findOwnContract(TESTNET, MERCHANT, r)).toBeNull();
  });

  it("returns nothing for an account with no history (Horizon 404)", async () => {
    const r: LookupReads = { page: async () => null, info: async () => ({ merchant: MERCHANT, wasmHash: WASM }), ledgerOf: async () => 1 };
    expect(await findOwnContract(TESTNET, MERCHANT, r)).toBeNull();
  });

  it("fails, never guesses, when Horizon errors", async () => {
    const r: LookupReads = { page: async () => Promise.reject(new Error("Horizon answered 503")), info: async () => ({ merchant: MERCHANT, wasmHash: WASM }), ledgerOf: async () => 1 };
    await expect(findOwnContract(TESTNET, MERCHANT, r)).rejects.toThrow("503");
  });

  it("fails when a candidate cannot be read and nothing else matched", async () => {
    const r = reads([DEMO_DEPLOY], { [DEMO]: new Error("RPC answered 429") });
    await expect(findOwnContract(TESTNET, MERCHANT, r)).rejects.toThrow();
  });

  it("stops after the page limit", async () => {
    const full = Array.from({ length: LOOKUP_LIMITS.perPage }, () => INVOKE);
    const r = reads(full, {}, 99);
    expect(await findOwnContract(TESTNET, MERCHANT, r)).toBeNull();
    expect(r.page).toHaveBeenCalledTimes(LOOKUP_LIMITS.pages);
  });

  it("gives up after the time limit", async () => {
    const r: LookupReads = { page: () => new Promise(() => undefined), info: async () => ({ merchant: MERCHANT, wasmHash: WASM }), ledgerOf: async () => 1 };
    await expect(findOwnContract(TESTNET, MERCHANT, r, { ...LOOKUP_LIMITS, timeoutMs: 20 })).rejects.toThrow("too long");
  });
});
