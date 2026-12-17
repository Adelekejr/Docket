import { Address, Keypair, Operation, StrKey } from "@stellar/stellar-sdk";
import type { NetworkConfig } from "./config.ts";
import { fund } from "./friendbot.ts";
import { keypairSigner, submitOperation, type Signer, type Submitted } from "./tx.ts";

/**
 * Judge Mode: a throwaway Testnet wallet for one browser tab. The web app keeps its secret in
 * sessionStorage for that tab (docket:judge:testnet for the merchant, docket:payer:testnet for the
 * payer), so it is gone when the tab closes. It is never logged, put in localStorage or sent anywhere.
 */
export async function throwawayWallet(config: NetworkConfig): Promise<Signer> {
  const keypair = Keypair.random();
  await fund(config, keypair.publicKey());
  return keypairSigner(keypair);
}

/** Deploys a fresh Docket instance from the installed wasm, with `merchant` as its merchant. */
export async function deployInstance(config: NetworkConfig, merchant: Signer): Promise<Submitted<string>> {
  const sent = await submitOperation<Address | string>(
    config,
    Operation.createCustomContract({
      address: Address.fromString(merchant.publicKey),
      wasmHash: hexToBytes(config.wasmHash),
      salt: crypto.getRandomValues(new Uint8Array(32)),
      constructorArgs: [
        Address.fromString(merchant.publicKey).toScVal(),
        Address.fromString(config.token).toScVal(),
      ],
    }),
    merchant,
  );
  const contractId = String(sent.result);
  if (!StrKey.isValidContract(contractId)) throw new Error(`deploy returned ${contractId}`);
  return { ...sent, result: contractId };
}

function hexToBytes(hex: string): Uint8Array {
  return Uint8Array.from(hex.match(/../g)!.map((b) => parseInt(b, 16)));
}
