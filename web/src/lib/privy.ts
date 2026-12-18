import { TransactionBuilder } from "@stellar/stellar-sdk";
import { UserDeclined } from "@docket/client/keeper/runner";
import type { Signer } from "@docket/client/tx";

/** The part of Privy's `useSignRawHash().signRawHash` that Docket uses. */
export type SignRawHash = (input: { address: string; chainType: "stellar"; hash: `0x${string}` }) => Promise<{ signature: `0x${string}` }>;

/** Privy gives no error code for a refused signature, so its wording is matched. */
const DECLINED = /reject|declin|cancel|denied|exited/i;

/**
 * A Signer for a Privy Stellar wallet. Privy signs the transaction hash; the signature is put on the
 * envelope and checked against `address` (the transaction source, so it covers `pay` as well).
 */
export function privySigner(address: string, signRawHash: SignRawHash): Signer {
  return {
    publicKey: address,
    async signTransaction(txXdr, networkPassphrase) {
      const tx = TransactionBuilder.fromXDR(txXdr, networkPassphrase);
      const hash = `0x${toHex(tx.hash())}` as const;
      let signature: string;
      try {
        ({ signature } = await signRawHash({ address, chainType: "stellar", hash }));
      } catch (failure) {
        const message = failure instanceof Error ? failure.message : String(failure);
        if (DECLINED.test(message)) throw new UserDeclined("The signature was declined. Nothing was sent.");
        throw new Error(`The email or passkey wallet could not sign: ${message}`);
      }
      const bytes = fromHex(signature);
      if (bytes?.length !== 64) throw new Error("The email or passkey wallet returned a signature of the wrong length. Nothing was sent.");
      tx.addSignature(address, toBase64(bytes));
      return tx.toXDR();
    },
  };
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex: string): Uint8Array | null {
  const body = hex.startsWith("0x") ? hex.slice(2) : hex;
  if (body.length % 2 !== 0 || /[^0-9a-f]/i.test(body)) return null;
  return Uint8Array.from(body.match(/../g) ?? [], (pair) => parseInt(pair, 16));
}

function toBase64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}
