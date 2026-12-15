/**
 * Checks every transaction listed in deployments/proof.json and deployments/aging.json against
 * Testnet Horizon: it exists, it succeeded, and it touched the contract it is listed under
 * (called it, deployed it, or sent the token to it or one of its W addresses).
 * Usage: npm run check-proof
 */
import { FeeBumpTransaction, StrKey, TransactionBuilder, hash, type Transaction } from "@stellar/stellar-sdk";
import proof from "../../deployments/proof.json" with { type: "json" };
import aging from "../../deployments/aging.json" with { type: "json" };
import { parseInvoiceAddress } from "../src/address.ts";
import { TESTNET } from "../src/config.ts";

interface Check {
  label: string;
  tx: string;
  contractId: string;
}

const checks: Check[] = [
  ...proof.groups.flatMap((g) => g.items.map((i) => ({ label: i.label, tx: i.tx, contractId: ("contractId" in i && i.contractId) || g.contractId }))),
  ...aging.steps.flatMap((s) => ("tx" in s && s.tx ? [{ label: `aging: ${s.step}`, tx: s.tx, contractId: aging.contractId }] : [])),
];

/** Contract id of a deploy: sha256 of the XDR HashIdPreimage (ENVELOPE_TYPE_CONTRACT_ID, from an account address). */
function deployedId(deployer: string, saltHex: string): string {
  const int = (n: number) => Uint8Array.of(0, 0, 0, n);
  const preimage = Buffer.concat([
    int(8),
    hash(Buffer.from(TESTNET.passphrase)),
    int(0),
    int(0),
    int(0),
    StrKey.decodeEd25519PublicKey(deployer),
    Buffer.from(saltHex, "hex"),
  ]);
  return StrKey.encodeContract(hash(preimage));
}

/** The JSON form (`toJSON()`) of an XDR HostFunction: addresses as strkeys, bytes as hex. */
type HostFunction = {
  upload_contract_wasm?: string;
  create_contract_v2?: { contract_id_preimage: { address: { address: string; salt: string } } };
  invoke_contract?: { contract_address: string; function_name: string; args: { address?: string }[] };
};

/** Which contract a transaction touched, read from its envelope. Null for a wasm upload. */
function touched(envelopeXdr: string): string | null {
  const parsed = TransactionBuilder.fromXDR(envelopeXdr, TESTNET.passphrase);
  const tx: Transaction = parsed instanceof FeeBumpTransaction ? parsed.innerTransaction : parsed;
  const op = tx.operations[0];
  if (op.type !== "invokeHostFunction") throw new Error(`unexpected operation ${op.type}`);
  const func = (op.func as unknown as { toJSON(): HostFunction }).toJSON();
  if (func.upload_contract_wasm) return null;
  if (func.create_contract_v2) {
    const from = func.create_contract_v2.contract_id_preimage.address;
    return deployedId(from.address, from.salt);
  }
  if (func.invoke_contract) {
    const call = func.invoke_contract;
    const target = call.contract_address;
    if (target !== TESTNET.token) return target;
    const to = String(call.args[1]?.address);
    return to.startsWith("W") ? parseInvoiceAddress(to).contractId : to;
  }
  throw new Error("unexpected host function");
}

let failed = 0;
for (const check of checks) {
  const response = await fetch(`${TESTNET.horizonUrl}/transactions/${check.tx}`);
  let verdict: string;
  if (!response.ok) verdict = `NOT FOUND (${response.status})`;
  else {
    const body = (await response.json()) as { successful: boolean; ledger: number; envelope_xdr: string };
    const contract = touched(body.envelope_xdr);
    if (!body.successful) verdict = "FAILED ON CHAIN";
    else if (contract !== null && contract !== check.contractId) verdict = `WRONG CONTRACT (${contract})`;
    else verdict = `ok, ledger ${body.ledger}`;
  }
  if (!verdict.startsWith("ok")) failed += 1;
  console.log(`${verdict.padEnd(24)} ${check.tx.slice(0, 12)}  ${check.label}`);
}
console.log(`${checks.length - failed} of ${checks.length} transactions check out.`);
if (failed) process.exitCode = 1;
