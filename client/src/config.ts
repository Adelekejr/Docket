import { Asset, Networks } from "@stellar/stellar-sdk";
import testnet from "../../deployments/testnet.json" with { type: "json" };

export interface NetworkConfig {
  name: "testnet";
  passphrase: string;
  rpcUrl: string;
  horizonUrl: string;
  friendbotUrl: string;
  explorerUrl: string;
  token: string;
  contractId: string;
  wasmHash: string;
  deployLedger: number;
  knownWasmHashes: readonly string[];
}

declare const process: { env: Record<string, string | undefined> };

// Literal `process.env.NEXT_PUBLIC_*` reads, so Next.js can inline them at build time.
const contractOverride =
  typeof process === "undefined" ? undefined : process.env.NEXT_PUBLIC_DOCKET_CONTRACT_ID;
const rpcOverride =
  typeof process === "undefined" ? undefined : process.env.NEXT_PUBLIC_DOCKET_RPC_URL;

/** The only network Docket runs on for the hackathon. A Mainnet entry is a later config change. */
export const TESTNET: NetworkConfig = {
  name: "testnet",
  passphrase: Networks.TESTNET,
  rpcUrl: rpcOverride || "https://soroban-testnet.stellar.org",
  horizonUrl: "https://horizon-testnet.stellar.org",
  friendbotUrl: "https://friendbot.stellar.org",
  explorerUrl: "https://stellar.expert/explorer/testnet",
  token: Asset.native().contractId(Networks.TESTNET),
  contractId: contractOverride || testnet.contractId,
  wasmHash: testnet.wasmHash,
  deployLedger: testnet.deployLedger,
  knownWasmHashes: testnet.knownWasmHashes,
};
