import aging from "../../deployments/aging.json" with { type: "json" };
import proof from "../../deployments/proof.json" with { type: "json" };

/** Real Testnet transactions we made, as listed in deployments/proof.json. */
interface ProofItem {
  label: string;
  tx: string;
  contractId?: string;
}

interface ProofGroup {
  title: string;
  note: string;
  contractId: string;
  items: ProofItem[];
}

export const PROOF: { inspect: { title: string; contractId: string; invoiceId: number }; groups: ProofGroup[] } = proof;

/** A step of the Expired path seeding (deployments/aging.json); `tx` is absent on read-backs. */
interface AgingStep {
  step: string;
  at: string;
  tx?: string;
  ledger?: number;
  detail: Record<string, unknown>;
}

export const AGING: { contractId: string; steps: AgingStep[] } = aging;
