# Docket: build brief for Claude Code

Owner: Hammed Adeleke (solo builder, time zone Africa/Lagos, UTC+1). He works from his phone, so keep your end-of-phase reports short and readable on a small screen.

You are building Docket for a hackathon. You work in your own repo and terminal. Another assistant will review everything you build after each phase, so write things down, run things for real, and never claim a result you did not see.

This file is the brief. The locked plan, `docket-build-plan.md`, sits next to it in the repo root. Read both fully before you write any code. They are meant to agree. If you find a place where they do not, the plan wins: follow it and tell Hammed about the difference at your next stop point.

---

## 1. Non-negotiable rules

1. **$0 budget.** Stellar Testnet, free public RPC, Friendbot, Vercel Hobby. No paid APIs, no paid services, no 24/7 server, no database. Moving to Mainnet later must be a config change plus a redeploy, nothing more. But **Testnet is the only network for this hackathon**: no Mainnet deploy, no real funds, no network switch in the app.
2. **State machine first.** Every part of Docket that has states (the contract, the keeper, the wallet connection, the pay flow) gets its states, allowed transitions and rejections written down in a doc and tested before the feature code around it. Docs go in `docs/` and are committed before the code that uses them.
3. **Clean code.** No dead code, no commented-out code, no leftover scaffolding, no TODO litter, no unused exports or files. No dependency that is not listed in section 13 unless you ask first. Small modules with one job each. Names that say what the thing is.
4. **Responsive for real.** It must work well on Android phones, iPhones, tablets, and a wide desktop. Desktop gets a proper wide layout (sidebar, side panels, multi-column), not a stretched phone screen. Check 390, 820 and 1440 px wide at minimum.
5. **Local time zones.** Every time shown in the UI is formatted in the visitor's own time zone (use `Intl.DateTimeFormat` with the browser's zone and show the zone name or offset where it matters). Never hard-code West African time. Store and exchange times as unix seconds.
6. **Phases with stop points.** Work one phase at a time (section 14). When a phase is finished: run every test and build, commit, tag, write the PROGRESS.md entry, report, and **stop**. Do not start the next phase until Hammed tells you to.
7. **Repo stays private.** Never make the repo public. Never deploy anything publicly (a Vercel deploy counts), never post anywhere, never submit anything on DoraHacks. Hammed has to say yes first, in words, for each of those. If you think one is needed, ask and wait.
8. **Secrets never get committed.** Use env files and `.gitignore`. Only `NEXT_PUBLIC_*` values that are safe to expose go in `.env.example`. Testnet throwaway keys live in the stellar-cli keystore or an untracked file, never in git.
9. **Honest results.** PROGRESS.md and your reports list only tests and commands you actually ran, with their real outcome. If something did not work, say so. If something is unverified, label it "not verified".
10. **Follow the hackathon rules** (section 2). Only work done inside the window counts. Do not paste in code from other projects. Commits carry their real timestamps; never backdate.
11. **Do not invent marketing claims.** Homepage and README copy that Hammed has not approved is placeholder. Flag it (section 12). Do not write "any wallet", "audited", "trustless", "production-ready", "bank-grade" or similar. Never call `book` attribution trustless, and never say the contract is audited.
12. **Example data uses neutral, random global names**: for example Halden & Oak Studio, Lumen Bakery Co., Mira Kovač, Northwind Print, Tavi Rentals. Never Nigeria-specific names, places or goods in demo data, seed data, tests or screenshots.
13. **Design bar is high.** Premium, hand-made, restrained. Never a generic, flat, basic or "AI template" look. You may study the quality of merged.devhub.forum and kovenra.vercel.app but never copy their layout, structure or look.
14. **Commit after each passing test group**: the transition tests, the rejection tests, the matrix, the `pay` tests, the Expired tests, the accounting tests, the security tests, and each later piece of work. Only commits made inside the build window count, so unmade commits are lost evidence. Never backdate.
15. **Never bend the spec to make a test pass.** Do not change a rule, row, guard, invariant or locked decision in this brief or the plan to get a test green or the code to compile. Stop, write the conflict in PROGRESS.md under "Deviations", and ask Hammed before going a different way. Carry on only with work that does not depend on the answer.
16. **Keep your own token use low.** Hammed's Claude limits are tight. Do not paste huge logs into the chat, do not re-read files you just wrote, batch related edits into one pass, and prefer running a command over describing it.

---

## 2. The hackathon

Stellar Hacks: Full Orbit on DoraHacks: https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail

- Build window opened Mon 14 Dec 2026, 17:00 WAT (16:00 UTC). Deadline Tue 29 Dec 2026, 21:00 WAT (20:00 UTC). **Our target is to submit on Mon 28 Dec**, which leaves a day of buffer.
- Judging, 100 points: working product 30, innovation 25 (new for Stellar, or a real twist), market fit 25, code quality 20. Judges clone the repo, build it, run it, and check on-chain references. Anything they cannot confirm counts as not done.
- The repo must be public and have a README (what it is, who it is for, how to run, what is mocked or unfinished). It needs something running on Stellar Testnet with contract IDs or transaction hashes, and a "How to run" section (or AGENTS.md) with env var names (no secrets) and one command that starts the demo. A demo video is optional.
- Only work done inside the window is scored. The repo as it stands at the deadline is judged. Fake or borrowed on-chain evidence is grounds for disqualification, so every transaction hash we show must be one we made.
- Solo entry is allowed.

---

## 3. What Docket is

On Stellar, people who invoice in crypto usually share one wallet address and ask the client to type an invoice number in the memo. Clients forget it, pay a little short, or overpay, and the merchant digs through transactions to match payments by hand.

Docket gives **every invoice its own deposit address** from **one Soroban contract per merchant**. The contract handles **one token** (native XLM in v1), fixed when the contract is set up.

- The merchant fills in a form (client name, note, amount, due date). There is no invoice upload. Docket creates the invoice on-chain and gives back a link `/pay/[contractId]/[invoiceId]`, a deposit address and a QR code.
- The deposit address is a **CAP-84 muxed contract address**, a strkey that starts with **W**, built from the merchant's contract ID plus the invoice's u64 ID. It is the **W** form only. The **M** form is a different thing (a muxed classic G account) and Docket does not use it.
- There are **two ways to pay**, and the UI always says which one a payment used:
  1. **Docket's pay page** (Freighter, or the built-in Judge Mode payer) calls the contract's `pay(invoice_id, payer, amount)`. The payer signs, the contract moves the tokens itself with the token's `transfer` and records the payment in the same transaction. The contract enforces it. Label: **Recorded by contract**.
  2. **A transfer to the W address from another wallet or an exchange.** The contract is not called on such a deposit and cannot see it. The merchant's **keeper** (their open dashboard) reads the transfer event and calls `book`, which writes the payment into the contract's ledger. Label: **Booked by merchant**. Until then it shows as **Received on-chain (unbooked)**.
- Then the invoice moves through its states on-chain, and the merchant withdraws or refunds with one click. The wallet is the merchant's account and payers need no account.
- **One payer wallet per invoice.**

The one-line pitch (placeholder until Hammed approves wording): every Stellar invoice gets its own address.

**One invoice, one amount, one address.** If merchant and client agree to split a payment, the merchant sends separate invoices. Part payments and due-date extensions are not features, and Docket is not advertised as partial-payment billing. `PartiallyPaid` is only a safety net so an accidental short payment is tracked, not lost. When a payment is short, the pay page says what is still outstanding and that the rest can be paid through the same invoice, or the merchant can send a new one. The walkthrough calls it "accidental short payment", never "partial pay".

Why it is a gap: Openrail is a NEAR project that gives each invoice its own account. Docket uses the Stellar-only trick of one shared balance with the invoice number carried in the event, plus a contract-enforced `pay`. No invoicing product on W addresses was found; that search was not exhaustive.

### Out of scope

Fiat on and off ramps, bank payouts, KYC, tax, recurring billing, swaps, any token other than XLM (USDC is a post-hackathon extension), cross-chain payments, email or SMS reminders, multi-asset invoices, user accounts and passwords, an off-chain database, a 24/7 indexer or verifier server, a custom token, multi-payer invoices and pro-rata refunds, and any Mainnet deployment. If you are tempted to add any of these, don't.

**Testnet only.** Testnet is the only network for this hackathon. No Mainnet deploy, no real funds, and no network switch in the app. The config stays Mainnet-ready. Hammed reviews Mainnet only after Testnet is fully done and tested, and not before he says so.

---

## 4. Verified facts about CAP-84 (checked live on Testnet, 12 Dec 2026)

- Testnet RPC reports protocol 30. Required versions: **soroban-sdk 30.0.0**, **stellar-cli >= 30.0.1**, **@stellar/stellar-sdk >= 17.5.0**, all pinned to exact versions (section 13). 17.3.0 was the first JS SDK to parse W; in v17 the base library is bundled, so there is no separate stellar-base dependency. soroban-sdk 30 is flagged not yet audited.
- W strkey: prefix W, version byte 0xB0, payload 40 bytes (32-byte contract ID, then the 8-byte big-endian u64), plus CRC16. JS: `StrKey.encodeMuxedContract`, `StrKey.decodeMuxedContract`, `Address.muxedContract(bytes40)`, `Address.fromString` parses it back. Rust: `MuxedAddress` with `address()`, `id() -> Option<u64>`, `to_strkey()`. The Rust side is from docs and has not been compiled by us yet. Check it for real in Phase 1.
- Classic Payment and Path Payment reject W destinations. Only a Soroban token `transfer` to a `MuxedAddress` works. So there is no "pay in one asset, settle in another".
- The stellar CLI can send to a W address and build one. Confirmed on Testnet with stellar-cli 30.0.1 (tx `97c033db50ab4f3895c56d3709b9b763cc0d882d465c7ad47454c3c2c4fedb52`, ledger 6252956: 2.5 XLM to a W with id 104; the event carried `to_muxed_id` 104). Build: `stellar strkey encode '{"muxed_contract":{"contract_id":"<64-hex>","id":104}}'` (`stellar strkey decode <C...>` gives the hex). Send: `stellar contract invoke --id native --source-account <identity> --network testnet --send=yes -- transfer --from <G...> --to <W...> --amount <stroops>`. The classic `stellar tx new payment` to a W address is rejected, by CAP-84 design.
- A transfer to a W address moves the balance to the plain contract address. The ID is not stored; it only appears in the event. **The contract is never called on deposit.**
- Real event we saw: sent 1 XLM from a throwaway account to a W address with id 424242. Topics `["transfer", from G..., to C..., "native"]`. Data `{ amount: 10000000, to_muxed_id: 424242 }`. The fourth topic is the asset string ("native" or "USDC:ISSUER"). Horizon shows the same id as `destination_muxed_id` "424242" on the operation's `asset_balance_changes` (not in effects). Tx `6e953ba081ef3a7b8c9149ff3d4af637a7657249d2ddbd1d14aa9eb485fedf48`, ledger 6216642. Do not reuse this as Docket evidence; it is only the shape.
- A muxed address cannot be a Soroban storage key. Store the u64 and the plain contract address separately.
- Anyone can send to any ID, to no ID, or send the wrong token. Those funds are strays (section 5).
- **A contract cannot read past transactions or other contracts' events.** That is why a transfer to a W address needs a merchant-signed `book`, and why `book` is a claim. A contract that moves the tokens itself (`pay`) has no such gap.
- A transfer event has four topics. An event filter with three wildcards matches nothing. Filter by contract ID and parse, or use `["transfer", "*", <C address>, "*"]`.
- Public Testnet RPC keeps events for about **7 days** (ledgerRetentionWindow 120960). Horizon keeps history.
- Friendbot, soroban-testnet.stellar.org and Horizon testnet answer CORS preflight, so the browser can call them directly.
- Ledgers can close within the same second (CAP-88), so whole-second timestamps are not unique per ledger. Compare deadlines with `<=` and `>` on whole seconds and never rely on uniqueness.
- Vercel Hobby cron runs once a day at most, so the keeper cannot be a cron job.
- Freighter 5.52.0 added sending to W addresses (release notes only, not run by us). Current is 5.54.x. Freighter is being renamed Varial, so match on the extension's API, not its name.
- Not yet verified by us: a compiled contract on soroban-sdk 30.0.0, Freighter sending to W live, Stellar Registry publish, Circle USDC faucet, the exact Horizon endpoint for listing a contract's incoming transfers. Treat each as a risk and check it early in the phase that needs it.

---

## 5. State machine (per invoice)

Write this into `docs/STATE-MACHINE.md` as the very first commit of the repo, then build the contract to match it. Every row becomes a test. The locked plan (`docket-build-plan.md`) has the same table; they must match.

**Constants.** `GRACE_PERIOD_SECS = 259_200` (72 hours after `due_date`). `MAX_BOOK_BATCH = 20`.

**Fields per invoice.** `id: u64` (sequential from 1, equal to the muxed ID, shown as INV-0001 style), `client: String` (max 48 bytes), `note: String` (max 96 bytes), `due: i128` (amount, > 0), `due_date: u64` (unix seconds), `created_at: u64`, `state`, `payer: Option<Address>`, `paid: i128`, `held: i128`. The token and the merchant are properties of the contract, not of the invoice.

- **held** is what the contract currently owes for this invoice: recorded and not yet withdrawn or refunded.
- **paid** is the net amount recorded for the invoice. Every `pay` and `book` adds to it. It only goes down in `refund_surplus`, which resets it to `due`. `withdraw` and `refund_paid` leave `paid` unchanged and only set `held` to 0.
- **surplus** is derived, never stored: `paid - due` while the invoice is Overpaid, and 0 otherwise. The contract has no surplus field.
- **total_held** is the running sum of `held` over all invoices. Every row that changes `held` changes `total_held` by the same amount: up in rows 2 to 15, down in rows 16, 17, 22 and 23, unchanged in rows 1 and 18 to 21.
- Client name and note are stored on-chain, so they are public. The create-invoice form must say so.
- Each recorded payment is stored as a `Booking { source, amount, from, paid_at, ledger, tx_hash: Option<BytesN<32>>, event_index: Option<u32> }`. `source` is `Pay` or `Book`. `paid_at` is the ledger time. For `pay` the contract cannot know its own transaction hash, so `tx_hash` and `event_index` are empty; the UI finds the transaction through the `PaymentRecorded` event.

### States

| State | Meaning | Terminal |
|---|---|---|
| Open | Created, nothing recorded (paid = 0) | no |
| PartiallyPaid | 0 < paid < due (safety net for an accidental short payment) | no |
| Paid | paid == due, merchant has not withdrawn | no |
| Overpaid | paid > due, surplus not yet refunded | no |
| Settled | Merchant withdrew `due` (held = 0, paid == due) | yes |
| Voided | Merchant cancelled before full payment (paid < due) | yes once held = 0 |
| Expired | Marked by `expire` once now > due_date + 72h; only an invoice with paid < due can get here | yes once held = 0 |

### Global `book` guard

Every `book` entry, for rows 2 to 9, must satisfy all of these or the whole call fails:

- the merchant signed;
- the batch has at most `MAX_BOOK_BATCH` entries;
- `amount > 0`;
- `paid_at <= due_date` of that invoice (late payments are strays);
- the `(tx_hash, event_index)` pair was never booked before;
- the running batch total stays within `token_balance - total_held` (check each entry in order against what is left after the earlier entries in the same call);
- `from == payer` once a payer is recorded. The first booking records the payer;
- all arithmetic is checked (`i128`). Overflow is an error.

`book` never checks the current time. Whether the invoice is still bookable depends on its state and on `paid_at`, not on `now`. `book` is the merchant's **claim** that a transfer happened: the contract cannot read past transactions, so it cannot check the claim against the chain.

### Global `pay` guard

Every `pay(invoice_id, payer, amount)` call, for rows 10 to 15, must satisfy all of these or the whole call reverts:

- `payer.require_auth()`;
- the invoice is in Open or PartiallyPaid;
- `now <= due_date`;
- `amount > 0`;
- `payer` equals the recorded payer once one is recorded. The first payment records the payer;
- all arithmetic is checked;
- the contract's own call to the token's `transfer(payer -> contract, amount)` succeeds. If it fails, nothing is recorded.

`pay` is contract-enforced: there is no claim to check.

### The 23 allowed transitions

| # | From | To | Call | Extra guard (on top of the global book / pay guard) | Effect |
|---|---|---|---|---|---|
| 1 | none | Open | create_invoice | merchant signs, due > 0, due_date > now, strings within length caps | invoice created with paid = 0, held = 0, id = next |
| 2 | Open | PartiallyPaid | book | 0 < amount < due | held = paid = amount, payer recorded |
| 3 | Open | Paid | book | amount == due | held = paid = amount, payer recorded |
| 4 | Open | Overpaid | book | amount > due | held = paid = amount, payer recorded |
| 5 | PartiallyPaid | PartiallyPaid | book | paid + amount < due | held and paid += amount |
| 6 | PartiallyPaid | Paid | book | paid + amount == due | held and paid += amount |
| 7 | PartiallyPaid | Overpaid | book | paid + amount > due | held and paid += amount |
| 8 | Paid | Overpaid | book | amount > 0 | held and paid += amount |
| 9 | Overpaid | Overpaid | book | amount > 0 | held and paid += amount |
| 10 | Open | PartiallyPaid | pay | 0 < amount < due | tokens move payer to contract; held = paid = amount, payer recorded |
| 11 | Open | Paid | pay | amount == due | tokens move; held = paid = amount, payer recorded |
| 12 | Open | Overpaid | pay | amount > due | tokens move; held = paid = amount, payer recorded |
| 13 | PartiallyPaid | PartiallyPaid | pay | paid + amount < due | tokens move; held and paid += amount |
| 14 | PartiallyPaid | Paid | pay | paid + amount == due | tokens move; held and paid += amount |
| 15 | PartiallyPaid | Overpaid | pay | paid + amount > due | tokens move; held and paid += amount |
| 16 | Overpaid | Paid | refund_surplus | anyone may call (Overpaid means paid > due) | sends paid - due to the recorded payer; paid = due, held = due |
| 17 | Paid | Settled | withdraw | anyone may call | sends due (all of held) to the merchant; held = 0, paid unchanged |
| 18 | Open | Voided | void | merchant signs | marks voided; paid and held unchanged (both 0) |
| 19 | PartiallyPaid | Voided | void | merchant signs | marks voided; paid and held unchanged |
| 20 | Open | Expired | expire | anyone may call, now > due_date + 72h | marks expired; paid and held unchanged (both 0) |
| 21 | PartiallyPaid | Expired | expire | anyone may call, now > due_date + 72h | marks expired; paid and held unchanged |
| 22 | Voided | Voided | refund_paid | anyone may call, held > 0 | sends held to the recorded payer; held = 0, paid unchanged |
| 23 | Expired | Expired | refund_paid | anyone may call, held > 0 | sends held to the recorded payer; held = 0, paid unchanged |

**A payment that arrives after expiry** is not booked into the invoice. Once an invoice is Expired, `book` is rejected whatever the payment's `paid_at` or payer, and `pay` is rejected too. The money is already in the contract's balance, so it counts as unallocated and shows under **Unmatched deposits**. The merchant can leave it there or send it back with `return_stray` (capped at `token_balance - total_held`). This also covers a payment sent on time to a W address that the keeper had not booked before someone called `expire` (possible once `due_date + 72h` has passed): until then it can still be booked, after that it cannot. Money booked before expiry is not affected: it stays held and the payer recovers it through row 23.

One invoice may hold recorded payments from both `pay` and `book`. They must come from the same payer wallet.

### Rejections (each one is a test)

- `book` into Voided or Settled: rejected (the money is a stray).
- `book` into Expired, whatever the `paid_at` or payer: rejected (the deposit stays unallocated, a stray).
- `book` twice with the same `(tx_hash, event_index)`.
- `book` with `amount <= 0`, a batch total above `token_balance - total_held`, or more than `MAX_BOOK_BATCH` entries.
- `book` from a wallet other than the recorded payer (any state): the extra is a stray.
- `book` with `paid_at > due_date` on every book row (2 to 9), tested once per row.
- `book` called by anyone but the merchant.
- `pay` on Paid, Overpaid, Settled, Voided or Expired: one test per state.
- `pay` after the due date, on both Open and PartiallyPaid.
- `pay` with `amount <= 0`.
- `pay` from a wallet other than the recorded payer.
- `pay` without the payer's authorisation.
- `pay` where the token transfer fails: the whole call reverts, no state change, no booking.
- `pay` with an amount that would overflow `paid`, `held` or `total_held`.
- `withdraw` from any state except Paid (including a second withdraw).
- `refund_surplus` from any state except Overpaid.
- `refund_paid` from any state except Voided or Expired, or when `held == 0`.
- `expire` before `due_date + 72h`, or from Paid, Overpaid, Settled, Voided, or an already Expired invoice.
- `void` from Paid, Overpaid, Settled, Expired, or an already Voided invoice.
- `return_stray` above its cap, or by anyone but the merchant.
- `create_invoice` with `due <= 0`, `due_date <= now`, strings over the caps, or by anyone but the merchant.
- Any call on an unknown invoice id.
- `init` twice, any change of merchant or token after `init`, and any call on an uninitialised contract.

### Invariants (checked after every call in tests)

Write a helper `assert_invariants` and call it at the end of every test.

1. The sum of `held` over **all** invoices (including Voided and Expired invoices still waiting for `refund_paid`) equals `total_held`.
2. `total_held <= real token balance` (the contract's one token).
3. `paid` never decreases except in `refund_surplus`, which sets it to `due`. `withdraw` and `refund_paid` never change it.
4. Each `(tx_hash, event_index)` is booked at most once.
5. `held <= paid` always. While an invoice is Open, PartiallyPaid, Paid or Overpaid, `held == paid`. In Settled, `held == 0`. In Voided or Expired, `held == paid` until `refund_paid`, then `held == 0`.
6. `paid` matches the state: Open has `paid == 0`; PartiallyPaid, Voided and Expired have `paid < due` (and PartiallyPaid has `paid > 0`); Paid and Settled have `paid == due`; Overpaid has `paid > due`. Surplus is never stored: it is `paid - due` in Overpaid and 0 otherwise.

### Stray deposits

Money the contract holds that no invoice owns: a W address with an unknown id, a plain contract address, the wrong token, a second wallet, a payment with `paid_at > due_date`, a payment into a Voided, Settled or Expired invoice, and a W-address payment sent on time that was not booked before the invoice expired. The dashboard lists these under **Unmatched deposits**. `return_stray(token, amount, to)` is merchant-signed. For the contract's own token it is capped at `token_balance - total_held`, so it can never touch recorded invoice money. Any other token has nothing held, so it can be returned in full. The transfer inside a `pay` call is **not** a stray: the keeper skips any transaction that carries the contract's own `PaymentRecorded` event.

### Trust model (goes in the README under its own heading, in this order)

1. **A Soroban contract cannot read past transactions or other contracts' events.** A transfer to a W address does not call our contract, so the contract cannot see it. `book` is therefore **the merchant's claim**. The contract checks what it can: the batch never exceeds `token_balance - total_held`, each `(tx_hash, event_index)` is booked once, the payer stays the same, state moves only along allowed transitions, and payouts and refunds go only to stored addresses. It cannot check that the claimed event is real. Never describe `book` attribution as trustless.
2. **`pay` is contract-enforced.** The payer signs, the contract moves the tokens and records the payment in one transaction. If the transfer fails, nothing is recorded. Docket's pay page and Judge Mode use `pay`.
3. **The independent check is the Payment Proof Inspector, running in the visitor's browser.** It reads the public chain (RPC, then Horizon) and puts the raw transfer event next to Docket's booking: "Matches the chain" or "Does not match". The code is open and anyone can also look the transaction up on an explorer. There is **no separate verifier server**: it would break the $0 and no-24/7-server rules and would only move the trust to whoever runs it. The chain is the verifier; the Inspector reads it for you.
4. Payer protection starts once a payment is recorded. A `pay` payment is protected immediately. A W-address deposit that is not booked yet sits under the merchant-controlled `return_stray`.

---

## 6. Contract

Rust, one contract in `contract/`. **Single-merchant, single-token instance**: `init(merchant, token)` binds it to one merchant and one token (native XLM in v1). Both are immutable afterwards. One contract still gives that merchant unlimited W addresses, and no cross-merchant balance mixing exists by construction.

Prefer the constructor (`__constructor`) for `init`, so deploy and init are one atomic step that nobody can front-run. If it ends up a separate call, it needs the merchant's auth and works exactly once.

### Structure

Keep the state machine as a pure module (`machine.rs`): a function that takes the invoice state plus an event (book or pay with the amounts, refund_surplus, withdraw, void, expire, refund_paid) and returns the new state and effects or a typed rejection. No storage, no Env. The contract functions load data, call it, then store and move tokens. This is what makes the state-by-call matrix testable without a ledger.

### Interface

| Function | Caller | Purpose |
|---|---|---|
| `init(merchant: Address, token: Address)` | deployer, once | binds the instance to one merchant and one token |
| `create_invoice(client: String, note: String, due: i128, due_date: u64) -> u64` | merchant | creates the next invoice in Open, returns its id |
| `pay(invoice_id: u64, payer: Address, amount: i128)` | payer | payer signs; the contract transfers the token payer to contract and records the payment atomically |
| `book(entries: Vec<BookEntry>)` | merchant (keeper) | books transfer events the merchant claims happened. `BookEntry { id: u64, amount: i128, from: Address, paid_at: u64, tx_hash: BytesN<32>, ledger: u32, event_index: u32 }`. At most `MAX_BOOK_BATCH` entries; all-or-nothing |
| `refund_surplus(id)`, `withdraw(id)`, `refund_paid(id)`, `expire(id)` | anyone | move funds only to stored merchant or payer addresses |
| `void(id)`, `return_stray(token, amount, to)` | merchant | cancel an unpaid or short-paid invoice; return unmatched funds |
| `extend_ttl(id)` | anyone | extends the TTL of that invoice, its bookings and the instance |
| `invoice(id) -> Invoice` (has `paid` and `held`, no surplus field), `bookings(id) -> Vec<Booking>`, `invoice_count() -> u64`, `last_booking() -> Option<(u32, u32)>`, `unaccounted() -> i128` | anyone, read-only | `unaccounted = token_balance - total_held`. `last_booking` is the ledger and event index of the most recent booked event: it is the keeper's cursor. `bookings`, `invoice_count` and `last_booking` are additions to the plan |

Seen-event markers keyed by `(tx_hash, event_index)` are stored so a booked event can never be booked again.

Events: `InvoiceCreated`, `PaymentRecorded { id, payer, amount, paid, state, ledger }` (from `pay`), `Booked { id, amount, paid, state, tx_hash, ledger }` (from `book`), `SurplusRefunded`, `Withdrawn`, `Voided`, `Expired`, `PaidRefunded`, `StrayReturned`.

Errors: a `#[contracterror]` enum with a distinct code per rejection (for example UnknownInvoice, InvalidAmount, InvalidDueDate, TextTooLong, WrongState, WrongPayer, DuplicateEvent, LatePayment, ExceedsUnaccounted, BatchTooLarge, NotYetExpired, NothingHeld, Overflow, AlreadyInitialized, NotInitialized). The keeper and UI map these codes to plain-language messages.

### Hardening (Phase 1 musts)

- `init` runs exactly once. Merchant and token are immutable after it. Every call on an uninitialised contract is rejected.
- `require_auth` on every privileged call: the merchant on `create_invoice`, `book`, `void`, `return_stray`; the payer on `pay`.
- Checked `i128` arithmetic everywhere. Overflow is an error, never a wrap.
- Refund and withdraw destinations come only from stored state (the recorded payer, the stored merchant). The only caller-chosen destination is `return_stray`, which is merchant-signed and capped.
- No unbounded loops. Nothing iterates over all invoices; `total_held` is a running counter; `book` is capped at `MAX_BOOK_BATCH`.
- A failed token transfer reverts the whole call.

### Storage and TTL

- Invoices, bookings and seen-event markers are in **persistent** storage. Merchant, token and counters are in instance storage.
- Extend the TTL on every write and on reads that matter. `extend_ttl` is the public path to bump a record. The keeper bumps active records (anything with `held > 0` or not yet terminal) while the dashboard is open. Write the TTL numbers you chose in `docs/`.
- Receipts are **not permanent**. They are kept alive by TTL extension, and an archived record can be restored with a restore transaction. Say that in the README, not "permanent".
- A missing or archived record must **never** read as a state, and in particular never as Settled. The client treats a failed read as "unavailable, restore needed", never as a default. Confirm in a test what the contract does when a call touches an archived entry; do not assume.

Mainnet note for the README: before real money, the contract needs an independent audit; soroban-sdk 30.0.0 itself is flagged "not yet audited". Never say Docket is audited.

### Tests (Phase 1, all must pass)

1. **One test per transition**, named `t01_create_invoice_opens` through `t23_refund_paid_from_expired`. Each asserts the new state, `held`, `paid`, payer and token balances, plus `assert_invariants`.
2. **One test per rejection** in the list above. Each asserts the exact error code and that nothing changed.
3. **The matrix test.** For all 7 states and each of the seven state-changing calls (book, pay, refund_surplus, withdraw, void, expire, refund_paid), assert the call is accepted exactly where the table allows it and rejected everywhere else. That is 49 cells, driven from one table in the test file.
4. **The `pay` tests** (each ends with `assert_invariants`):
   1. One test per `pay` transition, rows 10 to 15.
   2. `pay_overpay_then_refund_surplus`: Open to Overpaid, then Paid, payer gets `paid - due` back, then `paid == held == due`.
   3. `pay_then_void_then_refund_paid` and `pay_then_expire_then_refund_paid`: payer's balance restored, `held == total_held == 0`.
   4. `pay_then_book_mixed_same_payer` and `book_then_pay_mixed_same_payer`: both reach the same totals, and each payment keeps its own `source`.
   5. `reject_book_after_pay_wrong_payer` and `reject_pay_after_book_wrong_payer`.
   6. `reject_pay_after_due_date` (Open and PartiallyPaid), `reject_pay_wrong_payer`, `reject_pay_on_each_closed_state` (Paid, Overpaid, Settled, Voided, Expired), `reject_pay_failed_transfer_reverts_everything`, `reject_pay_overflow`.
   7. `pay_transfer_is_not_a_stray`: a `pay` never raises `unaccounted`.
5. **The 4 Expired and late-deposit tests** (each ends with `assert_invariants`):
   1. `reject_book_into_expired_from_open`: Open, expire, book with `paid_at <= due_date` is rejected. State, `held` and `paid` unchanged, the deposit counts as unallocated.
   2. `reject_book_into_expired_from_partially_paid`: same, from PartiallyPaid with the recorded payer. The money already held stays held.
   3. `expired_deposit_returned_with_return_stray`: the unbooked deposit is sent back with `return_stray` up to its cap and not a stroop more.
   4. `reject_late_paid_at_all_book_rows`: loops rows 2 to 9.
6. **The `paid` and `held` accounting tests** (each ends with `assert_invariants`):
   1. `book_overpay_paths_derive_surplus`: rows 4, 7, 8 and 9 each leave `paid > due` and `held == paid`. Surplus is read as `paid - due`.
   2. `refund_surplus_resets_paid_to_due`: after row 16, `paid == due`, `held == due`, and the payer received exactly `paid - due`.
   3. `withdraw_leaves_paid_unchanged`: after row 17, `held == 0` and `paid == due`.
   4. `refund_paid_leaves_paid_unchanged`: after rows 22 and 23, `held == 0` and `paid` is what it was.
   5. `total_held_follows_every_row`: for each row, `total_held` moves by the same amount as that invoice's `held`, and not at all in rows 1 and 18 to 21.
   6. `book_batch_several_entries_one_invoice`: one `book` call with three entries for the same invoice takes a 250 invoice `Open -> PartiallyPaid -> Paid -> Overpaid` (100, then 150, then 20). Each entry is checked against the state left by the one before it; final `paid == 270`, `held == 270`, surplus 20, and `total_held` rises by 270. A variant where the second entry has the wrong payer rejects the whole batch and changes nothing.
7. **Security tests:**
   - A non-merchant cannot create, book, return_stray or void. Anyone may call `withdraw`, but the money only ever goes to the merchant.
   - Merchant and token cannot change after `init`. `init` twice is rejected.
   - Every call on an uninitialised contract is rejected.
   - Nobody can withdraw or refund more than the invoice's `held`. No double withdraw.
   - One invoice's funds cannot be spent for another invoice.
   - A wrong-token deposit does not touch `held` or `total_held`; only `return_stray` moves it.
   - A duplicate event and a wrong payer are rejected. Late rules (`paid_at` against `due_date`) hold on every path.
   - A failed token transfer leaves state unchanged (the whole call reverts).
   - Amounts that overflow `i128` arithmetic are rejected with an error.
   - A TTL bump keeps invoices and bookings readable, and an archived or missing entry is never read as a state.
8. **A seeded random walk**: 200 steps of random valid and invalid calls (including `pay`) with a fixed seed, `assert_invariants` after every step.
9. **Auth**: every merchant-only function fails without the merchant's authorisation, and `pay` fails without the payer's.
10. Also run `cargo fmt --check`, `cargo clippy -- -D warnings` and `cargo audit` (if the tool is available; if not, say so in the report).

Deliver the test output as a real run of `cargo test`, summarised in PROGRESS.md.

---

## 7. Keeper

The keeper is the merchant's open dashboard. It reads token transfer events to the contract and books the ones that came from W-address transfers. It does not run when nobody has the dashboard open, and that is by design (no 24/7 server). Payments made through `pay` need no keeper: the contract recorded them. The payer's page reads the public event directly, so a payer sees "Received on-chain" without waiting for the merchant.

### Booking needs a signature

`book` is merchant-only. With Freighter that means a signing prompt. So the keeper **detects automatically and books on one click**: polling shows "Received on-chain (unbooked)" with a count; a "Book N payments" button builds one batched `book` transaction (at most `MAX_BOOK_BATCH` entries, so larger piles go in several), so there is one prompt per batch. In Judge Mode the throwaway merchant key signs silently, so booking is automatic there. Do not add a delegated "keeper key" to the contract without asking Hammed.

### Where the cursor lives

- The cursor is **derived from the chain**: `last_booking()` gives the ledger and event index of the most recent booked event for this contract. Any device that opens the dashboard starts from there. Closing the browser loses nothing.
- Rescans are idempotent. The contract rejects an already booked `(tx_hash, event_index)`, so a rescan can only cause extra work, never a double booking.
- Browser storage (`localStorage` under `docket:keeper:<network>:<contractId>`) is only a speed cache of that cursor and the last scan. Deleting it changes nothing except speed.
- On start, read RPC for the oldest retained ledger. If the cursor is inside the 7-day window, replay `getEvents` from it. If the gap is bigger, rescan through **Horizon**: list the contract's incoming transfers and read the muxed id from `destination_muxed_id` on the operation's `asset_balance_changes` (not in effects; the RPC transfer event carries it as `to_muxed_id`), then continue on RPC. A "Rescan all history" action does the same from the contract's deploy ledger, to rebuild the Unmatched deposits list.
- **Event index must be identical on both paths.** Define `event_index` as the position of the transfer event among the transaction's contract events, in order. RPC gives it in the event id suffix. For Horizon, decode the transaction's `result_meta_xdr` with the SDK and compute the same position. Prove with a fixture test that one real transaction produces the same `(tx_hash, event_index)` both ways. This is the riskiest part of the keeper. Spike it first in Phase 2, and record the Horizon endpoint and meta parsing you verified in `docs/KEEPER.md`.
- Classification: skip transactions that carry the contract's own `PaymentRecorded` event (those are `pay` payments, already recorded); drop events for other tokens or not addressed to this contract; events with no `to_muxed_id` or an unknown id are strays. For the rest, **simulate the contract's `book` instead of re-implementing its rules in TypeScript**: add entries one at a time (ordered by ledger, transaction order, event index) and simulate the growing batch. An entry the contract rejects as a duplicate is already booked and is dropped silently; any other rejection goes to the strays list with the contract's error code as the reason. One source of truth.
- The keeper also bumps the TTL of active records (`extend_ttl`) while the dashboard is open, at most once per record per session.
- Poll every few seconds only while the tab is visible.

### Keeper state machine (write it in `docs/KEEPER.md` and test it)

Implement it as a pure reducer `(state, event) -> state` with the side effects in a separate runner. Table-driven tests cover every row and every rejected event.

| # | From | Event | To |
|---|---|---|---|
| 1 | Idle | START | Scanning |
| 2 | Scanning | GAP_TOO_LARGE | ScanningHorizon |
| 3 | Scanning | SCAN_OK_PENDING (n > 0) | PendingBooking |
| 4 | Scanning | SCAN_OK_NONE | Synced |
| 5 | ScanningHorizon | SCAN_OK_PENDING | PendingBooking |
| 6 | ScanningHorizon | SCAN_OK_NONE | Synced |
| 7 | PendingBooking | BOOK_CLICKED (or auto in Judge Mode) | Booking |
| 8 | Booking | BOOK_OK | Scanning |
| 9 | Booking | BOOK_REJECTED or USER_DECLINED | PendingBooking |
| 10 | Synced | TICK | Scanning |
| 11 | Scanning, ScanningHorizon, Booking | NETWORK_ERROR | Failed |
| 12 | Failed | RETRY | Scanning |
| 13 | any | STOP | Idle |

Any other (state, event) pair is rejected and leaves the state unchanged.

---

## 8. Client library

TypeScript package `client/`, shared by the web app and the scripts.

- `config.ts`: the single config module. Network passphrase, RPC URL, Horizon URL, Friendbot URL, explorer base URL, the one token (native XLM), the demo contract ID and wasm hash (from env or `deployments/testnet.json`), and the list of known Docket wasm hashes. **Only a Testnet entry exists.** The shape must make a Mainnet entry a later config change, but do not add one, do not add a network switch, and do not write a Mainnet code path. Friendbot is only reachable from the Testnet entry.
- `address.ts`: build and parse W addresses (invoice id <-> W address for a contract ID), and validate pay-link params (`contractId` must be a valid contract strkey, `invoiceId` a positive integer that fits u64). Unit tests include the u64 maximum, a known-good fixture and malformed inputs.
- `contract.ts`: typed calls for every contract function, error-code mapping, and read views.
- `events.ts` and `horizon.ts`: the two event sources.
- `keeper/`: the reducer, the runner, and the classifier.
- `sandbox.ts`: Judge Mode helpers. Make a fresh throwaway keypair for the session, fund it from Friendbot, deploy a fresh Docket instance from the installed wasm hash (so each judge gets their own merchant), create invoices, pay them with `pay`. The secret key is never logged and never stored beyond the session (memory or `sessionStorage`, never `localStorage`, never sent anywhere).
- `scripts/e2e.ts`: **one command** (`npm run e2e`) runs a whole invoice from creation to settlement on Testnet against a real deployed contract: create, pay with `pay`, Paid, withdraw, Settled. It also runs the W-address path (SAC transfer to the W address, keeper books, Paid), an overpay run (surplus refunded) and a short-payment run. It prints transaction hashes.
- `scripts/seed-aging.ts`: see section 14, Phase 2. The Expired path cannot be shown live in a demo because the grace period is 72 hours, so we create real aging invoices early and show their real transactions later.

Browser deploy of a contract instance (`createCustomContract` from an installed wasm hash) is the part of Judge Mode most likely to be fiddly. Spike it early in Phase 2. If it cannot work, report that before building around it. Do not fall back to a shared demo merchant key checked into the repo.

---

## 9. Frontend

Next.js (App Router, TypeScript) in `web/`, hosted later on Vercel Hobby. No server secrets, no database. The browser talks to Testnet RPC and Horizon directly.

### Routes

| Route | What it is |
|---|---|
| `/` | Landing page: the approved animated homepage (section 12) |
| `/app` | Merchant dashboard: Invoices (with metric cards), Deposits (unmatched), Proof. Left sidebar on desktop |
| `/app/new` | Create-invoice form (a side panel on desktop, a full page on phone) |
| `/pay/[contractId]/[invoiceId]` | Payer page: invoice, amount, QR, W address, pay buttons. No query parameters carry anything that matters |
| `/judge` | The live Testnet sandbox and the guided Judge Walkthrough (Phase 4) |
| `/proof` | Real Testnet transactions we made, each with explorer links (Phase 4) |

Nav inside the app is Invoices, Deposits, Proof. Do not add Payouts, Settings or Overview entries that lead nowhere. There is no network switch.

### Pay link safety

Validate both params before anything else: `contractId` must be a valid contract address (`C...`), `invoiceId` a positive integer that fits u64. Anything else gets a plain "invalid link" page. The page reads the invoice, amount, token and merchant from the chain, and the payment destination is only ever the contract and invoice pair in the URL, as read from chain. Nothing else in the URL can change where money goes. Show the merchant address and contract ID, and show a clear warning when the contract's wasm hash is not in the config's known list.

### Merchant dashboard

- Three metric cards (the first is the black card): **Reconciled** (recorded payments, from bookings), **Outstanding** (open or short-paid), **Needs a decision** (surplus to refund, expired with money held, unmatched deposits). All computed from contract data. No fake numbers.
- Invoice table with tabs All, Open, Paid, Exceptions, and search. Columns: invoice, client, amount, received, status, due.
- Inspector panel (right column on wide desktop, slide-over on tablet, full-screen sheet on phone): state trail, W address with copy, pay link with copy and open, **Payment Proof Inspector**, bookings list, and the actions Sync events, Refund surplus, Withdraw, Void, Expire (each shown only when the state machine allows it, with the disabled reason on hover or tap).
- Status pills use shape plus the word, never colour alone: Open (grey dot), Partially paid (half-filled teal dot, outlined), Paid (teal dot on teal tint), Overpaid (black pill with the surplus), Settled (check on grey), Expired (red dot on red tint), Voided (faint grey).
- Three labels, always kept apart in the UI: **Received on-chain (unbooked)** (seen on the chain, the merchant has not booked it), **Booked by merchant** (a `book` payment), **Recorded by contract** (a `pay` payment). The old label "Verified & booked" is gone everywhere: the contract cannot verify a `book` claim, so the word would overclaim.
- A stale or unreadable record shows "Unavailable, restore needed", never a state.

### Payment Proof Inspector

Two panels side by side (stacked on phone). Left, **Raw chain event**: tx hash, ledger, from, amount, token, to_muxed_id, re-fetched from the chain (RPC first, Horizon when older than the RPC window). Right, **Docket booking**: tx hash, ledger, payer, booked amount, invoice, read from the contract. Each row on the right gets a tick when it equals the left. For a **Booked by merchant** payment the verdict is "Matches the chain" only when every row matches, otherwise "Does not match". If the chain source cannot be reached the verdict is "Cannot check right now". It never defaults to a green tick. For a **Recorded by contract** payment the receipt says so, because the transfer and the record are one transaction; still show the transfer event from that transaction beside it. A "Copy hash" button and an explorer link are on the receipt.

### Payer page

States: loading, invalid link, invoice not found, can pay (Open or PartiallyPaid, shows the remaining amount), received-unbooked, paid or overpaid (receipt), settled (receipt), voided, expired, unreadable. A Voided, Settled or Expired invoice must **not** offer payment and says why. After the due date payment is closed too, because `pay` is rejected then. Paying by W-address transfer anyway would create a stray.

Show the QR (it encodes the W address), the address with a copy button, and two actions: **Pay with Freighter** and **Testnet 1-Click Pay** (Judge Mode payer). Both call `pay`. The amount defaults to the amount outstanding and can be edited so a judge can try an overpay. Under the address, a plain line: "You can also send to this address from another wallet or exchange that supports it. Sending to this kind of address needs Freighter 5.52 or newer. Many wallets cannot do it yet. The merchant then has to book it." If a payment is short, the page says what is still outstanding and that the rest can be paid through the same invoice, or the merchant can send a new one. It never calls this partial payment. The payer page watches the public event and shows "Received on-chain" as soon as it sees one.

### Wallet connection states (write them down, test them as a reducer)

NoWallet (extension missing), Locked, WrongNetwork, Connected, Signing, Declined, Error. Judge Mode: Idle, Funding, Deploying, Ready, Error. Pay flow: Idle, Funding, Signing, Submitting, Confirmed, Failed. Each has its own message and a clear next step. Judge Mode shows a visible note: "Temporary Testnet wallet. It disappears when you close this tab."

### Empty, loading and error states

Every list and panel has all three. Loading uses skeletons that match the final layout. Errors say what failed and what to do. RPC rate limits and Friendbot failures are expected, so they get a retry, not a crash.

### Time

Due dates are entered as a local date (default end of that local day) and stored as unix seconds. Every displayed time uses the visitor's zone via `Intl`, with a short zone label on dates that matter (due dates, receipts). Avoid server-rendering times (hydration mismatch): render them after mount.

### Responsive checks

Verify at 390, 820 and 1440 px, plus one very wide check at 1920. Touch targets at least 44 px. No horizontal scroll at any width. Long addresses wrap or truncate with a copy button. Use `prefers-reduced-motion` everywhere there is motion.

---

## 10. Design system

White background, ink text, one accent. Flat, hand-crafted, restrained, with depth from soft tinted shadows rather than gradients. Quality bar: merged.devhub.forum (calm white UI, two colours, strong type) and kovenra.vercel.app (smooth, sleek). Take the bar. Do not take their layouts.

Use one `tokens.css` with these values. They are the values from the approved animated homepage (they differ slightly from the earlier written spec; the homepage values win):

| Token | Value |
|---|---|
| ink / text | #09090B |
| muted / faint | #52525B / #6B6B73 |
| bg | #FFFFFF |
| surface / surface-2 | #F7F7F8 / #EFEFF1 |
| line / line-2 | rgba(9,9,11,.09) / rgba(9,9,11,.14) |
| teal (accent) | #07705C, hover #055A4A, soft tint #E6F2EF |
| teal on dark | #2FD3A8 |
| danger | #B42318 on #FDF1EF (Expired and errors only) |
| radii | card 24px, tile 16px, control 14px, small 10px, pills full |
| card shadow | 0 1px 2px rgba(9,9,11,.05), 0 10px 30px -12px rgba(9,9,11,.12), plus a 1.5px inset line |

Type: **Manrope ExtraBold (800)** for headings, amounts, wordmark (tight tracking, around -0.035em). **Inter** 400 to 700 for UI. **JetBrains Mono** 500 and 700 for W addresses, ids, hashes and amounts, always tabular figures. Load with `next/font` (self-hosted at build).

Logo: a stacked ledger-bar **D**, flat, two colours: four ink bars clipped to a D shape, with the middle bar in teal slid right so it sticks out past the D (a matched payment). Paired with the Manrope ExtraBold wordmark "Docket". On dark, the bars are white and the teal is #2FD3A8. This is the first of two logos Hammed saw. The second (a torn-slip D) was rejected. Never glossy, 3D or gradient.

SVG for the mark (viewBox 0 0 44 40):

```svg
<svg viewBox="0 0 44 40" xmlns="http://www.w3.org/2000/svg">
  <defs><clipPath id="d"><path d="M0 0H14A20 20 0 0 1 14 40H0Z"/></clipPath></defs>
  <g clip-path="url(#d)" fill="#09090B">
    <rect x="0" y="0" width="34" height="6.4"/>
    <rect x="0" y="8.4" width="34" height="6.4"/>
    <rect x="0" y="25.2" width="34" height="6.4"/>
    <rect x="0" y="33.6" width="34" height="6.4"/>
  </g>
  <rect x="4.2" y="16.8" width="35.6" height="6.4" rx=".9" fill="#07705C"/>
</svg>
```

The same file is in `assets/logo-mark.svg` (ink) and `assets/logo-mark-on-dark.svg`.

Dashboard layout reference: `design-reference/previews-v2/docket-dashboard.png` (sidebar, three metric cards with the first black, invoice table, right inspector). Pay page reference: `docket-phone-pay.png`. If the folder is present, treat them as the approved layout and quality direction. If it is absent, use the layout described here and in section 9. **Their example names, places and goods are not to be reused** (some are Nigeria-specific). Use the neutral names from rule 12.

---

## 11. Repo layout

```
docket/
  CLAUDE.md            this brief
  docket-build-plan.md the locked plan
  PROGRESS.md          one entry per phase
  README.md            written in Phase 4
  AGENTS.md            written in Phase 4 (how to run, env var names, one command)
  LICENSE              MIT, added in Phase 4
  .gitignore  .env.example  package.json (npm workspaces: client, web)
  docs/                STATE-MACHINE.md  KEEPER.md  screens/phase-N/*.png
  contract/            Cargo.toml  src/{lib,machine,types,error,storage,events}.rs  src/tests/
  deployments/         testnet.json  (contractId, wasmHash, deploy tx, merchant address, deploy ledger)
  client/              src/  scripts/  test/
  web/                 src/app  src/components  src/lib  src/styles/tokens.css
  assets/              logo-mark.svg  logo-mark-on-dark.svg
  design-reference/    NOT COMMITTED. In .gitignore. Local only, optional. See section 12.
```

Use `vitest` for TypeScript tests and `cargo test` for the contract.

---

## 12. The homepage

Hammed liked an animated homepage preview: a single HTML file, 640 lines, with plain CSS and hand-written spring-physics helpers. If `design-reference/motion-preview/index.html` is present on your machine, open it and read it before you build `/`. It may be absent: Hammed adds it locally only if he wants it. If it is absent, build from the content list below and the design system in section 10.

**Hammed is open to a better design.** The preview is a starting point, not a spec. In Phase 3, before you build out the homepage, make a short design proposal: either keep the preview's direction or propose an improved, more modern one, with one or two screenshots or a simple static mock at 390 and 1440 px. Then **stop and wait for Hammed to choose**. The palette, fonts and logo in section 10 stay locked. Keep the content list below as the minimum content, and keep the quality bar in rule 13.

**It is a reference, not code to paste.** The file was written before the hackathon window opened (14 Dec, about 10:30 WAT, window opened 17:00). Only in-window work is scored, and the organizers can read reused pre-window code as misrepresentation. So:

- `design-reference/` is in `.gitignore` and is **never committed**.
- You **port** the page into the Next.js app as new React and TypeScript components, written now, one component per section, with the motion helpers rewritten as a small typed module (`web/src/lib/motion.ts`) and hooks. Do not copy-paste the file. Unless Hammed chooses a new direction, match what it looks like and how it moves. Do not carry over the video-export hooks (`__D3_EXPORTING__`, the `.exporting` CSS, `window.d3Motion`). Those only existed to render MP4s.
- Hammed may decide to disclose and keep the reference in the repo; that is his call, not yours.
- If the reference folder had to be committed so you could read it (for example you work from a cloud checkout), say so in your first report. It must be removed from the history before the repo goes public.

What the page contains (keep all of it):

1. **Nav** with the logo mark, links (How it works, States, Proof, Paying) and an ink pill "Open the app" (goes to `/app`).
2. **Hero**: H1 "Every Stellar invoice gets its own address." with "its own address." in teal and a drawn teal underline bar; lede; primary magnetic teal button "Create an invoice" (goes to `/app/new`); outlined button "Watch a Testnet payment" (goes to `/judge`); fine print line.
3. **Hero invoice card**, a looping 9.6 s demo: the logo builds bar by bar; card INV-0142 for Halden & Oak Studio, 250.00 XLM; a Create invoice button is pressed; a W address types out with a caret; payments of 100.00 then 150.00 arrive, the received figure rolls its digits, the progress bar fills, the status pill grows and changes Open, Partially paid, Paid; two checks tick, "Received on-chain" then the second check (the preview word is "Verified & booked", to be replaced: see the copy list below); a stamp lands with the same placeholder word; then it resets. **This card stays a demo loop. It does not show real data.** Mark it as an illustration for assistive tech.
4. **One contract, a line for every invoice**: a black contract box on the left, a five-row ledger on the right, chips with amounts fly along routes from the contract to each row, the row flashes, the figure rolls, the pill changes. Rows: Lumen Bakery Co., Mira Kovač, Northwind Print, Tavi Rentals (part paid), Halden & Oak Studio.
5. **Seven states**: a list on the left with a sliding black highlight (spring), a detail card on the right, auto-advancing while visible, stopping when the user clicks, keyboard arrows supported.
6. **Received is not the same as booked**: raw chain event and Docket booking cards, ticks that pop in on view, "Matches the chain" and Copy hash button.
7. **Your client needs a wallet, not an account**: three bullets and a phone-shaped pay card with a **hold-to-pay** button (hold 1 s to fill) and a copy button on the address.
8. Footer.
9. Reduced-motion: show settled end states, no auto-play, no magnetic movement.
10. Pause animation work when the section is off-screen (IntersectionObserver) and when the tab is hidden.

### Known problems to fix in the port

- **Status label crossfade is visible in paused or reduced-motion frames** (a faint "Paid" sits on "Partially paid"). Swap the label quickly (old out, new in, never both visible beyond about 120 ms) and snap to the settled state when motion is reduced or paused.
- **Desktop ledger: the route lines run behind the table.** End each route at the row's left edge with a small node, and keep the routes above the table's background.
- **Tablet: the hero card sits left-aligned at 620 px** when the layout stacks. Centre it (or make the stacked layout deliberate).
- Check the hero at 390, 820, 1280 and 1920. The preview's wide desktop was tuned for 1440.

### Copy is a placeholder, flagged for Hammed's approval

Hammed has **not** approved the homepage wording. Keep the preview's copy as placeholder, put every line of marketing copy in one file (`web/src/content/home.ts`), and list in your Phase 3 report the lines that need his sign-off. Do not change the visuals or motion of the direction Hammed chose. Specific lines to correct before they ship, because they do not match how Docket works:

- "Your client pays it from **any Stellar wallet**": wrong. The client pays through Docket's pay page (Freighter or the Testnet payer), or sends to the W address from a wallet that supports it. Many wallets cannot yet. Say that.
- **Remove "Pay in parts if needed."** Docket is not advertised as partial-payment billing. One invoice has one amount and one address; a split is two invoices.
- "**Paid too much or too late?** The extra waits in the contract for the payer to take back": overpayment, yes (`refund_surplus`). A **late** payment is a stray and only the merchant can return it (`return_stray`). Reword.
- Expired state text: say that a payment arriving after expiry is not booked into the invoice. It shows under Unmatched deposits and the merchant can return it.
- **"Verified & booked" is retired.** In the hero demo (checks and stamp), the demo follows the W-address path, so the second check and the stamp read "Booked by merchant". On the hold-to-pay card the done state reads "Recorded by contract", because that card is the pay page. In the "Received is not the same as booked" section, replace "The contract checked the payer, amount and invoice, then wrote it down" with wording that matches the trust model: the merchant recorded it, and the Inspector lets anyone check it against the chain. The `Matches the chain` card stays.
- **For Hammed to decide, not you:** the hero loop shows two payments (100.00 then 150.00) and the ledger has a part-paid row (Tavi Rentals, 600 of 1,200). That reads as partial-payment billing, which Docket does not advertise. Leave the visuals as approved and list this in your report.
- Footer says "Motion preview": remove.
- Placeholder values (contract `CDQX...7LQA`, ledger 1,284,907, tx hash, the W address, "GD7Q...M3KA") are made up. Label the hero and the Proof section "Example data" so nobody reads them as real chain data. The real app shows real data.
- Do not claim speed numbers (like "about 5 s") unless you measured them in this repo.

---

## 13. Dependencies you may use

Contract: soroban-sdk (`=30.0.0`, exact) and its test utils. Web: next, react, react-dom, typescript, @stellar/stellar-sdk (one exact patch version, 17.5.0 or newer), @stellar/freighter-api, one small QR library, vitest, Playwright (dev only, for screenshots and one smoke test). Fonts through `next/font`. Plain CSS with `tokens.css` and CSS modules. No Tailwind, no component library, no animation library, no state library. Ask before adding anything else.

**Pin exact versions** (no `^` or `~`), commit the lockfiles, and use stellar-cli 30.0.1 or the exact version you verify. **Before starting Phase 1, check that every pinned version is a real released version** (`cargo info soroban-sdk`, `npm view @stellar/stellar-sdk versions`, `stellar --version`) and report anything that differs. soroban-sdk 30 is flagged not yet audited; do not describe Docket as audited.

---

## 14. Phase plan

Dates are the targets. Finishing early is fine. Skipping a stop point is not. Each phase ends with: all tests and builds run, a commit, a git tag (`phase-1` and so on), a PROGRESS.md entry, a short report, and a stop.

If time runs short, cut in this order: Stellar Registry publish first, extra Phase 5 polish second. **Never cut** the contract's state machine, the tests, the keeper, or the responsive layouts.

### Phase 1: contract and state machine. Mon 14 Dec to Wed 16 Dec

1. Check the environment first: Rust and wasm target, `stellar --version`, Node 20+, network to `soroban-testnet.stellar.org`, Horizon testnet and Friendbot. Check that the pinned versions (section 13) are real releases: soroban-sdk 30.0.0, stellar-cli 30.0.1 or newer, @stellar/stellar-sdk 17.5.0 or newer. On the same first day, repeat one CAP-84 W-address payment on Testnet to confirm the behaviour still holds (one was already seen working at ledger 6216642, see section 4). If something is blocked in your sandbox or a version does not exist, stop and say exactly what.
2. Create the **private** repo (ask Hammed for the name if you cannot create it; suggest `docket`). Name check: look whether "Docket" is already taken on GitHub, npm and X as a product or handle, and **report** the findings. Do not register anything.
3. First commit: this file, `docket-build-plan.md`, `docs/STATE-MACHINE.md` (section 5 written out as the project's own doc), `.gitignore`, `PROGRESS.md`, assets. Then the contract.
4. **First milestone, within the first day or so:** a minimal contract (`init`, `create_invoice`, `pay`) deployed to Testnet, so later phases are never blocked if Phase 1 runs long. Deploy with a throwaway identity (`stellar keys generate`, funded by Friendbot). Install the wasm, record the wasm hash, deploy an instance with `init(merchant, token)` (token = native XLM). Write `deployments/testnet.json`. Run a small smoke test with the CLI (create one invoice, read it back, pay it with `pay`) and record the transaction hashes. Commit and report this milestone in PROGRESS.md before going on.
5. **Two early must-tests, on that minimal contract, before the rest is built on top.** (a) Confirm the Freighter wallet can sign a `pay` contract call. If you cannot test it in your sandbox, say so plainly in PROGRESS.md and tell Hammed, so he can check it in his browser. (b) Confirm what happens when a contract call touches an archived or expired storage entry on Testnet, and that `extend_ttl` and a restore transaction work. Record the real results. Do not assume them.
6. **Then layer on top:** write `machine.rs` and its tests first, then the full contract around it (with `book`, hardening and TTL), then all tests in section 6. Run `cargo fmt --check`, `cargo clippy -- -D warnings` and `cargo audit` (if available). Redeploy to Testnet and update `deployments/testnet.json`.

Done when: `cargo test` passes with all 23 transition tests, every rejection, the matrix, the `pay` tests, the 4 Expired tests, the accounting tests, the security tests and the invariants. fmt and clippy are clean. `cargo build --release` for wasm works. The minimal contract went to Testnet early and the full contract is live on Testnet. The Freighter and archived-entry results are recorded. **Stop point: full test output and the live Testnet contract ID.**

### Phase 2: client, keeper, end-to-end. Thu 17 Dec to Sat 19 Dec

1. Write `docs/KEEPER.md` (the keeper state machine, the cursor from `last_booking`, the event-index definition) before code.
2. Spike the risky things first and report the result: (a) Horizon path and `event_index` parity with RPC; (b) browser deploy of an instance from the wasm hash; (c) a `pay` call signed by a throwaway key (the Freighter result came from Phase 1); (d) sending a transfer to a W address with the SDK.
3. Client library, address and pay-link helpers (with tests), event readers, keeper reducer plus runner plus classifier (with tests).
4. `npm run e2e`: one command runs create, `pay`, Paid, withdraw, Settled on Testnet, then the W-address path, an overpay run and a short-payment run. It prints real hashes.
5. `scripts/seed-aging.ts`: create, **on the demo instance**, the aging invoices for the Expired path, with due dates a few minutes ahead: (a) one where the payer sends to the W address on time but the payment is deliberately not booked; (b) one short-paid through `pay`. After 72 hours past due, run `expire`, show that `book` of the on-time payment is rejected and the deposit sits under Unmatched deposits, then return it with `return_stray` and run `refund_paid` for (b). Record every hash in `deployments/aging.json` as it happens. These become the real evidence on `/proof` in Phase 4. If Hammed's Testnet key cannot be kept between your sessions, say so; the invoices must be created on an instance whose merchant key survives.
6. `scripts/demo-w-payment`: the demo's real W-address payment. It takes a contract ID and an invoice ID, makes a Friendbot-funded payer (`stellar keys generate demo-payer --network testnet --fund`), finds the native token contract (`stellar contract id asset --asset native --network testnet`) builds the invoice's W address with `stellar strkey encode '{"muxed_contract":{"contract_id":"<64-hex>","id":<invoice id>}}'` and sends the token's `transfer` with `stellar contract invoke --id native --source-account demo-payer --network testnet --send=yes -- transfer --from <G...> --to <W...> --amount <stroops>`. The classic `stellar tx new payment` to a W address is rejected, so use only the `transfer`. It prints the transaction hash. Document the steps in the README.
7. Add a stray run: a payment with no id, and one after the due date; show them classified as strays, then `return_stray`.

Done when: all contract tests still pass, all client tests pass, `npm run e2e` succeeds on Testnet, and `scripts/demo-w-payment` moves a real invoice to Paid through the keeper's booking. **Stop point: the e2e output with transaction hashes, plus the spike results.**

### Phase 3: the app. Sun 20 Dec to Wed 23 Dec

1. Write the wallet, Judge Mode and pay-flow state tables in `docs/` first.
2. Tokens, fonts, layout shell, then the port of the homepage (section 12), then the dashboard, create-invoice form, payer page with QR and `pay`, inspector, Freighter and Judge Mode, local time zones, all empty, loading and error states.
3. Playwright screenshots at 390, 820, 1440 and 1920 into `docs/screens/phase-3/`. Inspect them yourself and fix what is wrong before reporting.
4. A Playwright smoke test for the Judge Mode path (create, `pay`, recorded) against Testnet.
5. Run it locally. Do **not** deploy to Vercel until Hammed says yes. When he does, deploy with Vercel Authentication (deployment protection) left on and tell him how to open it.

Done when: tests and build pass, screenshots exist at all sizes and look right, the homepage matches the approved motion, and the nits in section 12 are fixed. **Stop point: screenshots plus a list of homepage copy lines that need Hammed's approval.**

### Phase 4: walkthrough, proof, docs. Thu 24 Dec to Sat 26 Dec

1. `/judge`: the guided Judge Walkthrough, one click per scenario: exact pay, accidental short payment, overpay then surplus refund, stray deposit, and the Expired path (including a deposit after expiry going to Unmatched deposits) shown from the real transactions seeded in Phase 2, clearly labelled as recorded real transactions (it cannot run live in under 72 hours).
2. `/proof`: every real Testnet transaction we made, including the real W-address payment from `scripts/demo-w-payment` and its booking, with contract ID and explorer links. Only hashes that exist. Testnet only.
3. README: what it does, who it is for, how to run, the trust model under its own heading (section 5), a **Known limits** section (`book` trusts the merchant and the Inspector is the check; the contract is unaudited and soroban-sdk 30 is flagged not yet audited; Testnet only; one payer per invoice; one token; W-address wallet support; a payment sent on time to a W address can still land in Unmatched deposits if the keeper does not book it before someone calls `expire` (after due_date + 72h), and the merchant can then return it with `return_stray`, which follows from the trust model; receipts need TTL extension and can need a restore), what is mocked or unfinished, and a "future" note for USDC and other tokens and for cross-chain. Wording: "Testnet-ready with a Mainnet config path". Lead with Judge Mode and Freighter.
4. AGENTS.md with the env var names (no secrets) and one command to start the demo. MIT licence.
5. Stellar Registry publish to the open unverified channel only if you are ahead of schedule. It is optional and cut first.
6. Test it the way a judge would: fresh clone in an empty folder, install, run the one command, and report what happened.

Done when: a fresh clone builds and runs on the first try, and the demo shows at least one real Testnet payment sent to an invoice's W address (muxed, CAP-84) that moves the invoice to Paid, labelled Booked by merchant, with the Proof Inspector showing Matches the chain. **Stop point: the fresh-clone run output.**

### Phase 5: hardening. Sun 27 Dec to Mon 28 Dec

Dead-code and unused-dependency sweep, a cross-device pass at the four widths, final test and build run, README re-read against what the code really does, and every number and hash in the docs re-checked against the chain. **Do not make the repo public and do not submit.** Stop and report. Hammed approves, then makes it public and submits on DoraHacks himself or tells you to.

---

## 15. How to work and report

- Start every session by reading `PROGRESS.md` and this file. Continue from "in progress".
- Commit after each passing test group, and small and often otherwise, with plain messages. Push to the private remote after each commit so the reviewer can read it.
- PROGRESS.md entry per phase:

```
## Phase N: <name>  (date, WAT)
Done: ...
In progress: ...
Next: ...
Tests run: <exact command> -> <real result, counts>
Builds run: <exact command> -> <real result>
Deviations from CLAUDE.md: <or "none">
Open questions for Hammed: ...
Not verified: ...
```

- Your final message at each stop point is short: what is done, the real test result, the tag, any deviations, any question. Phone-readable. No big pasted logs. Do not say a phase is done unless every item under its "Done when" is true.
- If this brief is wrong, unclear, or contradicts what you see (an SDK API that does not match, a number that is off), do not guess and do not deviate. Write the discrepancy in PROGRESS.md under "Deviations" and ask Hammed before going a different way. Never change a rule, row or invariant to make a test pass; report the failing test and the conflict instead. This covers every locked decision: single-merchant and single-token instance, 72-hour grace, 23 transitions, the `pay` action, one payer per invoice, merchant-only `book`, the design tokens, the first logo.

---

## 16. Decisions the brief made that Hammed has not seen yet

These fill gaps in the plan. Build them as written, and list them in your Phase 1 report so they can be confirmed:

- `book` takes a batch (capped at 20) and is all-or-nothing. `paid` is untouched by `withdraw` and `refund_paid`. Extra invariant 5.
- Client name and note are stored on-chain (public) with length caps.
- Added read views `bookings`, `invoice_count` and `last_booking`, and the public `extend_ttl`.
- `init` as the constructor if the SDK allows it.
- A booking records its source (`Pay` or `Book`). For `pay` the transaction hash is not stored, because the contract cannot know it; the UI finds it through the `PaymentRecorded` event.
- `return_stray` can return any other token in full, because nothing of it is held.
- The keeper skips transactions that carry `PaymentRecorded`, and its cursor comes from `last_booking`.
- The pay page warns when a contract's wasm hash is not in the config's known list.
- Judge Mode deploys a fresh instance per judge from an installed wasm hash.
- The Expired path in the walkthrough is shown from real, pre-seeded transactions, because 72 hours cannot be waited out live.
- The homepage is re-written as new components, not pasted, and `design-reference/` is not committed.
