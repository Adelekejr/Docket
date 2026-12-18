import { describe, expect, it } from "vitest";
import { PRIVY_INITIAL, privyReducer, type PrivyEvent, type PrivyState, type PrivyStatus } from "../src/flows/privy.ts";

const G = "GDJC2NRJBJJFAFWER4JOC4665S5D3CTXGUNY3NA4NHQZGBKUC6FDPRML";
const STATUSES: PrivyStatus[] = ["SignedOut", "SigningIn", "CreatingWallet", "Ready", "Funding", "Signing", "Declined", "Error"];
const EVENTS: PrivyEvent[] = [
  { type: "SIGN_IN" },
  { type: "LOGGED_IN", address: G },
  { type: "NEEDS_WALLET" },
  { type: "WALLET_CREATED", address: G },
  { type: "CANCELLED" },
  { type: "RESTORED", address: G },
  { type: "FUND" },
  { type: "FUNDED" },
  { type: "SIGN_REQUESTED" },
  { type: "SIGNED" },
  { type: "DECLINED" },
  { type: "FAILED", error: "Privy did not answer" },
  { type: "RETRY" },
  { type: "SIGN_OUT" },
];

/** docs/APP-STATES.md "Email or passkey wallet (Privy)", rows 1 to 14. Error is tested with a known address. */
const ALLOWED: Record<string, PrivyStatus> = {
  "SignedOut SIGN_IN": "SigningIn",
  "SigningIn LOGGED_IN": "Ready",
  "SigningIn NEEDS_WALLET": "CreatingWallet",
  "CreatingWallet WALLET_CREATED": "Ready",
  "SigningIn CANCELLED": "SignedOut",
  "SignedOut RESTORED": "Ready",
  "Ready FUND": "Funding",
  "Declined FUND": "Funding",
  "Funding FUNDED": "Ready",
  "Ready SIGN_REQUESTED": "Signing",
  "Declined SIGN_REQUESTED": "Signing",
  "Signing SIGNED": "Ready",
  "Signing DECLINED": "Declined",
  "SigningIn FAILED": "Error",
  "CreatingWallet FAILED": "Error",
  "Funding FAILED": "Error",
  "Signing FAILED": "Error",
  "Error RETRY": "Ready",
  ...Object.fromEntries(STATUSES.map((s) => [`${s} SIGN_OUT`, "SignedOut"])),
};

const WITH_ADDRESS = new Set<PrivyStatus>(["Ready", "Funding", "Signing", "Declined", "Error"]);
const at = (status: PrivyStatus): PrivyState => ({ ...PRIVY_INITIAL, status, address: WITH_ADDRESS.has(status) ? G : null });

describe("privy wallet: every state by every event", () => {
  for (const status of STATUSES) {
    for (const event of EVENTS) {
      const key = `${status} ${event.type}`;
      const want = ALLOWED[key];
      it(want ? `${key} -> ${want}` : `${key} is rejected`, () => {
        const before = at(status);
        const after = privyReducer(before, event);
        if (want) expect(after.status).toBe(want);
        else expect(after).toBe(before);
      });
    }
  }

  it("lists all 14 rows (rows 7, 9 and 12 cover several states, row 14 every state)", () => {
    expect(Object.keys(ALLOWED).length).toBe(18 + STATUSES.length);
  });
});

describe("privy wallet: data carried along", () => {
  it("keeps the wallet address from sign-in or creation", () => {
    const signingIn = privyReducer(PRIVY_INITIAL, { type: "SIGN_IN" });
    expect(privyReducer(signingIn, { type: "LOGGED_IN", address: G }).address).toBe(G);
    const creating = privyReducer(signingIn, { type: "NEEDS_WALLET" });
    expect(creating.address).toBeNull();
    expect(privyReducer(creating, { type: "WALLET_CREATED", address: G }).address).toBe(G);
  });

  it("restores a known address and keeps it through funding and signing", () => {
    let s = privyReducer(PRIVY_INITIAL, { type: "RESTORED", address: G });
    s = privyReducer(s, { type: "FUND" });
    s = privyReducer(s, { type: "FUNDED" });
    s = privyReducer(s, { type: "SIGN_REQUESTED" });
    s = privyReducer(s, { type: "SIGNED" });
    expect(s).toEqual({ status: "Ready", address: G, error: null });
  });

  it("says a declined signature sent nothing, and clears it on the next request", () => {
    const declined = privyReducer(at("Signing"), { type: "DECLINED" });
    expect(declined.error).toBe("The signature was declined. Nothing was sent.");
    expect(privyReducer(declined, { type: "SIGN_REQUESTED" }).error).toBeNull();
  });

  it("keeps the error message, and RETRY without a wallet goes back to signed out", () => {
    const failed = privyReducer(privyReducer(PRIVY_INITIAL, { type: "SIGN_IN" }), { type: "FAILED", error: "No code" });
    expect(failed).toEqual({ status: "Error", address: null, error: "No code" });
    expect(privyReducer(failed, { type: "RETRY" })).toEqual(PRIVY_INITIAL);
    const withWallet = privyReducer(at("Funding"), { type: "FAILED", error: "Friendbot is busy" });
    expect(privyReducer(withWallet, { type: "RETRY" })).toEqual({ status: "Ready", address: G, error: null });
  });

  it("forgets the address on sign out", () => {
    expect(privyReducer(at("Ready"), { type: "SIGN_OUT" })).toEqual(PRIVY_INITIAL);
  });
});
