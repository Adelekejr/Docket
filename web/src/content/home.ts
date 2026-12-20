/**
 * Every line of homepage marketing copy, in one place.
 */
export const HOME = {
  nav: {
    links: [
      { href: "#how", label: "How it works" },
      { href: "#states", label: "States" },
      { href: "#proof", label: "Proof" },
      { href: "#paying", label: "Paying" },
    ],
    cta: "Open the app",
  },
  hero: {
    kicker: "Built on Stellar Testnet",
    titleLead: "Every Stellar invoice gets ",
    titleAccent: "its own address.",
    lede: "One contract per merchant. Each invoice gets a deposit address of its own: each payment carries its invoice number, so it can be matched without a memo. For freelancers, studios and small businesses that bill in crypto on Stellar.",
    primary: "Create an invoice",
    secondary: "Watch a Testnet payment",
    fine: "Your client needs a wallet, not an account. Testnet only, no real money.",
  },
  heroCard: {
    client: "Halden & Oak Studio",
    invoice: "INV-0142",
    amount: "250.00",
    address: "WCQX7LQAHN2K5UO4YQ3MLVBXDRZTE6GHJ2KQ7PNA5SWMYL7LQAAAAAAAAAAAAAI4A2QE",
    arriving: "+250.00 XLM",
    received: "Received on-chain",
    booked: "Booked by merchant",
    example: "Example data",
  },
  how: {
    kicker: "How it works",
    title: "One contract. A line for every invoice.",
    lede: "The contract keeps one balance. The invoice number travels with each payment, so the merchant sees which line it belongs to.",
    cardTitle: "Payments find their invoice",
    cardBody: "Each payment to an invoice address carries its invoice number, so it can be matched without a memo.",
    contract: "Docket contract",
    contractId: "CDQX…7LQA",
  },
  states: {
    title: "Seven states, one at a time",
    body: "An invoice is always in exactly one state. The contract only allows the moves in its table.",
    hint: "Tap a state, or use ← → to step through.",
    items: [
      ["Open", "Created on-chain. Nothing has been recorded yet."],
      ["Partially paid", "Less than the full amount arrived by accident. The pay page shows what is still owed, and the rest can be paid through the same invoice."],
      ["Paid", "The amount recorded equals the amount due. It waits in the contract until the merchant withdraws it."],
      ["Overpaid", "More than the amount due arrived. Anyone can send the extra back to the payer with one click, and the invoice is Paid."],
      ["Settled", "The merchant withdrew the amount due. This is final."],
      ["Voided", "The merchant cancelled it before it was paid in full. Anything recorded goes back to the payer."],
      ["Expired", "Three days after the due date an unpaid invoice can be closed. Money already recorded goes back to the payer. A payment that arrives after that is not booked into the invoice: it shows under Unmatched deposits and the merchant can return it."],
    ] as const,
  },
  proof: {
    title: "Received is not the same as booked",
    body: "A payment sent to an invoice address is booked by the merchant. The Payment Proof Inspector reads the public chain in your browser, so anyone can check that booking against it.",
    chain: "Raw chain event",
    booking: "Docket booking",
    verdict: "Matches the chain",
    exampleTx: "9f2c…e41a",
    muxedNote: "to_muxed_id: the invoice number inside the W address.",
  },
  paying: {
    title: "Your client needs a wallet, not an account",
    body: "They open the link and pay through Docket's pay page. The contract moves the money and records it in the same step.",
    steps: [
      ["Open the link.", "The page reads the invoice straight from the chain."],
      ["Pay with Freighter (now Varial).", "Recorded by contract, in one transaction."],
      ["Or send to the invoice address", "from a wallet that supports this kind of address. Many cannot yet; the merchant then books it."],
    ] as const,
    hold: "Hold to pay",
    done: "Recorded by contract",
  },
  footer: "Stellar Testnet · Built for Stellar Hacks: Full Orbit",
} as const;
