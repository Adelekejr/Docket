import { Keypair, StrKey } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { checkAmount, isWithdrawDestination, minimumBalance, spendable, type AccountFigures } from "./withdraw";

const RESERVE = 5_000_000n;
const FEE = 100n;
const account = (over: Partial<AccountFigures> = {}): AccountFigures => ({
  native: 100_000_000n,
  sellingLiabilities: 0n,
  subentries: 0,
  sponsoring: 0,
  sponsored: 0,
  ...over,
});

describe("withdraw destination", () => {
  const g = Keypair.random().publicKey();
  const raw = StrKey.decodeEd25519PublicKey(g);
  const contract = StrKey.encodeContract(raw);
  const muxedAccount = StrKey.encodeMed25519PublicKey(Buffer.concat([raw, Buffer.alloc(8, 1)]));
  const muxedContract = StrKey.encodeMuxedContract(Buffer.concat([raw, Buffer.alloc(8, 1)]));

  it("accepts a plain G address", () => {
    expect(isWithdrawDestination(g)).toBe(true);
    expect(isWithdrawDestination(`  ${g} `)).toBe(true);
  });

  it.each([
    ["M (muxed account)", muxedAccount],
    ["C (contract)", contract],
    ["W (muxed contract)", muxedContract],
    ["a G address with a bad checksum", `${g.slice(0, -1)}${g.endsWith("A") ? "B" : "A"}`],
    ["text", "not an address"],
    ["empty", ""],
  ])("refuses %s", (_label, address) => {
    expect(isWithdrawDestination(address)).toBe(false);
  });
});

describe("spendable maths", () => {
  it("minimum balance follows subentries and sponsorships", () => {
    expect(minimumBalance(account(), RESERVE)).toBe(10_000_000n);
    expect(minimumBalance(account({ subentries: 3, sponsoring: 2, sponsored: 1 }), RESERVE)).toBe(30_000_000n);
  });

  it("takes off selling liabilities, the minimum balance and one fee", () => {
    expect(spendable(account({ sellingLiabilities: 1_000_000n }), RESERVE, FEE)).toBe(100_000_000n - 1_000_000n - 10_000_000n - FEE);
  });

  it("is zero, never negative, when the balance is at or below the minimum", () => {
    expect(spendable(account({ native: 10_000_000n }), RESERVE, FEE)).toBe(0n);
    expect(spendable(account({ native: 0n }), RESERVE, FEE)).toBe(0n);
  });
});

describe("amount check", () => {
  const available = spendable(account(), RESERVE, FEE);

  it("refuses zero", () => {
    expect(checkAmount("0", available).ok).toBe(false);
    expect(checkAmount("0.0000000", available).ok).toBe(false);
  });

  it("accepts exactly the spendable amount", () => {
    expect(checkAmount("8.99999", available)).toEqual({ ok: true, stroops: available });
  });

  it("refuses one stroop over", () => {
    expect(checkAmount("8.9999901", available)).toEqual({ ok: false, reason: "That is more than this wallet can send right now." });
  });

  it("refuses anything when nothing is spendable", () => {
    expect(checkAmount("0.0000001", 0n).ok).toBe(false);
  });

  it("refuses malformed amounts", () => {
    for (const input of ["", "-1", "1.12345678", "abc"]) expect(checkAmount(input, available).ok).toBe(false);
  });
});
