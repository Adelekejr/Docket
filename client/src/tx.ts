import {
  Account,
  BASE_FEE,
  Contract,
  Keypair,
  TransactionBuilder,
  rpc,
  scValToNative,
  type xdr,
} from "@stellar/stellar-sdk";
import type { NetworkConfig } from "./config.ts";
import { toDocketError } from "./errors.ts";

export interface Signer {
  publicKey: string;
  signTransaction(txXdr: string, networkPassphrase: string): Promise<string>;
}

export function keypairSigner(keypair: Keypair): Signer {
  return {
    publicKey: keypair.publicKey(),
    async signTransaction(txXdr, networkPassphrase) {
      const tx = TransactionBuilder.fromXDR(txXdr, networkPassphrase);
      tx.sign(keypair);
      return tx.toXDR();
    },
  };
}

export interface Submitted<T> {
  hash: string;
  ledger: number;
  result: T;
}

export function rpcServer(config: NetworkConfig): rpc.Server {
  return new rpc.Server(config.rpcUrl, { allowHttp: config.rpcUrl.startsWith("http://") });
}

/** Simulates a call without submitting it. `source` only matters to calls that record auth. */
export async function readContract<T>(
  config: NetworkConfig,
  contractId: string,
  method: string,
  args: xdr.ScVal[],
  source: string = Keypair.random().publicKey(),
): Promise<T> {
  const tx = new TransactionBuilder(new Account(source, "0"), { fee: BASE_FEE, networkPassphrase: config.passphrase })
    .addOperation(new Contract(contractId).call(method, ...args))
    .setTimeout(30)
    .build();
  const sim = await rpcServer(config).simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) throw toDocketError(sim.error);
  if (!sim.result) throw toDocketError(`${method} returned no result`);
  return scValToNative(sim.result.retval) as T;
}

/** Simulates, signs and submits one contract call, then waits for its result. */
export function invokeContract<T>(
  config: NetworkConfig,
  contractId: string,
  method: string,
  args: xdr.ScVal[],
  signer: Signer,
): Promise<Submitted<T>> {
  return submitOperation<T>(config, new Contract(contractId).call(method, ...args), signer);
}

/** Simulates, signs and submits one Soroban operation, then waits for its result. */
export async function submitOperation<T>(
  config: NetworkConfig,
  operation: xdr.Operation,
  signer: Signer,
): Promise<Submitted<T>> {
  const server = rpcServer(config);
  const account = await server.getAccount(signer.publicKey);
  const draft = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: config.passphrase })
    .addOperation(operation)
    .setTimeout(60)
    .build();
  let prepared;
  try {
    prepared = await server.prepareTransaction(draft);
  } catch (failure) {
    throw toDocketError(failure);
  }
  const signed = TransactionBuilder.fromXDR(
    await signer.signTransaction(prepared.toXDR(), config.passphrase),
    config.passphrase,
  );
  const sent = await server.sendTransaction(signed);
  if (sent.status === "ERROR") {
    throw toDocketError(`submit failed: ${sent.errorResult?.toXDR("base64") ?? "unknown"}`);
  }
  const done = await server.pollTransaction(sent.hash, { attempts: 30 });
  if (done.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    throw toDocketError(`transaction ${sent.hash} ended as ${done.status}`);
  }
  return {
    hash: sent.hash,
    ledger: done.ledger,
    result: (done.returnValue ? scValToNative(done.returnValue) : undefined) as T,
  };
}
