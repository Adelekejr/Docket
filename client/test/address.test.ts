import { describe, expect, it } from "vitest";
import {
  U64_MAX,
  invoiceAddress,
  invoiceLabel,
  parseInvoiceAddress,
  parsePayLink,
} from "../src/address.ts";

// Built by stellar-cli 30.0.1 and paid on Testnet (tx 6bf4c164...cf3db).
const CONTRACT = "CC43JTDOZAB767SG7ODIT2BHEGZ2XVRYJPK43QQ3T27R5MPPTU5DEG4C";
const W_ID_2 = "WC43JTDOZAB767SG7ODIT2BHEGZ2XVRYJPK43QQ3T27R5MPPTU5DEAAAAAAAAAAAAKPLW";

describe("invoiceAddress", () => {
  it("matches the CLI-built fixture", () => {
    expect(invoiceAddress(CONTRACT, 2n)).toBe(W_ID_2);
  });

  it("round-trips the u64 maximum and 1", () => {
    for (const id of [1n, 104n, U64_MAX]) {
      const w = invoiceAddress(CONTRACT, id);
      expect(w.startsWith("W")).toBe(true);
      expect(parseInvoiceAddress(w)).toEqual({ contractId: CONTRACT, invoiceId: id });
    }
  });

  it("rejects out-of-range ids and bad contracts", () => {
    expect(() => invoiceAddress(CONTRACT, 0n)).toThrow();
    expect(() => invoiceAddress(CONTRACT, U64_MAX + 1n)).toThrow();
    expect(() => invoiceAddress("GC7YH63JO3O4FIYVPXVLMHCUYMHDKASUG2LCYXJWT7RAVL7BW7XRH2AT", 1n)).toThrow();
  });

  it("refuses to parse a non-W address", () => {
    expect(() => parseInvoiceAddress(CONTRACT)).toThrow();
  });
});

describe("parsePayLink", () => {
  it("accepts a valid contract and id", () => {
    expect(parsePayLink(CONTRACT, "42")).toEqual({ ok: true, contractId: CONTRACT, invoiceId: 42n });
    expect(parsePayLink(CONTRACT, U64_MAX.toString())).toEqual({
      ok: true,
      contractId: CONTRACT,
      invoiceId: U64_MAX,
    });
  });

  it.each([
    [CONTRACT, "0"],
    [CONTRACT, "-1"],
    [CONTRACT, "01"],
    [CONTRACT, "1.5"],
    [CONTRACT, "1e3"],
    [CONTRACT, " 1"],
    [CONTRACT, (U64_MAX + 1n).toString()],
    [CONTRACT, ""],
    ["CNOTACONTRACT", "1"],
    ["GC7YH63JO3O4FIYVPXVLMHCUYMHDKASUG2LCYXJWT7RAVL7BW7XRH2AT", "1"],
    [W_ID_2, "1"],
  ])("rejects %s / %s", (contractId, invoiceId) => {
    expect(parsePayLink(contractId, invoiceId)).toEqual({ ok: false });
  });
});

describe("invoiceLabel", () => {
  it("pads to four digits", () => {
    expect(invoiceLabel(1n)).toBe("INV-0001");
    expect(invoiceLabel(12345n)).toBe("INV-12345");
  });
});
