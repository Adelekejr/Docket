import { invoiceLabel } from "./address.ts";
import type { Booking, DocketContract, Invoice, State } from "./contract.ts";
import type { StepResult } from "./flows/walkthrough.ts";
import { transfer, transferToInvoice } from "./token.ts";
import type { Signer } from "./tx.ts";

/** What a scenario runs against: the visitor's Judge Mode merchant and a throwaway payer. */
export interface ScenarioContext {
  contract: DocketContract;
  merchant: Signer;
  /** The session's throwaway payer, funded on first use. */
  payer(): Promise<Signer>;
  /** Invoice created by this run; set by the first step. */
  invoiceId: bigint | null;
}

interface ScenarioStep {
  title: string;
  run(ctx: ScenarioContext): Promise<StepResult>;
}

export interface Scenario {
  id: string;
  title: string;
  summary: string;
  path: "pay" | "W address" | "stray";
  steps: ScenarioStep[];
}

const XLM = 10_000_000n;
const xlm = (stroops: bigint) => `${stroops / XLM}.${(stroops % XLM).toString().padStart(7, "0").slice(0, 2)}`;
const BOOKING_WAIT_MS = 120_000;
const BOOKING_POLL_MS = 3_000;

function current(ctx: ScenarioContext): bigint {
  if (ctx.invoiceId === null) throw new Error("No invoice yet. Run the scenario from the start.");
  return ctx.invoiceId;
}

/** A state as people read it ("Partially paid", not "PartiallyPaid"). */
export function stateLabel(state: State): string {
  return state === "PartiallyPaid" ? "Partially paid" : state;
}

function summarize(invoice: Invoice): string {
  const base = `${invoiceLabel(invoice.id)} is ${stateLabel(invoice.state)}: ${xlm(invoice.paid)} of ${xlm(invoice.due)} XLM recorded`;
  if (invoice.state === "PartiallyPaid") return `${base}. Still outstanding: ${xlm(invoice.due - invoice.paid)} XLM, payable through the same invoice.`;
  if (invoice.state === "Overpaid") return `${base}. Surplus ${xlm(invoice.paid - invoice.due)} XLM waits for the payer.`;
  return `${base}.`;
}

function create(client: string, note: string, amount: bigint): ScenarioStep {
  return {
    title: `Create an invoice for ${xlm(amount)} XLM`,
    async run(ctx) {
      const dueDate = BigInt(Math.floor(Date.now() / 1000) + 7 * 86_400);
      const sent = await ctx.contract.createInvoice(ctx.merchant, { client, note, due: amount, dueDate });
      ctx.invoiceId = sent.result;
      return { note: `${invoiceLabel(sent.result)} for ${client} is Open.`, txs: [{ label: "create_invoice", hash: sent.hash }] };
    },
  };
}

function pay(amount: bigint): ScenarioStep {
  return {
    title: `Pay ${xlm(amount)} XLM`,
    async run(ctx) {
      const id = current(ctx);
      const sent = await ctx.contract.pay(await ctx.payer(), id, amount);
      const invoice = await ctx.contract.invoice(id);
      return { note: `Recorded by contract. ${summarize(invoice)}`, txs: [{ label: "pay", hash: sent.hash }] };
    },
  };
}

/**
 * Pays what is still owed. On a retry after the payment was already recorded, the invoice is Paid
 * and `pay` would be rejected, so the step reads the invoice first and sends nothing in that case.
 */
function payRest(amount: bigint): ScenarioStep {
  return {
    title: `Pay the remaining ${xlm(amount)} XLM`,
    async run(ctx) {
      const id = current(ctx);
      const before = await ctx.contract.invoice(id);
      if (before.state === "Paid" && before.paid === before.due) {
        return { note: `The remaining payment is already recorded. ${summarize(before)}`, txs: [] };
      }
      return pay(amount).run(ctx);
    },
  };
}

/** Waits for the open dashboard's keeper to book the W-address transfer; returns the invoice and that booking. */
async function waitForBooking(ctx: ScenarioContext, id: bigint): Promise<{ invoice: Invoice; booking: Booking }> {
  const deadline = Date.now() + BOOKING_WAIT_MS;
  while (Date.now() < deadline) {
    const bookings = await ctx.contract.bookings(id);
    const booking = bookings.find((b) => b.source === "Book");
    if (booking) return { invoice: await ctx.contract.invoice(id), booking };
    await new Promise((resolve) => setTimeout(resolve, BOOKING_POLL_MS));
  }
  throw new Error("The keeper has not booked it yet. Keep this tab open and retry this step.");
}

export const SCENARIOS: Scenario[] = [
  {
    id: "exact",
    title: "Exact payment",
    summary: "The payer pays the full amount through Docket's pay page. The merchant withdraws it.",
    path: "pay",
    steps: [
      create("Lumen Bakery Co.", "Walkthrough: exact payment", 10n * XLM),
      pay(10n * XLM),
      {
        title: "Merchant withdraws",
        async run(ctx) {
          const id = current(ctx);
          const sent = await ctx.contract.withdraw(ctx.merchant, id);
          return { note: summarize(await ctx.contract.invoice(id)), txs: [{ label: "withdraw", hash: sent.hash }] };
        },
      },
    ],
  },
  {
    id: "short",
    title: "Accidental short payment",
    summary: "The payer sends less than the amount due by mistake, then pays the rest through the same invoice.",
    path: "pay",
    steps: [create("Mira Kovač", "Walkthrough: accidental short payment", 10n * XLM), pay(4n * XLM), payRest(6n * XLM)],
  },
  {
    id: "overpay",
    title: "Overpay, then surplus refund",
    summary: "The payer sends too much. Anyone can send the extra back to the payer; the invoice is Paid.",
    path: "pay",
    steps: [
      create("Northwind Print", "Walkthrough: overpay", 10n * XLM),
      pay(13n * XLM),
      {
        title: "Refund the surplus to the payer",
        async run(ctx) {
          const id = current(ctx);
          const sent = await ctx.contract.refundSurplus(ctx.merchant, id);
          return { note: `3.00 XLM went back to the payer. ${summarize(await ctx.contract.invoice(id))}`, txs: [{ label: "refund_surplus", hash: sent.hash }] };
        },
      },
    ],
  },
  {
    id: "waddress",
    title: "Payment to the W address",
    summary:
      "The payer sends to the invoice's W address with a token transfer, as another wallet would. The contract is not called. The keeper (your open dashboard, which watches for deposits to W addresses) books it.",
    path: "W address",
    steps: [
      create("Halden & Oak Studio", "Walkthrough: W-address payment", 5n * XLM),
      {
        title: "Send 5.00 XLM to the invoice's W address",
        async run(ctx) {
          const id = current(ctx);
          const sent = await transferToInvoice(ctx.contract.config, await ctx.payer(), ctx.contract.contractId, id, 5n * XLM);
          return { note: `Received on-chain (unbooked). ${summarize(await ctx.contract.invoice(id))}`, txs: [{ label: "transfer to W address", hash: sent.hash }] };
        },
      },
      {
        title: "Keeper books it",
        async run(ctx) {
          const { invoice, booking } = await waitForBooking(ctx, current(ctx));
          // The scenario does not see the keeper's own book transaction, so it shows the transfer that was booked.
          const txs = booking.txHash ? [{ label: "booked transfer", hash: booking.txHash }] : [];
          return { note: `Booked by merchant. ${summarize(invoice)} Check it in the dashboard's Proof Inspector.`, txs };
        },
      },
    ],
  },
  {
    id: "stray",
    title: "Stray deposit",
    summary: "Money sent to the plain contract address carries no invoice number. It shows under Unmatched deposits and the merchant sends it back.",
    path: "stray",
    steps: [
      {
        title: "Send 2.00 XLM to the plain contract address",
        async run(ctx) {
          const sent = await transfer(ctx.contract.config, await ctx.payer(), ctx.contract.contractId, 2n * XLM);
          const unaccounted = await ctx.contract.unaccounted();
          return { note: `No invoice owns it. Unaccounted in the contract: ${xlm(unaccounted)} XLM.`, txs: [{ label: "transfer to contract", hash: sent.hash }] };
        },
      },
      {
        title: "Merchant returns it with return_stray",
        async run(ctx) {
          const payer = await ctx.payer();
          const sent = await ctx.contract.returnStray(ctx.merchant, ctx.contract.config.token, 2n * XLM, payer.publicKey);
          const unaccounted = await ctx.contract.unaccounted();
          return { note: `2.00 XLM went back to the payer. Unaccounted now: ${xlm(unaccounted)} XLM.`, txs: [{ label: "return_stray", hash: sent.hash }] };
        },
      },
    ],
  },
];
