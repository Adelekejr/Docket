import { TESTNET } from "@docket/client/config";
import { fund } from "@docket/client/friendbot";
import { rpcServer } from "@docket/client/tx";

/** Funds a Testnet account from Friendbot (the email wallet's call), then reads it back so a failure says what is still wrong. */
export async function fundOnTestnet(address: string): Promise<void> {
  await fund(TESTNET, address);
  await rpcServer(TESTNET).getAccount(address);
}
