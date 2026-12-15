/** Judge Mode state machine, docs/APP-STATES.md "Judge Mode". */
export type JudgeStatus = "Idle" | "Funding" | "Deploying" | "Ready" | "Error";

export interface JudgeState {
  status: JudgeStatus;
  publicKey: string | null;
  contractId: string | null;
  deployLedger: number | null;
  error: string | null;
}

export type JudgeEvent =
  | { type: "START" }
  | { type: "FUNDED"; publicKey: string }
  | { type: "DEPLOYED"; contractId: string; ledger: number }
  | { type: "FAILED"; error: string }
  | { type: "RETRY" }
  | { type: "RESET" };

export const JUDGE_INITIAL: JudgeState = {
  status: "Idle",
  publicKey: null,
  contractId: null,
  deployLedger: null,
  error: null,
};

export function judgeReducer(state: JudgeState, event: JudgeEvent): JudgeState {
  switch (event.type) {
    case "START":
      return state.status === "Idle" ? { ...JUDGE_INITIAL, status: "Funding" } : state;
    case "FUNDED":
      return state.status === "Funding" ? { ...state, status: "Deploying", publicKey: event.publicKey } : state;
    case "DEPLOYED":
      return state.status === "Deploying"
        ? { ...state, status: "Ready", contractId: event.contractId, deployLedger: event.ledger }
        : state;
    case "FAILED":
      return state.status === "Funding" || state.status === "Deploying"
        ? { ...state, status: "Error", error: event.error }
        : state;
    case "RETRY":
      return state.status === "Error" ? { ...JUDGE_INITIAL, status: "Funding" } : state;
    case "RESET":
      return JUDGE_INITIAL;
  }
}
