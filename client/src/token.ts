import { Address, nativeToScVal } from "@stellar/stellar-sdk";
import { invoiceAddress } from "./address.ts";
import type { NetworkConfig } from "./config.ts";
import { invokeContract, readContract, type Signer, type Submitted } from "./tx.ts";

/**
 * Sends the network's token with a SAC `transfer` to an invoice's W address, the way
 * another wallet would. Docket's contract is not called; the muxed id only lands in the event.
 */
export function transferToInvoice(
  config: NetworkConfig,
  payer: Signer,
  contractId: string,
  invoiceId: bigint,
  amount: bigint,
): Promise<Submitted<void>> {
  return transfer(config, payer, invoiceAddress(contractId, invoiceId), amount);
}

/** A SAC `transfer` of the network's token to any address (G, C or W). */
export function transfer(
  config: NetworkConfig,
  from: Signer,
  to: string,
  amount: bigint,
): Promise<Submitted<void>> {
  return invokeContract(
    config,
    config.token,
    "transfer",
    [Address.fromString(from.publicKey).toScVal(), Address.fromString(to).toScVal(), nativeToScVal(amount, { type: "i128" })],
    from,
  );
}

export async function balance(config: NetworkConfig, who: string): Promise<bigint> {
  return BigInt(
    await readContract<bigint>(config, config.token, "balance", [
      Address.fromString(who).toScVal(),
    ]),
  );
}
