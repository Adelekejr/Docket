import {
  Asset,
  Horizon,
  NotFoundError,
  Operation,
  StrKey,
  TransactionBuilder,
  TransactionFailedError,
} from "@stellar/stellar-sdk";
import { TESTNET } from "@docket/client/config";
import type { Signer } from "@docket/client/tx";
import { parseXlm } from "./format";

const STROOPS = 10_000_000n;

/** The parts of a Horizon account that decide how much XLM it can send. */
export interface AccountFigures {
  native: bigint;
  sellingLiabilities: bigint;
  subentries: number;
  sponsoring: number;
  sponsored: number;
}

/** What the wallet panel shows: the native balance and what can leave the account now. */
export interface WalletFigures {
  balance: bigint;
  minimum: bigint;
  fee: bigint;
  spendable: bigint;
}

/** Only a plain G account. M (muxed account), C (contract) and W (muxed contract) are refused. */
export function isWithdrawDestination(address: string): boolean {
  return StrKey.isValidEd25519PublicKey(address.trim());
}

/** (2 + subentries + sponsoring - sponsored) x base reserve. */
export function minimumBalance(account: AccountFigures, baseReserve: bigint): bigint {
  return BigInt(2 + account.subentries + account.sponsoring - account.sponsored) * baseReserve;
}

/** Native balance minus selling liabilities, the minimum balance and one fee. Never below zero. */
export function spendable(account: AccountFigures, baseReserve: bigint, fee: bigint): bigint {
  const left = account.native - account.sellingLiabilities - minimumBalance(account, baseReserve) - fee;
  return left > 0n ? left : 0n;
}

export type AmountCheck = { ok: true; stroops: bigint } | { ok: false; reason: string };

/** Accepts an amount above zero that is no more than what the account can spend. */
export function checkAmount(input: string, available: bigint): AmountCheck {
  const stroops = parseXlm(input);
  if (stroops === null) return { ok: false, reason: "Enter an XLM amount above zero, with at most 7 decimals." };
  if (stroops > available) return { ok: false, reason: "That is more than this wallet can send right now." };
  return { ok: true, stroops };
}

function stroopsOf(amount: string): bigint {
  const [whole, fraction = ""] = amount.split(".");
  return BigInt(whole!) * STROOPS + BigInt(fraction.padEnd(7, "0").slice(0, 7));
}

function amountText(stroops: bigint): string {
  return `${stroops / STROOPS}.${(stroops % STROOPS).toString().padStart(7, "0")}`;
}

const horizon = () => new Horizon.Server(TESTNET.horizonUrl);

async function networkCosts(server: Horizon.Server): Promise<{ baseReserve: bigint; fee: bigint }> {
  const [ledgers, stats] = await Promise.all([server.ledgers().order("desc").limit(1).call(), server.feeStats()]);
  const latest = ledgers.records[0];
  if (!latest) throw new Error("Horizon did not return the latest ledger.");
  return { baseReserve: BigInt(latest.base_reserve_in_stroops), fee: BigInt(stats.last_ledger_base_fee) };
}

function figuresOf(account: Horizon.AccountResponse): AccountFigures {
  const native = account.balances.find((line) => line.asset_type === "native");
  return {
    native: native ? stroopsOf(native.balance) : 0n,
    sellingLiabilities: native && "selling_liabilities" in native ? stroopsOf(native.selling_liabilities) : 0n,
    subentries: account.subentry_count,
    sponsoring: account.num_sponsoring,
    sponsored: account.num_sponsored,
  };
}

/** Balance and spendable amount on Testnet. Null when the account does not exist yet (not funded). */
export async function readWallet(address: string): Promise<WalletFigures | null> {
  const server = horizon();
  let account: Horizon.AccountResponse;
  try {
    account = await server.loadAccount(address);
  } catch (failure) {
    if (failure instanceof NotFoundError) return null;
    throw failure;
  }
  const figures = figuresOf(account);
  const { baseReserve, fee } = await networkCosts(server);
  return {
    balance: figures.native,
    minimum: minimumBalance(figures, baseReserve),
    fee,
    spendable: spendable(figures, baseReserve, fee),
  };
}

const RESULT_TEXT: Record<string, string> = {
  op_no_destination: "That address has no Testnet account yet, so it cannot receive XLM.",
  op_underfunded: "This wallet does not have enough XLM for that amount.",
  op_low_reserve: "That amount would take the wallet below its minimum balance.",
  tx_insufficient_balance: "This wallet does not have enough XLM for that amount and the fee.",
  tx_bad_seq: "The wallet's account changed while signing. Try again.",
  tx_too_late: "The transaction took too long to sign. Try again.",
};

/** Sends native XLM from `signer` to a plain G address on Testnet and returns the transaction hash. */
export async function withdraw(signer: Signer, destination: string, stroops: bigint): Promise<string> {
  const to = destination.trim();
  if (!isWithdrawDestination(to)) throw new Error("Enter a Stellar address that starts with G.");
  const server = horizon();
  const [source, { baseReserve, fee }] = await Promise.all([server.loadAccount(signer.publicKey), networkCosts(server)]);
  if (stroops <= 0n || stroops > spendable(figuresOf(source), baseReserve, fee)) {
    throw new Error("That is more than this wallet can send right now.");
  }
  try {
    await server.loadAccount(to);
  } catch (failure) {
    if (failure instanceof NotFoundError) throw new Error(RESULT_TEXT.op_no_destination);
    throw failure;
  }
  const tx = new TransactionBuilder(source, { fee: fee.toString(), networkPassphrase: TESTNET.passphrase })
    .addOperation(Operation.payment({ destination: to, asset: Asset.native(), amount: amountText(stroops) }))
    .setTimeout(60)
    .build();
  const signed = await signer.signTransaction(tx.toXDR(), TESTNET.passphrase);
  try {
    const result = await server.submitTransaction(TransactionBuilder.fromXDR(signed, TESTNET.passphrase));
    return result.hash;
  } catch (failure) {
    if (failure instanceof TransactionFailedError) {
      const codes = failure.getResultCodes();
      const code = [...codes.operations, codes.transaction].find((c) => c in RESULT_TEXT);
      throw new Error(code ? RESULT_TEXT[code] : `The network refused the payment (${codes.transaction}).`);
    }
    throw failure;
  }
}
