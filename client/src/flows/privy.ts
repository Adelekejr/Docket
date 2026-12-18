/** Email or passkey wallet (Privy) state machine, docs/APP-STATES.md "Email or passkey wallet (Privy)". */
export type PrivyStatus =
  | "SignedOut"
  | "SigningIn"
  | "CreatingWallet"
  | "Ready"
  | "Funding"
  | "Signing"
  | "Declined"
  | "Error";

export interface PrivyState {
  status: PrivyStatus;
  address: string | null;
  error: string | null;
}

export type PrivyEvent =
  | { type: "SIGN_IN" }
  | { type: "LOGGED_IN"; address: string }
  | { type: "NEEDS_WALLET" }
  | { type: "WALLET_CREATED"; address: string }
  | { type: "CANCELLED" }
  | { type: "RESTORED"; address: string }
  | { type: "FUND" }
  | { type: "FUNDED" }
  | { type: "SIGN_REQUESTED" }
  | { type: "SIGNED" }
  | { type: "DECLINED" }
  | { type: "FAILED"; error: string }
  | { type: "RETRY" }
  | { type: "SIGN_OUT" };

export const PRIVY_INITIAL: PrivyState = { status: "SignedOut", address: null, error: null };

const FAILS = new Set<PrivyStatus>(["SigningIn", "CreatingWallet", "Funding", "Signing"]);
const READY_LIKE = new Set<PrivyStatus>(["Ready", "Declined"]);

export function privyReducer(state: PrivyState, event: PrivyEvent): PrivyState {
  const { status } = state;
  switch (event.type) {
    case "SIGN_IN":
      return status === "SignedOut" ? { ...PRIVY_INITIAL, status: "SigningIn" } : state;
    case "LOGGED_IN":
      return status === "SigningIn" ? { status: "Ready", address: event.address, error: null } : state;
    case "NEEDS_WALLET":
      return status === "SigningIn" ? { ...state, status: "CreatingWallet" } : state;
    case "WALLET_CREATED":
      return status === "CreatingWallet" ? { status: "Ready", address: event.address, error: null } : state;
    case "CANCELLED":
      return status === "SigningIn" ? PRIVY_INITIAL : state;
    case "RESTORED":
      return status === "SignedOut" ? { status: "Ready", address: event.address, error: null } : state;
    case "FUND":
      return READY_LIKE.has(status) ? { ...state, status: "Funding", error: null } : state;
    case "FUNDED":
      return status === "Funding" ? { ...state, status: "Ready" } : state;
    case "SIGN_REQUESTED":
      return READY_LIKE.has(status) ? { ...state, status: "Signing", error: null } : state;
    case "SIGNED":
      return status === "Signing" ? { ...state, status: "Ready" } : state;
    case "DECLINED":
      return status === "Signing"
        ? { ...state, status: "Declined", error: "The signature was declined. Nothing was sent." }
        : state;
    case "FAILED":
      return FAILS.has(status) ? { ...state, status: "Error", error: event.error } : state;
    case "RETRY":
      if (status !== "Error") return state;
      return state.address ? { ...state, status: "Ready", error: null } : PRIVY_INITIAL;
    case "SIGN_OUT":
      return PRIVY_INITIAL;
  }
}
