import type { DocketContract } from "../contract.ts";
import { scanContract } from "../events.ts";
import { rpcServer, type Signer } from "../tx.ts";
import type { KeeperPorts } from "./runner.ts";

/** The contract's TTL threshold (contract/src/storage.rs): below it, extend_ttl changes something. */
const TTL_THRESHOLD = 432_000;

const TERMINAL = new Set(["Settled", "Voided", "Expired"]);

/** Wires the keeper to Testnet RPC and one contract instance, signing with `merchant`. */
export function rpcPorts(contract: DocketContract, merchant: Signer, deployLedger: number): KeeperPorts {
  const { config, contractId } = contract;
  const bumped = new Set<bigint>();
  return {
    deployLedger: () => deployLedger,
    async cursorLedger() {
      return (await contract.lastBooking())?.ledger ?? deployLedger;
    },
    async oldestLedger() {
      return (await rpcServer(config).getHealth()).oldestLedger;
    },
    scan: (fromLedger) => scanContract(config, contractId, fromLedger),
    simulateBook: (entries) => contract.simulateBook(merchant.publicKey, entries),
    async book(entries) {
      await contract.book(merchant, entries);
    },
    async keepAlive() {
      const count = await contract.invoiceCount();
      for (let id = 1n; id <= count; id++) {
        if (bumped.has(id)) continue;
        const invoice = await contract.invoice(id);
        const active = !TERMINAL.has(invoice.state) || invoice.held > 0n;
        if (active && (await contract.invoiceTtl(id)) < TTL_THRESHOLD) {
          await contract.extendTtl(merchant, id);
        }
        bumped.add(id);
      }
    },
  };
}
