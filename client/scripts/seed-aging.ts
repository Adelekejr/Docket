// Seeds, then later finishes, the real Testnet evidence for the Expired path.
//   node scripts/seed-aging.ts seed     create the two aging invoices (once)
//   node scripts/seed-aging.ts finish   after due date + 72h: expire, show the rejected
//                                       booking, return the stray, refund the short payment
// Needs DOCKET_MERCHANT_SECRET (the demo instance's merchant). Every step is written to
// deployments/aging.json as soon as it happens.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { Keypair } from "@stellar/stellar-sdk";
import { TESTNET } from "../src/config.ts";
import { DocketContract } from "../src/contract.ts";
import { DocketError } from "../src/errors.ts";
import { transferEvent } from "../src/events.ts";
import { fund } from "../src/friendbot.ts";
import { transferToInvoice } from "../src/token.ts";
import { keypairSigner } from "../src/tx.ts";

const GRACE_PERIOD_SECS = 259_200n;
const LOG = new URL("../../deployments/aging.json", import.meta.url);

interface Step {
  step: string;
  at: string;
  tx?: string;
  ledger?: number;
  detail: Record<string, string | number | null>;
}

interface Aging {
  network: "testnet";
  contractId: string;
  merchant: string;
  payer: string;
  dueDate: number;
  expireAfter: number;
  unbooked: { invoiceId: number; due: string; depositTx: string; depositLedger: number; amount: string };
  shortPaid: { invoiceId: number; due: string; payTx: string; amount: string };
  steps: Step[];
}

const now = () => BigInt(Math.floor(Date.now() / 1000));
const show = (v: bigint | null) => (v === null ? null : v.toString());

function merchantSigner() {
  const secret = process.env.DOCKET_MERCHANT_SECRET;
  if (!secret) throw new Error("DOCKET_MERCHANT_SECRET is not set");
  const keypair = Keypair.fromSecret(secret);
  return keypairSigner(keypair);
}

function save(log: Aging) {
  writeFileSync(LOG, JSON.stringify(log, null, 2) + "\n");
}

function record(log: Aging, step: string, detail: Step["detail"], sent?: { hash: string; ledger: number }) {
  log.steps.push({ step, at: new Date().toISOString(), tx: sent?.hash, ledger: sent?.ledger, detail });
  save(log);
  console.log(`${step}${sent ? `  tx ${sent.hash} (ledger ${sent.ledger})` : ""}`);
}

async function seed() {
  if (existsSync(LOG)) throw new Error("deployments/aging.json already exists: the aging invoices are seeded");
  const merchant = merchantSigner();
  const docket = new DocketContract(TESTNET);
  const payerKeys = Keypair.random();
  const payer = keypairSigner(payerKeys);
  await fund(TESTNET, payer.publicKey);
  console.log(`payer ${payer.publicKey} funded by Friendbot`);

  const dueDate = now() + 300n;
  const a = await docket.createInvoice(merchant, {
    client: "Halden & Oak Studio",
    note: "Aging check: on-time W payment left unbooked",
    due: 30_000_000n,
    dueDate,
  });
  const b = await docket.createInvoice(merchant, {
    client: "Mira Kovač",
    note: "Aging check: short payment through pay",
    due: 50_000_000n,
    dueDate,
  });
  const deposit = await transferToInvoice(TESTNET, payer, docket.contractId, a.result, 30_000_000n);
  const short = await docket.pay(payer, b.result, 20_000_000n);

  const log: Aging = {
    network: "testnet",
    contractId: docket.contractId,
    merchant: merchant.publicKey,
    payer: payer.publicKey,
    dueDate: Number(dueDate),
    expireAfter: Number(dueDate + GRACE_PERIOD_SECS),
    unbooked: {
      invoiceId: Number(a.result),
      due: "30000000",
      depositTx: deposit.hash,
      depositLedger: deposit.ledger,
      amount: "30000000",
    },
    shortPaid: { invoiceId: Number(b.result), due: "50000000", payTx: short.hash, amount: "20000000" },
    steps: [],
  };
  record(log, "create_invoice (unbooked W payment)", { invoiceId: Number(a.result) }, a);
  record(log, "create_invoice (short payment)", { invoiceId: Number(b.result) }, b);
  record(log, "SAC transfer to W address, on time, not booked", { amount: "30000000" }, deposit);
  record(log, "pay (short)", { amount: "20000000" }, short);

  const [ia, ib, unaccounted] = await Promise.all([
    docket.invoice(a.result),
    docket.invoice(b.result),
    docket.unaccounted(),
  ]);
  record(log, "read back after seeding", {
    unbookedState: ia.state,
    shortPaidState: ib.state,
    shortPaidHeld: show(ib.held),
    unaccounted: show(unaccounted),
  });
  console.log(`expire allowed after ${new Date(Number(log.expireAfter) * 1000).toISOString()}`);
}

async function finish() {
  const log = JSON.parse(readFileSync(LOG, "utf8")) as Aging;
  if (now() <= BigInt(log.expireAfter)) {
    throw new Error(`too early: expire is allowed after ${new Date(log.expireAfter * 1000).toISOString()}`);
  }
  const merchant = merchantSigner();
  if (merchant.publicKey !== log.merchant) throw new Error("DOCKET_MERCHANT_SECRET is not this instance's merchant");
  const docket = new DocketContract(TESTNET, log.contractId);
  const a = BigInt(log.unbooked.invoiceId);
  const b = BigInt(log.shortPaid.invoiceId);

  record(log, "expire (unbooked W payment)", { invoiceId: log.unbooked.invoiceId }, await docket.expire(merchant, a));
  record(log, "expire (short payment)", { invoiceId: log.shortPaid.invoiceId }, await docket.expire(merchant, b));

  const event = await transferEvent(TESTNET, log.unbooked.depositTx, log.contractId);
  const entry = {
    id: a,
    amount: event.amount,
    from: event.from,
    paidAt: event.ledgerClosedAt,
    txHash: log.unbooked.depositTx,
    ledger: event.ledger,
    eventIndex: event.eventIndex,
  };
  try {
    await docket.simulateBook(merchant.publicKey, [entry]);
    throw new Error("book of the on-time deposit was accepted after expiry");
  } catch (failure) {
    if (!(failure instanceof DocketError) || failure.name !== "WrongState") throw failure;
    record(log, "book of the on-time deposit after expiry: rejected (simulated)", {
      error: failure.code ?? null,
      paidAt: Number(event.ledgerClosedAt),
      dueDate: log.dueDate,
      eventIndex: event.eventIndex,
    });
  }
  const unaccounted = await docket.unaccounted();
  record(log, "unaccounted before return_stray", { unaccounted: show(unaccounted) });
  record(
    log,
    "return_stray to the payer",
    { amount: show(event.amount) },
    await docket.returnStray(merchant, TESTNET.token, event.amount, event.from),
  );
  record(log, "refund_paid (short payment)", { invoiceId: log.shortPaid.invoiceId }, await docket.refundPaid(merchant, b));
  const [ia, ib, after] = await Promise.all([docket.invoice(a), docket.invoice(b), docket.unaccounted()]);
  record(log, "read back after finishing", {
    unbookedState: ia.state,
    shortPaidState: ib.state,
    shortPaidHeld: show(ib.held),
    unaccounted: show(after),
  });
}

const command = process.argv[2];
if (command === "seed") await seed();
else if (command === "finish") await finish();
else throw new Error("usage: seed-aging.ts seed | finish");
