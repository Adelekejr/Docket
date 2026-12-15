import { Keypair } from "@stellar/stellar-sdk";
import { TESTNET } from "@docket/client/config";
import { fund } from "@docket/client/friendbot";
import { keypairSigner, type Signer } from "@docket/client/tx";

/** The tab's throwaway Testnet payer. Session only: it disappears when the tab closes. */
const PAYER_KEY = "docket:payer:testnet";

export function storedPayer(): Signer | null {
  const secret = sessionStorage.getItem(PAYER_KEY);
  return secret ? keypairSigner(Keypair.fromSecret(secret)) : null;
}

/** Returns the tab's payer, making and funding one from Friendbot on first use. */
export async function tabPayer(): Promise<Signer> {
  const stored = storedPayer();
  if (stored) return stored;
  const keypair = Keypair.random();
  await fund(TESTNET, keypair.publicKey());
  sessionStorage.setItem(PAYER_KEY, keypair.secret());
  return keypairSigner(keypair);
}
