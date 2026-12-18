/** Pay flow state machine, docs/APP-STATES.md "Pay flow". */
export type PayStatus = "Idle" | "Funding" | "Signing" | "Submitting" | "Confirmed" | "Failed";

interface PayState {
  status: PayStatus;
  amount: bigint | null;
  hash: string | null;
  ledger: number | null;
  error: string | null;
}

export type PayEvent =
  | { type: "PAY_WITH_TESTNET"; amount: bigint }
  | { type: "PAY_WITH_FREIGHTER"; amount: bigint }
  | { type: "PAY_WITH_PRIVY"; amount: bigint }
  | { type: "FUNDED" }
  | { type: "SIGNED" }
  | { type: "CONFIRMED"; hash: string; ledger: number }
  | { type: "FAILED"; error: string }
  | { type: "DECLINED" }
  | { type: "RETRY" }
  | { type: "RESET" };

export const PAY_INITIAL: PayState = { status: "Idle", amount: null, hash: null, ledger: null, error: null };

const BUSY = new Set<PayStatus>(["Funding", "Signing", "Submitting"]);

export function payReducer(state: PayState, event: PayEvent): PayState {
  switch (event.type) {
    case "PAY_WITH_TESTNET":
    case "PAY_WITH_FREIGHTER":
    case "PAY_WITH_PRIVY":
      return state.status === "Idle"
        ? { ...PAY_INITIAL, status: event.type === "PAY_WITH_TESTNET" ? "Funding" : "Signing", amount: event.amount }
        : state;
    case "FUNDED":
      return state.status === "Funding" ? { ...state, status: "Signing" } : state;
    case "SIGNED":
      return state.status === "Signing" ? { ...state, status: "Submitting" } : state;
    case "CONFIRMED":
      return state.status === "Submitting"
        ? { ...state, status: "Confirmed", hash: event.hash, ledger: event.ledger }
        : state;
    case "FAILED":
      return BUSY.has(state.status) ? { ...state, status: "Failed", error: event.error } : state;
    case "DECLINED":
      return state.status === "Signing"
        ? { ...state, status: "Failed", error: "You declined the signature. Nothing was sent." }
        : state;
    case "RETRY":
      return state.status === "Failed" ? PAY_INITIAL : state;
    case "RESET":
      return state.status === "Confirmed" ? PAY_INITIAL : state;
  }
}
