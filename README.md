# Docket

Every Stellar invoice gets its own address.

Live demo: https://docket-alpha-one.vercel.app/

**Stellar Testnet only. Testnet XLM has no real value.** Testnet-ready with a Mainnet config path.

## The problem

On Stellar, people who bill in crypto usually give every client the same wallet address and ask them to type an invoice number in the memo. Clients forget the memo, pay a little short, or pay too much. The merchant then digs through transactions by hand to work out who paid what.

## What Docket does

Docket gives every invoice its own deposit address. One Soroban contract per merchant creates the invoices, and each invoice's address is a CAP-84 muxed contract address (it starts with W): the contract's address plus the invoice number. A payment to it carries its invoice number, so it matches itself, with no memo. A client can pay on Docket's pay page, where the contract itself records the payment (Recorded by contract), or send to the W address from a wallet that supports it, which the merchant's dashboard books (Booked by merchant). The contract moves each invoice through seven states, sends an overpayment's surplus back to the payer, expires unpaid invoices, and keeps stray deposits apart so they can never touch invoice money.

CAP-84 (Protocol 30) lets a token transfer carry an invoice number inside a contract address; Docket uses that to give every invoice its own address from one contract.

## Who it is for

Freelancers, studios and small businesses that bill in crypto on Stellar. For example, a designer who bills three clients a month and no longer has to match payments by hand.

## Try it

![Docket homepage](docs/screens/home-1440.png)
![Merchant dashboard with invoices, metrics and the invoice inspector](docs/screens/dashboard-1440.png)
![Pay page on a phone, with the amount, pay buttons and the invoice's W address](docs/screens/pay-open-390.png)
![Judge Walkthrough with its scenarios](docs/screens/judge-1440.png)
![Proof page listing real Testnet transactions](docs/screens/proof-1440.png)

- **Judge Mode** (nothing to install): open [/app](https://docket-alpha-one.vercel.app/app) or [/judge](https://docket-alpha-one.vercel.app/judge) and press *Start Judge Mode*. Docket makes a temporary Testnet wallet in your tab, funds it from Friendbot and deploys your own Docket contract. The wallet disappears when you close the tab.
- **Judge Walkthrough** ([/judge](https://docket-alpha-one.vercel.app/judge)): one click per scenario, live on Testnet: exact payment, accidental short payment, overpay then surplus refund, payment to the W address (booked by the keeper), stray deposit. Each step that sends a transaction shows its hash; the keeper's booking step shows the hash of the transfer it booked. The Expired path takes 72 hours, so it is shown from real transactions recorded earlier.
- **Freighter (now called Varial)**, a desktop browser extension for Chrome, Brave, Edge and Firefox: connect it on Testnet in [/app](https://docket-alpha-one.vercel.app/app), deploy your own contract (one signature), create invoices, and pay them from the pay page.
- **Proof** ([/proof](https://docket-alpha-one.vercel.app/proof)): every real Testnet transaction this project made, and a live Payment Proof Inspector on a real W-address payment.
- **Email wallet** (optional): on [/app](https://docket-alpha-one.vercel.app/app) or a pay page, press *Sign in with email or passkey* and sign in with your email (passkey sign-in has not been verified). You get a Testnet wallet held through Privy. Fund it on Testnet, then deploy a contract or pay an invoice with it. The wallet panel (open it from your address) shows the balance and can Withdraw Testnet XLM to a `G…` address.

## How it works

**One contract per merchant, one token.** `init(merchant, token)` runs once, in the constructor, and binds the instance to one merchant and one token (native XLM). The merchant creates invoices on-chain: client name, note, amount, due date. Each invoice gets a pay link `/pay/<contractId>/<invoiceId>`, a W address and a QR code.

**Two ways to pay**, always labelled:

1. **Recorded by contract.** On Docket's pay page (Freighter, now called Varial, a desktop browser extension; or the Testnet 1-Click payer) the payer signs `pay(invoice_id, payer, amount)`. The contract moves the tokens itself and records the payment in the same transaction.
2. **Booked by merchant.** Anyone can send to the W address with the token's `transfer`, from a wallet or exchange that supports it. Sending to this kind of address needs Freighter 5.52 or newer; many wallets cannot do it yet. The contract is not called on such a deposit. The merchant's dashboard (the keeper) sees the transfer event, shows it as **Received on-chain (unbooked)**, and books it with a merchant-signed `book` call.

**States.** Open, Partially paid, Paid, Overpaid, Settled, Voided, Expired, with 23 allowed transitions written in `docs/STATE-MACHINE.md` and enforced by a pure state machine in the contract. One invoice has one amount and one payer wallet. *Partially paid* is a safety net for an accidental short payment, not a feature: the rest can be paid through the same invoice, or the merchant sends a new one. An overpayment's surplus goes back to the payer with `refund_surplus`. An unpaid invoice can expire 72 hours after its due date.

**Strays.** Money no invoice owns (sent to the plain contract address, to an unknown invoice number, after the due date, into a closed invoice) shows under **Unmatched deposits**. The merchant can send it back with `return_stray`, which is capped at `token_balance - total_held`, so it can never touch recorded invoice money.

**The keeper** is the merchant's open dashboard, not a server. It reads the contract's incoming transfer events from RPC, skips `pay` transactions (already recorded), and simulates `book` for the rest, so the contract's own rules decide what is bookable. Its cursor comes from the contract (`last_booking`), so closing the browser loses nothing. In Judge Mode it books automatically; with Freighter it is one signature per batch of up to 20. States and transitions: `docs/KEEPER.md`. The app's wallet, Judge Mode, pay-flow and walkthrough state machines: `docs/APP-STATES.md`.

## Trust model

1. **A Soroban contract cannot read past transactions or other contracts' events.** A transfer to a W address does not call our contract, so the contract cannot see it. `book` is therefore **the merchant's claim**. The contract checks what it can: the batch never exceeds `token_balance - total_held`, each `(tx_hash, event_index)` is booked once, the payer stays the same, state moves only along allowed transitions, and payouts and refunds go only to stored addresses. It cannot check that the claimed event is real.
2. **`pay` is contract-enforced.** The payer signs, the contract moves the tokens and records the payment in one transaction. If the transfer fails, nothing is recorded. Docket's pay page and Judge Mode use `pay`.
3. **The independent check is the Payment Proof Inspector, running in the visitor's browser.** It reads the public chain (RPC, then Horizon) and puts the raw transfer event next to Docket's booking: "Matches the chain" or "Does not match", or "Cannot check right now" when the chain cannot be reached. It never defaults to a green tick. The code is open, and anyone can also look the transaction up on an explorer. There is no separate verifier server: it would need a 24/7 server and would only move the trust to whoever runs it. The chain is the verifier; the Inspector reads it for you.
4. Payer protection starts once a payment is recorded. A `pay` payment is protected immediately. A W-address deposit that is not booked yet sits under the merchant-controlled `return_stray`.

## Known limits

- `book` trusts the merchant. The Proof Inspector is the check, not the contract.
- The contract has not been audited, and soroban-sdk 30.0.0 itself has not been audited, as its maintainers flag. Before real money it needs an independent audit.
- Testnet only. No Mainnet deployment, no network switch.
- `cargo audit` (run 15 Dec 2026 against the 1,650-advisory database, 227 crates in `contract/Cargo.lock`) reports 2 vulnerabilities and 2 warnings, all in crates pulled in by soroban-sdk 30.0.0's `testutils` feature, which only the tests use. `cargo tree --target wasm32v1-none -e normal` shows none of them in the deployed wasm:
  - crypto-bigint 0.5.5, RUSTSEC-2026-0387 (timing variability in constant-time operations; fixed in 0.7.6 or newer)
  - curve25519-dalek 4.1.3, RUSTSEC-2026-0620 (AVX-512 scalar multiplication bug; fixed in 5.1.0 or newer)
  - unmaintained: chrono 0.4.46 (RUSTSEC-2026-0543), paste 1.0.15 (RUSTSEC-2024-0436)

  They come from soroban-sdk itself, so we cannot upgrade them without a new soroban-sdk release.
- Client name and note are stored on-chain, so anyone can read them. The create-invoice form says so. Do not put private details in them.
- One payer wallet per invoice, one token (native XLM) per contract.
- Few wallets can send to W addresses yet. Freighter (now called Varial, a desktop browser extension) 5.52 or newer can, according to its release notes; we have not tested sending to a W address from Freighter itself.
- Freighter signing was tested with the extension built from source (5.54.0), before the Freighter to Varial rename; Freighter (now Varial) was tested by hand on the deployed site on 19 Dec 2026 with the current store version: connecting, funding on Testnet, deploying a contract, declining a signature, and paying an invoice from a second account (transaction 671a037fa44e4bdd3d6f1b8259eeaa56bd14305f14fba0be0f93bfbce18ef41f).
- **The keeper only sees the last ~7 days.** It reads events from Testnet RPC, which keeps about 7 days of history. If the dashboard was closed for longer, the keeper starts at the oldest ledger RPC still keeps, carries on, and shows a warning that older payments could not be scanned. A W-address payment that was not booked within that window can no longer be found by the keeper, so the merchant should open the dashboard at least once a week. "Rescan history" on the Deposits tab rebuilds the Unmatched deposits list, but only as far back as the same window. `pay` payments are recorded by the contract and are not affected.
- A payment sent on time to a W address can still land in Unmatched deposits if the keeper does not book it before someone calls `expire` (possible once `due_date + 72h` has passed). The merchant can then return it with `return_stray`. This follows from the trust model.
- **Email or passkey wallets are held through Privy, a third party.** The key lives with Privy; Docket never sees it. The option is optional and Testnet only, and Freighter, Judge Mode and Testnet 1-Click Pay work without it. Withdraw sends Testnet XLM to a plain `G…` address only.
- npm audit reports high-severity findings in Privy's transitive dependencies (ws, zod via WalletConnect and viem); they are denial-of-service issues, have not been checked for browser reach, and downgrading Privy would break the tested version.
- Receipts are not permanent. Invoices and bookings live in persistent storage kept alive by TTL extension (the keeper extends active records); an archived record can be restored with a restore transaction. The app shows an unreadable record as "Unavailable, restore needed", never as a state.

## Mocked or unfinished

- The homepage animations are illustrations with example data, labelled "Example data". The app itself only shows chain data.
- The Expired path in the walkthrough is shown from recorded transactions, not run live (72 hours). It was seeded on 15 Dec 2026 and finished on 18 Dec 2026 on the demo contract: both invoices expired, booking the on-time deposit was rejected, the deposit went back with `return_stray` and the short payment with `refund_paid`. Every hash is on `/judge` and `/proof` and in `deployments/aging.json`.
- Freighter (now called Varial, a desktop browser extension) signing was tested in an automated browser and, on 19 Dec 2026, by hand with the store version; see Known limits.
- Stellar Registry publish: not done.
- Email sign-in was tested by hand on the deployed site on 18 Dec 2026: signing in, funding the wallet on Testnet, paying an invoice, Withdraw, and reopening the contract. Passkey sign-in has not been verified.

## Future

USDC and other tokens (one token per contract instance), and cross-chain payments, are out of scope for the hackathon.

## On Testnet

- Demo contract: `CAU577DGR6ZQHFZEGKMOQWKDIROWYEU7HAO7MAH5KKONCJSKLTP5SJWF`
- Docket wasm hash: `e8faa05cb5d257f3ea939d7701f72aeb75f3f9570b0c1693696ebfb8f381f371`
- A real W-address payment, booked by the merchant: contract `CBG65R3MR6RYN243CG43YYMD5763VYSK45PTHVTI3GWYDHVYXVZHKR5Q`, invoice 1, transfer `d058bb5dd7b8dc91efc82018fd222f4cc13ed4df71444ea1a8e223eda594a2ed`, booking `368f29f1cb62c43fdb3a13598fc8457ae40b732a9df1f2f37ac8b2e6c3509826`.
- Every other transaction is listed in `deployments/proof.json` and on `/proof`, with explorer links.
- Backup list of every contract ID and hash above, checked against the chain: `docs/TESTNET-BACKUP.md`.

## Run it locally

Needs Node.js 22.18 or newer. One command installs, builds and starts the app:

```
npm run demo
```

Then open http://localhost:3000. The app talks to Stellar Testnet (RPC, Horizon, Friendbot) straight from the browser. There is no server of ours and no database.

- **To show the email option**, set `NEXT_PUBLIC_PRIVY_APP_ID` before building: copy `.env.example` to `web/.env.local` (or export the variable), then run `npm run demo`. A restart alone is not enough, because Next.js reads `NEXT_PUBLIC_*` values at build time.
- **`npm run smoke` needs Playwright's Chromium.** Run `npx playwright install chromium` once.
- **`npm run smoke` needs the app already running.** Run `npm run demo` in one terminal and `npm run smoke` in a second.

Environment variables (all optional, all public; see `.env.example`). No secrets are needed to run the app.

| Name | What it does | Default |
|---|---|---|
| `NEXT_PUBLIC_DOCKET_CONTRACT_ID` | Contract instance the app and scripts use | from `deployments/testnet.json` |
| `NEXT_PUBLIC_DOCKET_RPC_URL` | Soroban RPC endpoint | `https://soroban-testnet.stellar.org` |
| `NEXT_PUBLIC_PRIVY_APP_ID` | Privy App ID for the optional email or passkey wallet. A public ID, not a secret. Unset hides that option | unset (`.env.example` has the project's ID) |
| `DOCKET_MERCHANT_SECRET` | Only for `npm run keeper-book` and `npm run seed-aging`: the demo merchant's Testnet secret. Keep it in your shell, never in a file in this repo | none |
| `DOCKET_BASE_URL` | Only for `npm run smoke` | `http://localhost:3000` |

Other commands:

| Command | What it does |
|---|---|
| `npm test` | Client and web unit tests (vitest) |
| `npm run typecheck` | TypeScript, both workspaces |
| `npm run e2e` | A whole run on Testnet against a fresh instance: create, `pay`, withdraw; a W-address transfer booked by the keeper; overpay and surplus refund; a short payment; two strays returned. Prints every hash |
| `npm run smoke` | Playwright, with the app running: Judge Mode create and pay, and every live walkthrough scenario |
| `npm run check-proof` | Checks every hash in `deployments/proof.json` and `deployments/aging.json` against Horizon: it exists, it succeeded, and it touched the contract it is listed under |
| `cd contract && cargo test` | The contract's tests (Rust, soroban-sdk 30.0.0) |
| `cd contract && stellar contract build` | Builds the wasm (stellar-cli 30.0.1) |

### A real payment to an invoice's W address, by hand

1. `npm install`
2. Send a payment from a fresh Friendbot-funded payer:
   `npm run demo-w-payment -- <contractId> <invoiceId> [amountInStroops]`
   It builds the W address from the contract id and the invoice id, sends the native token's `transfer` to it, and prints the transaction hash. Without an amount it sends what the invoice still owes.
3. Book it as the merchant (needs `DOCKET_MERCHANT_SECRET` in the environment):
   `npm run keeper-book -- <contractId> <deployLedger>`
   The invoice moves to Paid, labelled Booked by merchant. Or open the dashboard: the keeper finds it.

The same payment with stellar-cli 30.0.1:

```
stellar keys generate demo-payer --network testnet --fund
stellar strkey decode <C...>     # gives the contract's 64-hex id
stellar strkey encode '{"muxed_contract":{"contract_id":"<64-hex>","id":<invoiceId>}}'
stellar contract invoke --id native --source-account demo-payer --network testnet --send=yes \
  -- transfer --from <demo-payer G...> --to <W...> --amount <stroops>
```

A classic `stellar tx new payment` to a W address is rejected by design; only the token `transfer` works.

## Repo layout

```
contract/      Soroban contract (Rust): state machine, book, pay, tests
client/        TypeScript library and scripts: config, addresses, contract calls, events, keeper
web/           Next.js app: homepage, dashboard, pay page, walkthrough, proof
deployments/   Testnet contract IDs and every recorded transaction
docs/          State machines, keeper, Testnet backup list, screenshots
```

## Licence

MIT. See `LICENSE`.
