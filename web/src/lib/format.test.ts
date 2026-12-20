import { describe, expect, it } from "vitest";
import { plural } from "./format";

describe("plural", () => {
  it("uses the singular for exactly one", () => {
    expect(plural(1, "invoice")).toBe("1 invoice");
    expect(plural(0, "invoice")).toBe("0 invoices");
    expect(plural(3, "invoice")).toBe("3 invoices");
    expect(plural(1, "payment")).toBe("1 payment");
    expect(plural(2, "entry", "entries")).toBe("2 entries");
  });
});
