// Runs the merchant's keeper once against one contract and books what it finds,
// signing with DOCKET_MERCHANT_SECRET. The dashboard does the same in the browser.
//   npm run keeper-book -- <contractId> <deployLedger>
import { readFileSync } from "node:fs";
import { Keypair, StrKey } from "@stellar/stellar-sdk";
import { TESTNET } from "../src/config.ts";
import { DocketContract } from "../src/contract.ts";
import { rpcPorts } from "../src/keeper/ports.ts";
import { KeeperRunner } from "../src/keeper/runner.ts";
import { keypairSigner } from "../src/tx.ts";

const [contractId, ledgerArg] = process.argv.slice(2);
if (!StrKey.isValidContract(contractId ?? "") || !/^[1-9][0-9]*$/.test(ledgerArg ?? "")) {
  console.error("usage: npm run keeper-book -- <contractId> <deployLedger>");
  process.exit(1);
}
const secret = process.env.DOCKET_MERCHANT_SECRET;
if (secret === undefined) throw new Error("DOCKET_MERCHANT_SECRET is not set");

// The aging evidence needs its on-time W deposit left unbooked until it expires.
const aging = JSON.parse(readFileSync(new URL("../../deployments/aging.json", import.meta.url), "utf8"));
const expired = aging.steps.some((s: { step: string }) => s.step.startsWith("expire (unbooked"));
if (aging.contractId === contractId && !expired) {
  throw new Error("refusing: this instance holds the unbooked aging deposit (deployments/aging.json)");
}

const merchant = keypairSigner(Keypair.fromSecret(secret));
const contract = new DocketContract(TESTNET, contractId);
const ports = rpcPorts(contract, merchant, Number(ledgerArg));
const keeper = new KeeperRunner(
  {
    ...ports,
    async book(entries) {
      const sent = await contract.book(merchant, entries);
      for (const e of entries) console.log(`booked INV ${e.id} ${e.amount} from ${e.txHash}#${e.eventIndex}`);
      console.log(`book tx  ${sent.hash}  ledger ${sent.ledger}`);
    },
  },
  { autoBook: true, onChange: () => undefined },
);
await keeper.start();
for (const stray of keeper.state.strays) {
  console.log(`stray    ${stray.reason} ${stray.event.amount} in ${stray.event.txHash}#${stray.event.eventIndex}`);
}
console.log(`keeper   ${keeper.state.status}${keeper.state.error === null ? "" : ": " + keeper.state.error}`);
keeper.stop();
