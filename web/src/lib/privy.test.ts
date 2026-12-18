import { Account, Keypair, Networks, Operation, TransactionBuilder, Asset } from "@stellar/stellar-sdk";
import { describe, expect, it, vi } from "vitest";
import { UserDeclined } from "@docket/client/keeper/runner";
import { privySigner, type SignRawHash } from "./privy";

const wallet = Keypair.random();
const other = Keypair.random();

function unsignedXdr(): string {
  return new TransactionBuilder(new Account(wallet.publicKey(), "1"), { fee: "100", networkPassphrase: Networks.TESTNET })
    .addOperation(Operation.payment({ destination: other.publicKey(), asset: Asset.native(), amount: "1" }))
    .setTimeout(60)
    .build()
    .toXDR();
}

const hex = (bytes: Uint8Array) => `0x${Buffer.from(bytes).toString("hex")}` as const;

/** A mocked Privy: signs the requested hash with `key`, or with whatever `answer` returns. */
function privy(answer: (hash: Uint8Array) => Promise<{ signature: `0x${string}` }>) {
  const signRawHash = vi.fn<SignRawHash>(async ({ hash }) => answer(Buffer.from(hash.slice(2), "hex")));
  return signRawHash;
}

describe("privySigner", () => {
  it("puts a valid 64-byte signature on the envelope, checked against the G address", async () => {
    const signRawHash = privy(async (hash) => ({ signature: hex(wallet.sign(Buffer.from(hash))) }));
    const signer = privySigner(wallet.publicKey(), signRawHash);
    const signed = TransactionBuilder.fromXDR(await signer.signTransaction(unsignedXdr(), Networks.TESTNET), Networks.TESTNET);
    expect(signer.publicKey).toBe(wallet.publicKey());
    expect(signed.signatures).toHaveLength(1);
    expect(wallet.verify(signed.hash(), Buffer.from(signed.signatures[0]!.signature.toBytes()))).toBe(true);
    expect(signRawHash).toHaveBeenCalledWith({ address: wallet.publicKey(), chainType: "stellar", hash: hex(signed.hash()) });
  });

  it("refuses a signature that is not 64 bytes", async () => {
    const signer = privySigner(wallet.publicKey(), privy(async () => ({ signature: hex(new Uint8Array(63)) })));
    await expect(signer.signTransaction(unsignedXdr(), Networks.TESTNET)).rejects.toThrow(/wrong length/);
  });

  it("refuses a 64-byte signature from another key", async () => {
    const signer = privySigner(wallet.publicKey(), privy(async (hash) => ({ signature: hex(other.sign(Buffer.from(hash))) })));
    await expect(signer.signTransaction(unsignedXdr(), Networks.TESTNET)).rejects.toThrow();
  });

  it("reports a declined signature as UserDeclined", async () => {
    const signer = privySigner(wallet.publicKey(), privy(async () => Promise.reject(new Error("User rejected the request"))));
    await expect(signer.signTransaction(unsignedXdr(), Networks.TESTNET)).rejects.toBeInstanceOf(UserDeclined);
  });

  it("reports any other failure as a plain error, not a decline", async () => {
    const signer = privySigner(wallet.publicKey(), privy(async () => Promise.reject(new Error("Network request failed"))));
    const failure = await signer.signTransaction(unsignedXdr(), Networks.TESTNET).catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(Error);
    expect(failure).not.toBeInstanceOf(UserDeclined);
    expect((failure as Error).message).toMatch(/could not sign: Network request failed/);
  });
});
