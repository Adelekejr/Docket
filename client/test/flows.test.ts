import { describe, expect, it } from "vitest";
import { WALK_INITIAL, walkReducer, type WalkEvent, type WalkStatus } from "../src/flows/walkthrough.ts";
import { JUDGE_INITIAL, judgeReducer, type JudgeEvent, type JudgeStatus } from "../src/flows/judge.ts";
import { PAY_INITIAL, payReducer, type PayEvent, type PayStatus } from "../src/flows/pay.ts";
import { WALLET_INITIAL, walletReducer, type WalletEvent, type WalletStatus } from "../src/flows/wallet.ts";

/** Runs every (state, event) pair: allowed pairs land on the table's state, others return the same object. */
function matrix<S extends { status: string }, E extends { type: string }>(
  name: string,
  statuses: string[],
  events: E[],
  allowed: Record<string, string>,
  at: (status: string) => S,
  reduce: (s: S, e: E) => S,
) {
  describe(`${name}: every state by every event`, () => {
    for (const status of statuses) {
      for (const event of events) {
        const key = `${status} ${event.type}`;
        const want = allowed[key];
        it(want ? `${key} -> ${want}` : `${key} is rejected`, () => {
          const before = at(status);
          const after = reduce(before, event);
          if (want) expect(after.status).toBe(want);
          else expect(after).toBe(before);
        });
      }
    }
  });
}

const W_STATUSES: WalletStatus[] = ["Detecting", "NoWallet", "Locked", "WrongNetwork", "Connected", "Signing", "Declined", "Error"];
const W_EVENTS: WalletEvent[] = [
  { type: "NO_EXTENSION" },
  { type: "LOCKED" },
  { type: "WRONG_NETWORK" },
  { type: "READY", address: "GABC" },
  { type: "SIGN_REQUESTED" },
  { type: "SIGNED" },
  { type: "DECLINED" },
  { type: "FAILED", error: "boom" },
];
const notSigning = W_STATUSES.filter((s) => s !== "Signing");
const W_ALLOWED: Record<string, string> = {
  ...Object.fromEntries(notSigning.map((s) => [`${s} NO_EXTENSION`, "NoWallet"])),
  ...Object.fromEntries(notSigning.map((s) => [`${s} LOCKED`, "Locked"])),
  ...Object.fromEntries(notSigning.map((s) => [`${s} WRONG_NETWORK`, "WrongNetwork"])),
  ...Object.fromEntries(notSigning.map((s) => [`${s} READY`, "Connected"])),
  "Connected SIGN_REQUESTED": "Signing",
  "Signing SIGNED": "Connected",
  "Signing DECLINED": "Declined",
  "Signing FAILED": "Error",
  ...Object.fromEntries(notSigning.filter((s) => s !== "Error").map((s) => [`${s} FAILED`, "Error"])),
};
matrix("wallet", W_STATUSES, W_EVENTS, W_ALLOWED, (status) => ({ ...WALLET_INITIAL, status: status as WalletStatus, address: "GABC" }), walletReducer);

const J_STATUSES: JudgeStatus[] = ["Idle", "Funding", "Deploying", "Ready", "Error"];
const J_EVENTS: JudgeEvent[] = [
  { type: "START" },
  { type: "FUNDED", publicKey: "GABC" },
  { type: "DEPLOYED", contractId: "CABC", ledger: 7 },
  { type: "FAILED", error: "Friendbot is busy" },
  { type: "RETRY" },
  { type: "RESET" },
];
const J_ALLOWED: Record<string, string> = {
  "Idle START": "Funding",
  "Funding FUNDED": "Deploying",
  "Deploying DEPLOYED": "Ready",
  "Funding FAILED": "Error",
  "Deploying FAILED": "Error",
  "Error RETRY": "Funding",
  ...Object.fromEntries(J_STATUSES.map((s) => [`${s} RESET`, "Idle"])),
};
matrix("judge", J_STATUSES, J_EVENTS, J_ALLOWED, (status) => ({ ...JUDGE_INITIAL, status: status as JudgeStatus }), judgeReducer);

const P_STATUSES: PayStatus[] = ["Idle", "Funding", "Signing", "Submitting", "Confirmed", "Failed"];
const P_EVENTS: PayEvent[] = [
  { type: "PAY_WITH_TESTNET", amount: 5n },
  { type: "PAY_WITH_FREIGHTER", amount: 5n },
  { type: "PAY_WITH_PRIVY", amount: 5n },
  { type: "FUNDED" },
  { type: "SIGNED" },
  { type: "CONFIRMED", hash: "ab", ledger: 9 },
  { type: "FAILED", error: "RPC down" },
  { type: "DECLINED" },
  { type: "RETRY" },
  { type: "RESET" },
];
const P_ALLOWED: Record<string, string> = {
  "Idle PAY_WITH_TESTNET": "Funding",
  "Idle PAY_WITH_FREIGHTER": "Signing",
  "Idle PAY_WITH_PRIVY": "Signing",
  "Funding FUNDED": "Signing",
  "Signing SIGNED": "Submitting",
  "Submitting CONFIRMED": "Confirmed",
  "Funding FAILED": "Failed",
  "Signing FAILED": "Failed",
  "Submitting FAILED": "Failed",
  "Signing DECLINED": "Failed",
  "Failed RETRY": "Idle",
  "Confirmed RESET": "Idle",
};
matrix("pay", P_STATUSES, P_EVENTS, P_ALLOWED, (status) => ({ ...PAY_INITIAL, status: status as PayStatus }), payReducer);

const K_STATUSES: WalkStatus[] = ["Idle", "Running", "Done", "Failed"];
const ONE_RESULT = { note: "Created INV-0001", txs: [{ label: "create_invoice", hash: "ab" }] };
const K_EVENTS: WalkEvent[] = [
  { type: "RUN", scenario: "exact", steps: 2 },
  { type: "STEP_OK", result: ONE_RESULT },
  { type: "STEP_FAILED", error: "Friendbot is busy" },
  { type: "RETRY" },
  { type: "RESET" },
];
const K_ALLOWED: Record<string, string> = {
  "Idle RUN": "Running",
  "Done RUN": "Running",
  "Failed RUN": "Running",
  "Running STEP_OK": "Running",
  "Running STEP_FAILED": "Failed",
  "Failed RETRY": "Running",
  ...Object.fromEntries(K_STATUSES.map((s) => [`${s} RESET`, "Idle"])),
};
matrix("walkthrough", K_STATUSES, K_EVENTS, K_ALLOWED, (status) => ({ ...WALK_INITIAL, status: status as WalkStatus, steps: 2 }), walkReducer);

describe("walkthrough data", () => {
  it("moves through every step, keeps results across a retry, and ends Done", () => {
    let s = walkReducer(WALK_INITIAL, { type: "RUN", scenario: "short", steps: 2 });
    s = walkReducer(s, { type: "STEP_OK", result: ONE_RESULT });
    expect(s).toMatchObject({ status: "Running", step: 1 });
    s = walkReducer(s, { type: "STEP_FAILED", error: "rate limited" });
    expect(s).toMatchObject({ status: "Failed", step: 1, error: "rate limited" });
    s = walkReducer(s, { type: "RETRY" });
    expect(s).toMatchObject({ status: "Running", step: 1, error: null, results: [ONE_RESULT] });
    s = walkReducer(s, { type: "STEP_OK", result: ONE_RESULT });
    expect(s).toMatchObject({ status: "Done", step: 2 });
    expect(s.results).toHaveLength(2);
  });

  it("starts a new run from scratch", () => {
    const done = { ...WALK_INITIAL, status: "Done" as const, scenario: "exact", steps: 1, step: 1, results: [ONE_RESULT] };
    expect(walkReducer(done, { type: "RUN", scenario: "overpay", steps: 3 })).toEqual({ ...WALK_INITIAL, status: "Running", scenario: "overpay", steps: 3 });
  });
});

describe("walkthrough keeps every finished scenario", () => {
  const finish = (s: ReturnType<typeof walkReducer>, scenario: string, steps: number) => {
    let next = walkReducer(s, { type: "RUN", scenario, steps });
    for (let i = 0; i < steps; i += 1) next = walkReducer(next, { type: "STEP_OK", result: ONE_RESULT });
    return next;
  };

  it("after running all five scenarios, all five are marked done", () => {
    let s = WALK_INITIAL;
    for (const [id, steps] of [["exact", 3], ["short", 3], ["overpay", 3], ["waddress", 3], ["stray", 2]] as const) s = finish(s, id, steps);
    expect(Object.keys(s.finished).sort()).toEqual(["exact", "overpay", "short", "stray", "waddress"]);
    expect(s.finished.stray).toHaveLength(2);
  });

  it("starting another scenario does not clear earlier ones, and a failed rerun keeps the earlier tick", () => {
    let s = finish(WALK_INITIAL, "exact", 2);
    s = walkReducer(s, { type: "RUN", scenario: "short", steps: 2 });
    expect(s).toMatchObject({ status: "Running", scenario: "short", results: [] });
    expect(Object.keys(s.finished)).toEqual(["exact"]);
    s = walkReducer(walkReducer(s, { type: "STEP_OK", result: ONE_RESULT }), { type: "STEP_FAILED", error: "rate limited" });
    expect(Object.keys(s.finished)).toEqual(["exact"]);
    // RESET (a new session) is the only thing that clears them.
    s = walkReducer(s, { type: "RESET" });
    expect(s.finished).toEqual({});
  });

  it("running a finished scenario again keeps its tick while it runs and fails", () => {
    let s = finish(WALK_INITIAL, "exact", 2);
    s = walkReducer(s, { type: "RUN", scenario: "exact", steps: 2 });
    s = walkReducer(s, { type: "STEP_FAILED", error: "Friendbot is busy" });
    expect(s.finished.exact).toHaveLength(2);
  });
});

describe("state data", () => {
  it("wallet keeps the address while signing and drops it when the check fails", () => {
    let s = walletReducer(WALLET_INITIAL, { type: "READY", address: "GABC" });
    s = walletReducer(s, { type: "SIGN_REQUESTED" });
    expect(s.address).toBe("GABC");
    s = walletReducer(walletReducer(s, { type: "SIGNED" }), { type: "LOCKED" });
    expect(s).toEqual({ status: "Locked", address: null, error: null });
  });

  it("judge carries the funded key and deployed contract to Ready", () => {
    let s = judgeReducer(JUDGE_INITIAL, { type: "START" });
    s = judgeReducer(s, { type: "FUNDED", publicKey: "GABC" });
    s = judgeReducer(s, { type: "DEPLOYED", contractId: "CABC", ledger: 42 });
    expect(s).toEqual({ status: "Ready", publicKey: "GABC", contractId: "CABC", deployLedger: 42, error: null });
  });

  it("pay keeps the amount and records the hash on confirmation", () => {
    let s = payReducer(PAY_INITIAL, { type: "PAY_WITH_FREIGHTER", amount: 30n });
    s = payReducer(payReducer(s, { type: "SIGNED" }), { type: "CONFIRMED", hash: "ff", ledger: 3 });
    expect(s).toMatchObject({ status: "Confirmed", amount: 30n, hash: "ff", ledger: 3 });
    expect(payReducer(s, { type: "RESET" })).toEqual(PAY_INITIAL);
  });
});
