// End-to-end run on Stellar Testnet against a freshly deployed Docket instance.
// No secrets needed: the merchant and payers are throwaway Friendbot-funded keys.
//   npm run e2e
import { TESTNET } from "../src/config.ts";
import { DocketContract, type State } from "../src/contract.ts";
import { rpcPorts } from "../src/keeper/ports.ts";
import { KeeperRunner } from "../src/keeper/runner.ts";
import { deployInstance, throwawayWallet } from "../src/sandbox.ts";
import { transfer, transferToInvoice } from "../src/token.ts";
import type { Submitted } from "../src/tx.ts";

const XLM = 10_000_000n;
const hour = () => BigInt(Math.floor(Date.now() / 1000) + 3600);
const tx = (label: string, sent: Submitted<unknown>) =>
  console.log(`  ${label.padEnd(34)} ${sent.hash}  ledger ${sent.ledger}`);

async function expectState(docket: DocketContract, id: bigint, want: State) {
  const invoice = await docket.invoice(id);
  if (invoice.state !== want) throw new Error(`invoice ${id} is ${invoice.state}, expected ${want}`);
  console.log(`  -> INV ${id}: ${invoice.state}, paid ${invoice.paid}, held ${invoice.held}`);
  return invoice;
}

const merchant = await throwawayWallet(TESTNET);
const payer = await throwawayWallet(TESTNET);
const deployed = await deployInstance(TESTNET, merchant);
const docket = new DocketContract(TESTNET, deployed.result);
console.log(`contract ${docket.contractId}`);
tx("deploy", deployed);

const create = async (client: string, due: bigint, dueDate = hour()) => {
  const sent = await docket.createInvoice(merchant, { client, note: "Docket e2e run", due, dueDate });
  tx(`create_invoice INV ${sent.result}`, sent);
  return sent.result;
};

const keeper = new KeeperRunner(rpcPorts(docket, merchant, deployed.ledger), {
  autoBook: true,
  onChange: () => undefined,
});

console.log("\n1. pay, exact amount, then withdraw");
const exact = await create("Northwind Print", 25n * XLM);
tx("pay 25 XLM", await docket.pay(payer, exact, 25n * XLM));
await expectState(docket, exact, "Paid");
tx("withdraw", await docket.withdraw(merchant, exact));
await expectState(docket, exact, "Settled");

console.log("\n2. transfer to the W address, booked by the keeper");
const viaW = await create("Lumen Bakery Co.", 12n * XLM);
tx("SAC transfer to W address", await transferToInvoice(TESTNET, payer, docket.contractId, viaW, 12n * XLM));
await keeper.start();
if (keeper.state.status !== "Synced") throw new Error(`keeper ended ${keeper.state.status}: ${keeper.state.error}`);
const booked = (await docket.bookings(viaW))[0];
console.log(`  book (keeper)                      ${booked.txHash === null ? "?" : "booked transfer " + booked.txHash}#${booked.eventIndex}`);
await expectState(docket, viaW, "Paid");

console.log("\n3. overpay, then refund the surplus");
const over = await create("Halden & Oak Studio", 10n * XLM);
tx("pay 13 XLM", await docket.pay(payer, over, 13n * XLM));
await expectState(docket, over, "Overpaid");
tx("refund_surplus", await docket.refundSurplus(merchant, over));
await expectState(docket, over, "Paid");

console.log("\n4. accidental short payment");
const short = await create("Mira Kovač", 8n * XLM);
tx("pay 5 XLM", await docket.pay(payer, short, 5n * XLM));
const partial = await expectState(docket, short, "PartiallyPaid");
console.log(`  outstanding ${partial.due - partial.paid} stroops, payable through the same invoice`);

console.log("\n5. strays: no invoice id, and a payment after the due date");
tx("SAC transfer to plain contract", await transfer(TESTNET, payer, docket.contractId, 2n * XLM));
const lateDue = BigInt(Math.floor(Date.now() / 1000) + 20);
const late = await create("Tavi Rentals", 3n * XLM, lateDue);
while (BigInt(Math.floor(Date.now() / 1000)) <= lateDue + 6n) await new Promise((r) => setTimeout(r, 2_000));
tx("SAC transfer to W after due date", await transferToInvoice(TESTNET, payer, docket.contractId, late, 3n * XLM));
await keeper.tick();
const reasons = keeper.state.strays.map((s) => `${s.reason} ${s.event.amount}`);
console.log(`  keeper strays: ${reasons.join(", ")}`);
if (!reasons.includes(`NoInvoiceId ${2n * XLM}`) || !reasons.includes(`LatePayment ${3n * XLM}`)) {
  throw new Error("expected both strays to be classified");
}
await expectState(docket, late, "Open");
const unaccounted = await docket.unaccounted();
console.log(`  unaccounted ${unaccounted}`);
tx("return_stray (both)", await docket.returnStray(merchant, TESTNET.token, unaccounted, payer.publicKey));
if ((await docket.unaccounted()) !== 0n) throw new Error("strays not returned");
console.log("  -> unaccounted 0");
keeper.stop();
console.log("\ne2e passed");
