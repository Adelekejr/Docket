/** Freighter connection state machine, docs/APP-STATES.md "Wallet connection". */
export type WalletStatus =
  | "Detecting"
  | "NoWallet"
  | "Locked"
  | "WrongNetwork"
  | "Connected"
  | "Signing"
  | "Declined"
  | "Error";

export interface WalletState {
  status: WalletStatus;
  address: string | null;
  error: string | null;
}

export type WalletEvent =
  | { type: "NO_EXTENSION" }
  | { type: "LOCKED" }
  | { type: "WRONG_NETWORK" }
  | { type: "READY"; address: string }
  | { type: "SIGN_REQUESTED" }
  | { type: "SIGNED" }
  | { type: "DECLINED" }
  | { type: "FAILED"; error: string };

export const WALLET_INITIAL: WalletState = { status: "Detecting", address: null, error: null };

const CHECKS: Record<string, WalletStatus> = {
  NO_EXTENSION: "NoWallet",
  LOCKED: "Locked",
  WRONG_NETWORK: "WrongNetwork",
};

export function walletReducer(state: WalletState, event: WalletEvent): WalletState {
  const signing = state.status === "Signing";
  switch (event.type) {
    case "NO_EXTENSION":
    case "LOCKED":
    case "WRONG_NETWORK":
      return signing ? state : { status: CHECKS[event.type]!, address: null, error: null };
    case "READY":
      return signing ? state : { status: "Connected", address: event.address, error: null };
    case "SIGN_REQUESTED":
      return state.status === "Connected" ? { ...state, status: "Signing", error: null } : state;
    case "SIGNED":
      return signing ? { ...state, status: "Connected" } : state;
    case "DECLINED":
      return signing ? { ...state, status: "Declined", error: "You declined the signature. Nothing was sent." } : state;
    case "FAILED":
      return state.status === "Error" ? state : { ...state, status: "Error", error: event.error };
  }
}
