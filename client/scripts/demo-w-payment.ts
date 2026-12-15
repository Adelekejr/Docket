// Sends a real CAP-84 payment to an invoice's W address on Testnet, from a fresh
// Friendbot-funded payer, the way another wallet or an exchange would.
//   npm run demo-w-payment -- <contractId> <invoiceId> [amountInStroops]
// Without an amount it sends what the invoice still owes.
import { invoiceAddress, parsePayLink } from "../src/address.ts";
import { TESTNET } from "../src/config.ts";
import { DocketContract } from "../src/contract.ts";
import { throwawayWallet } from "../src/sandbox.ts";
import { transferToInvoice } from "../src/token.ts";

const [contractArg, invoiceArg, amountArg] = process.argv.slice(2);
const link = parsePayLink(contractArg ?? "", invoiceArg ?? "");
if (!link.ok) {
  console.error("usage: npm run demo-w-payment -- <contractId> <invoiceId> [amountInStroops]");
  process.exit(1);
}
const invoice = await new DocketContract(TESTNET, link.contractId).invoice(link.invoiceId);
const amount = amountArg === undefined ? invoice.due - invoice.paid : BigInt(amountArg);
const payer = await throwawayWallet(TESTNET);
const sent = await transferToInvoice(TESTNET, payer, link.contractId, link.invoiceId, amount);
console.log(`invoice   ${link.invoiceId} (${invoice.state}, due ${invoice.due}, paid ${invoice.paid})`);
console.log(`W address ${invoiceAddress(link.contractId, link.invoiceId)}`);
console.log(`payer     ${payer.publicKey}`);
console.log(`amount    ${amount} stroops`);
console.log(`transfer  ${sent.hash}  ledger ${sent.ledger}`);
console.log("Received on-chain (unbooked). The merchant's keeper books it next.");
