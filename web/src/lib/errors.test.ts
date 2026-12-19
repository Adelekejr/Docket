import { describe, expect, it } from "vitest";
import { NO_TESTNET_XLM, plainError } from "./errors";

describe("plainError", () => {
  it("turns RPC's missing-account error into the Friendbot hint", () => {
    expect(plainError(new Error("Account not found: GDQNY3PBOJOKYZSRMK2S7LHHGWZIUISD4QORETLMXEWXBI7KFZZMKTL3"))).toBe(NO_TESTNET_XLM);
  });
});
