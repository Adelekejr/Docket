# App state machines

Three small state machines run in the browser: the Freighter wallet connection, Judge Mode, and the pay flow. Each is a pure reducer `(state, event) -> state` in `client/src/flows/`, with the side effects (extension calls, Friendbot, RPC) in the web app. Every row below is a test, and every `(state, event)` pair that is not in a table is rejected: the state stays the same object.

## Wallet connection (Freighter)

| # | From | Event | To |
|---|---|---|---|
| 1 | Detecting, NoWallet, Locked, WrongNetwork, Connected, Declined, Error | NO_EXTENSION | NoWallet |
| 2 | Detecting, NoWallet, Locked, WrongNetwork, Connected, Declined, Error | LOCKED | Locked |
| 3 | Detecting, NoWallet, Locked, WrongNetwork, Connected, Declined, Error | WRONG_NETWORK | WrongNetwork |
| 4 | Detecting, NoWallet, Locked, WrongNetwork, Connected, Declined, Error | READY (address) | Connected |
| 5 | Connected | SIGN_REQUESTED | Signing |
| 6 | Signing | SIGNED | Connected |
| 7 | Signing | DECLINED | Declined |
| 8 | Signing | FAILED (message) | Error |
| 9 | Detecting, NoWallet, Locked, WrongNetwork, Connected, Declined | FAILED (message) | Error |

`Detecting` is the start state while the page asks the extension what it can do. It is an addition to the brief's list (NoWallet, Locked, WrongNetwork, Connected, Signing, Declined, Error) so the page never shows "not installed" before it has checked. A check (rows 1 to 4) is never accepted while `Signing`, so a background re-check cannot hide an open signing prompt.

The match is on the extension's API (`@stellar/freighter-api`), not its name.

| State | Message | Next step |
|---|---|---|
| Detecting | Looking for Freighter | none (skeleton) |
| NoWallet | Freighter is not installed in this browser. | Install Freighter, or use Testnet 1-Click Pay. |
| Locked | Freighter is locked or has not allowed this site yet. | Open Freighter, unlock it, then Connect. |
| WrongNetwork | Freighter is on another network. Docket runs on Testnet only. | Switch Freighter to Testnet, then try again. |
| Connected | Connected as `G…` | Pay or sign. |
| Signing | Check Freighter to approve the transaction. | Approve or reject in Freighter. |
| Declined | You declined the signature. Nothing was sent. | Try again. |
| Error | What failed, in plain words. | Try again. |

On the pay page, NoWallet (always the case on a phone) shows Testnet 1-Click Pay first and a short Freighter note below it, with no disabled Freighter button.

## Judge Mode

| # | From | Event | To |
|---|---|---|---|
| 1 | Idle | START | Funding |
| 2 | Funding | FUNDED (publicKey) | Deploying |
| 3 | Deploying | DEPLOYED (contractId, ledger) | Ready |
| 4 | Funding, Deploying | FAILED (message) | Error |
| 5 | Error | RETRY | Funding |
| 6 | any | RESET | Idle |

Judge Mode makes a fresh Testnet keypair, funds it from Friendbot and deploys a fresh Docket instance from the installed wasm hash, so every visitor gets a merchant of their own. The secret lives in memory and `sessionStorage` only, never `localStorage`, never logged and never sent anywhere. The page shows: "Temporary Testnet wallet. It disappears when you close this tab."

| State | Message | Next step |
|---|---|---|
| Idle | Try Docket with a temporary Testnet wallet. | Start Judge Mode. |
| Funding | Getting test XLM from Friendbot. | Wait. |
| Deploying | Deploying your own Docket contract on Testnet. | Wait. |
| Ready | Your Testnet merchant is ready. | Create an invoice. |
| Error | What failed (Friendbot and RPC limits are expected). | Retry. |

## Pay flow

| # | From | Event | To |
|---|---|---|---|
| 1 | Idle | PAY_WITH_TESTNET (amount) | Funding |
| 2 | Idle | PAY_WITH_FREIGHTER (amount) | Signing |
| 3 | Funding | FUNDED | Signing |
| 4 | Signing | SIGNED | Submitting |
| 5 | Submitting | CONFIRMED (hash, ledger) | Confirmed |
| 6 | Funding, Signing, Submitting | FAILED (message) | Failed |
| 7 | Signing | DECLINED | Failed |
| 8 | Failed | RETRY | Idle |
| 9 | Confirmed | RESET | Idle |

Both buttons call the contract's `pay`. Testnet 1-Click Pay funds a fresh payer from Friendbot first (row 1, then 3); Freighter goes straight to signing. A confirmed payment shows its transaction hash and "Recorded by contract". `RESET` returns to Idle after a confirmed short payment, so the rest can be paid through the same invoice.

| State | Message | Next step |
|---|---|---|
| Idle | Amount defaults to what is still owed. | Pay with Freighter or Testnet 1-Click Pay. |
| Funding | Getting test XLM for a temporary payer. | Wait. |
| Signing | Approve the payment (Freighter) or signing (temporary payer). | Approve in Freighter. |
| Submitting | Sending to Stellar Testnet. | Wait. |
| Confirmed | Payment recorded by contract, with hash. | View receipt. |
| Failed | What failed, or "You declined the signature." | Try again. |

## Judge Walkthrough

The `/judge` page runs one scenario at a time, live on Testnet, with the visitor's Judge Mode merchant and a throwaway payer (both session only). A scenario is a fixed list of steps (create, pay, transfer, wait for the keeper, refund, return). Each step is one or more real transactions or reads; the page shows every hash.

| # | From | Event | To |
|---|---|---|---|
| 1 | Idle, Done, Failed | RUN (scenario, step count) | Running, step 0, no results |
| 2 | Running | STEP_OK (result), more steps left | Running, next step |
| 3 | Running | STEP_OK (result), last step | Done |
| 4 | Running | STEP_FAILED (message) | Failed, at that step |
| 5 | Failed | RETRY | Running, same step, earlier results kept |
| 6 | any | RESET | Idle |

Any other pair is rejected and leaves the state unchanged. RUN is rejected while Running, so two scenarios never interleave on the same merchant.

| State | Message | Next step |
|---|---|---|
| Idle | Pick a scenario. Each one runs live on Testnet. | Run a scenario. |
| Running | The current step, for example "Paying 4.00 XLM with `pay`". | Wait. |
| Done | What happened, with every transaction hash and the invoice's final state. | Run another, or open it in the dashboard. |
| Failed | Which step failed and why (Friendbot and RPC limits are expected). | Retry the step. |

The Expired path cannot run live (the grace period is 72 hours). It is shown from the real transactions in `deployments/aging.json`, labelled as recorded transactions. It was seeded on 15 Dec 2026 and finished on 18 Dec 2026, once the 72 hours had passed, so every step is shown as done with its transaction (or, for the simulated `book` and the read-backs, with what the contract returned).
