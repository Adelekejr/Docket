/** Looking for your contract (own wallet), docs/APP-STATES.md "Looking for your contract (own wallet)". */
export type LookupStatus = "Idle" | "Looking" | "Found" | "NotFound" | "Failed";

export interface LookupState {
  status: LookupStatus;
  address: string | null;
  contractId: string | null;
}

export type LookupEvent =
  | { type: "LOOKUP"; address: string }
  | { type: "FOUND"; contractId: string }
  | { type: "NONE" }
  | { type: "FAILED" }
  | { type: "CHOOSE_OTHER" }
  | { type: "RESET" };

export const LOOKUP_INITIAL: LookupState = { status: "Idle", address: null, contractId: null };

export function lookupReducer(state: LookupState, event: LookupEvent): LookupState {
  if (event.type === "RESET") return LOOKUP_INITIAL;
  switch (state.status) {
    case "Idle":
      return event.type === "LOOKUP" ? { status: "Looking", address: event.address, contractId: null } : state;
    case "Looking":
      if (event.type === "FOUND") return { ...state, status: "Found", contractId: event.contractId };
      if (event.type === "NONE") return { ...state, status: "NotFound" };
      if (event.type === "FAILED") return { ...state, status: "Failed" };
      return state;
    case "Found":
      return event.type === "CHOOSE_OTHER" ? { ...state, status: "NotFound", contractId: null } : state;
    default:
      return state;
  }
}
