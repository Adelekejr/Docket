import aging from "../../deployments/aging.json" with { type: "json" };
import proof from "../../deployments/proof.json" with { type: "json" };

/** Real Testnet transactions we made, as listed in deployments/proof.json. */
export interface ProofItem {
  label: string;
  tx: string;
  contractId?: string;
}

export interface ProofGroup {
  title: string;
  note: string;
  contractId: string;
  items: ProofItem[];
}

export const PROOF: { inspect: { title: string; contractId: string; invoiceId: number }; groups: ProofGroup[] } = proof;

/** A step of the Expired path seeding (deployments/aging.json); `tx` is absent on read-backs. */
export interface AgingStep {
  step: string;
  at: string;
  tx?: string;
  ledger?: number;
  detail: Record<string, unknown>;
}

export const AGING: { contractId: string; dueDate: number; expireAfter: number; steps: AgingStep[] } = aging;

/** The finishing steps of the Expired path, in order, as seed-aging names them. */
export const AGING_FINISH = [
  "expire (unbooked W payment)",
  "expire (short payment)",
  "book of the on-time deposit after expiry: rejected (simulated)",
  "return_stray to the payer",
  "refund_paid (short payment)",
];
