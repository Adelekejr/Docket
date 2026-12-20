/** Judge Walkthrough state machine, docs/APP-STATES.md "Judge Walkthrough". */
export type WalkStatus = "Idle" | "Running" | "Done" | "Failed";

/** What one step did: its transactions and a plain sentence about the result. */
export interface StepResult {
  note: string;
  txs: { label: string; hash: string }[];
}

export interface WalkState {
  status: WalkStatus;
  scenario: string | null;
  steps: number;
  step: number;
  results: StepResult[];
  error: string | null;
  /** Every scenario that reached Done in this tab, with its results. RUN keeps them; RESET clears them. */
  finished: Record<string, StepResult[]>;
}

export type WalkEvent =
  | { type: "RUN"; scenario: string; steps: number }
  | { type: "STEP_OK"; result: StepResult }
  | { type: "STEP_FAILED"; error: string }
  | { type: "RETRY" }
  | { type: "RESET" };

export const WALK_INITIAL: WalkState = { status: "Idle", scenario: null, steps: 0, step: 0, results: [], error: null, finished: {} };

export function walkReducer(state: WalkState, event: WalkEvent): WalkState {
  switch (event.type) {
    case "RUN":
      return state.status === "Running"
        ? state
        : { ...WALK_INITIAL, status: "Running", scenario: event.scenario, steps: event.steps, finished: state.finished };
    case "STEP_OK": {
      if (state.status !== "Running") return state;
      const results = [...state.results, event.result];
      return results.length >= state.steps
        ? { ...state, status: "Done", results, step: state.steps, finished: state.scenario === null ? state.finished : { ...state.finished, [state.scenario]: results } }
        : { ...state, results, step: state.step + 1 };
    }
    case "STEP_FAILED":
      return state.status === "Running" ? { ...state, status: "Failed", error: event.error } : state;
    case "RETRY":
      return state.status === "Failed" ? { ...state, status: "Running", error: null } : state;
    case "RESET":
      return WALK_INITIAL;
  }
}
