import { getAddress, getNetworkDetails, isAllowed, isConnected, requestAccess, signTransaction } from "@stellar/freighter-api";
import { UserDeclined } from "@docket/client/keeper/runner";
import type { Signer } from "@docket/client/tx";
import type { WalletEvent } from "@docket/client/flows/wallet";
import { TESTNET } from "@docket/client/config";

/** Freighter's code for "the user rejected the request". */
const DECLINED = -4;

/** Asks the extension what it can do right now, as a wallet state machine event. */
export async function detectWallet(): Promise<WalletEvent> {
  try {
    const connected = await isConnected();
    if (!connected.isConnected) return { type: "NO_EXTENSION" };
    const allowed = await isAllowed();
    if (!allowed.isAllowed) return { type: "LOCKED" };
    const { address, error } = await getAddress();
    if (error || !address) return { type: "LOCKED" };
    const network = await getNetworkDetails();
    if (network.networkPassphrase !== TESTNET.passphrase) return { type: "WRONG_NETWORK" };
    return { type: "READY", address };
  } catch (failure) {
    return { type: "FAILED", error: failure instanceof Error ? failure.message : "Freighter did not answer." };
  }
}

/** Asks Freighter to allow this site, then checks again. */
export async function connectWallet(): Promise<WalletEvent> {
  const { error } = await requestAccess();
  if (error) return error.code === DECLINED ? { type: "LOCKED" } : { type: "FAILED", error: error.message };
  return detectWallet();
}

/** A Signer that asks Freighter, reporting each prompt to the wallet state machine. */
export function freighterSigner(address: string, report: (event: WalletEvent) => void): Signer {
  return {
    publicKey: address,
    async signTransaction(txXdr, networkPassphrase) {
      report({ type: "SIGN_REQUESTED" });
      const { signedTxXdr, error } = await signTransaction(txXdr, { networkPassphrase, address });
      if (error?.code === DECLINED) {
        report({ type: "DECLINED" });
        throw new UserDeclined("You declined the signature. Nothing was sent.");
      }
      if (error) {
        report({ type: "FAILED", error: error.message });
        throw new Error(error.message);
      }
      report({ type: "SIGNED" });
      return signedTxXdr;
    },
  };
}
