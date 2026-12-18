import { describe, expect, it } from "vitest";
import { LOOKUP_INITIAL, lookupReducer, type LookupEvent, type LookupState, type LookupStatus } from "../src/flows/lookup.ts";

const G = "GDJC2NRJBJJFAFWER4JOC4665S5D3CTXGUNY3NA4NHQZGBKUC6FDPRML";
const C = "CAU577DGR6ZQHFZEGKMOQWKDIROWYEU7HAO7MAH5KKONCJSKLTP5SJWF";
const STATUSES: LookupStatus[] = ["Idle", "Looking", "Found", "NotFound", "Failed"];
const EVENTS: LookupEvent[] = [
  { type: "LOOKUP", address: G },
  { type: "FOUND", contractId: C },
  { type: "NONE" },
  { type: "FAILED" },
  { type: "CHOOSE_OTHER" },
  { type: "RESET" },
];

/** docs/APP-STATES.md "Looking for your contract (own wallet)", rows 1 to 5; row 6 (RESET) is checked for every state below. */
const ALLOWED: Record<string, LookupStatus> = {
  "Idle LOOKUP": "Looking",
  "Looking FOUND": "Found",
  "Looking NONE": "NotFound",
  "Looking FAILED": "Failed",
  "Found CHOOSE_OTHER": "NotFound",
};

const inState = (status: LookupStatus): LookupState =>
  status === "Idle" ? LOOKUP_INITIAL : { status, address: G, contractId: status === "Found" ? C : null };

describe("looking for your contract", () => {
  for (const status of STATUSES)
    for (const event of EVENTS) {
      const key = `${status} ${event.type}`;
      it(key, () => {
        const before = inState(status);
        const after = lookupReducer(before, event);
        if (event.type === "RESET") expect(after).toEqual(LOOKUP_INITIAL);
        else if (ALLOWED[key]) expect(after.status).toBe(ALLOWED[key]);
        else expect(after).toBe(before);
      });
    }

  it("remembers the address it looked up and the contract it found", () => {
    let state = lookupReducer(LOOKUP_INITIAL, { type: "LOOKUP", address: G });
    state = lookupReducer(state, { type: "FOUND", contractId: C });
    expect(state).toEqual({ status: "Found", address: G, contractId: C });
    expect(lookupReducer(state, { type: "CHOOSE_OTHER" })).toEqual({ status: "NotFound", address: G, contractId: null });
  });
});
