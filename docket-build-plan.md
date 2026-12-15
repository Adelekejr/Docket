# Docket — Build Plan (v2)

**Hackathon:** Stellar Hacks: Full Orbit (`dorahacks.io/hackathon/stellar-hacks-full-orbit/detail`)
**Owner:** Hammed Adeleke
**Last updated:** Mon 14 Dec 2026 (WAT) — added the direct `pay` action, one token per contract, contract hardening, TTL rules, the new pay link, and Testnet-only scope after two external reviews; then dropped the late-booking row (23 transitions), reordered Phase 1 and added the real W-address demo payment; on Tue 15 Dec fixed the `paid` accounting (every `pay` and `book` adds to `paid`, surplus is worked out as `paid - due`, matching invariants and tests)
**Build & submission window:** Mon 14 Dec 2026, 17:00 WAT to Tue 29 Dec 2026, 21:00 WAT
**Target submission:** Mon 28 Dec 2026 (24-hour buffer before the deadline)
**Current status:** Phase 0 done (design, palette, logo, and spec fixes locked). The build window opened Mon 14 Dec at 17:00 WAT; Phase 1 starts in Claude Code. No contract or app code is counted until it is committed inside the window.

---

## 1. What Docket Does

On Stellar, merchants and freelancers who invoice in crypto usually share one wallet address and ask clients to type an invoice number in the memo. Clients forget the memo, pay a little short, or overpay, leaving the merchant digging through transactions to match payments by hand.

Docket gives every invoice its own deposit address from **one single Soroban contract per merchant**:

1. A merchant deploys or uses their Docket contract and creates an invoice (client name, amount, due date; the contract's one token, XLM), getting a shareable `/pay/[contractId]/[invoiceId]` link and scannable QR code.
2. The deposit address is a **Protocol 30 CAP-84 muxed contract address (`W...`)** encoding the merchant's contract ID plus the invoice's `u64` ID.
3. The client pays in one of two ways, no memo needed:
   - **Through Docket's pay page** (Freighter, or the built-in **1-Click Judge Mode** payer). The page calls the contract's `pay` action: the payer signs, the contract moves the tokens itself and records the payment in the same transaction. The contract enforces it.
   - **By sending to the `W...` address from any other wallet or exchange that can.** The merchant's keeper then books it with `book`. *(Note: `W...` support across Stellar wallets is still early and classic `Payment` rejects `W...`, so Docket leads with the pay page, Judge Mode and Freighter, and states this limitation openly.)*
4. Payments are recorded on-chain (`Open -> PartiallyPaid -> Paid / Overpaid -> Settled`, plus `Voided` and `Expired`). Receipts are kept in contract storage and kept alive by TTL extension (see Storage & TTL in section 5). The merchant can refund surplus or withdraw with one click.

**Out of scope (kept lean on purpose):** fiat on/off-ramps, bank payouts, KYC, tax, recurring billing, token swaps, other tokens (USDC is a post-hackathon extension), email/SMS reminders, multi-asset invoices, user accounts/passwords, an off-chain database, a 24/7 indexer or verifier server, a custom token, or a Mainnet deployment.

---

## 2. Phase Plan & Stop Points

Every phase follows the same rules: explicit state machine and tests first, zero dead or commented-out code, short progress updates (done, in progress, next), and a clear stop for Hammed's approval before moving on. Claude Code commits after each passing test group, because only commits made inside the build window count. It never changes a rule, row or invariant in this plan to make a test pass: it stops, reports the conflict and asks Hammed before deviating. Nothing goes public and nothing is submitted on DoraHacks without explicit confirmation.

| Phase | Status | Window (WAT) | Deliverables | Stop Point |
|-------|--------|--------------|--------------|------------|
| **Phase 0** | **Done** | Sat 12 Dec | CAP-84 Testnet verification, product spec, 7-state / 23-transition machine (18 at sign-off on 12 Dec; the 6 `pay` rows were added and the late-booking row dropped on 14 Dec), white-background v2 UI previews, locked first logo (ledger-bar `D`), and security/review fixes | Approved 12 Dec |
| **Phase 1** | Not started | Mon 14 Dec 17:00 – Wed 16 Dec | **First milestone, within the first day or so:** a minimal contract (`init`, `create_invoice`, `pay`) deployed to Stellar Testnet, so later phases are never blocked if Phase 1 runs long. **Day-one checks:** the pinned versions are real releases (`soroban-sdk` 30.0.0, `stellar-cli` 30.0.1 or newer, `@stellar/stellar-sdk` 17.5.0 or newer; section 6) and CAP-84 `W...` payments behave on Testnet (one was already seen working at ledger 6216642). **Two early must-tests:** (a) the Freighter wallet can sign a `pay` contract call, or the report says plainly that it could not be tested there; (b) what a contract call does when it touches an archived or expired storage entry on Testnet, and that `extend_ttl` and restore work. **Then layered on top:** create **private** GitHub repo; check name/handles; the full single-merchant, single-token contract with `book`; tests for all 23 allowed transitions, all rejections, all invariants and the security list (section 4); `cargo fmt`, `cargo clippy -D warnings`, `cargo audit` if available; redeploy to Stellar Testnet | Full test output + live Testnet contract ID |
| **Phase 2** | Not started | Thu 17 Dec – Sat 19 Dec | TypeScript contract client, `W...` address helpers (`@stellar/stellar-sdk` at the pinned version), resumable event reader & keeper (cursor derived from on-chain bookings, duplicate protection, Horizon fallback past the 7-day RPC window reading `destination_muxed_id` from `asset_balance_changes`, TTL bumps), Friendbot end-to-end script, and the `scripts/demo-w-payment` command for the demo (section 10) | One command runs an invoice from creation to settlement on Testnet |
| **Phase 3** | Not started | Sun 20 Dec – Wed 23 Dec | Responsive Next.js app (landing + Live Testnet Sandbox, merchant dashboard + Payment Proof Inspector, invoice creation form, `/pay/[contractId]/[invoiceId]` with scannable QR, Freighter + 1-click Judge Mode payer, both calling `pay`); clear UI split between `Received on-chain (unbooked)`, `Booked by merchant` and `Recorded by contract`; phone, tablet, and wide desktop layouts; visitor local time zones; Vercel preview deploy | Live Vercel preview link + screenshots at phone, tablet, and desktop sizes |
| **Phase 4** | Not started | Thu 24 Dec – Sat 26 Dec | Guided 1-click Judge Walkthrough (exact pay, accidental short payment, overpay + surplus refund, expiry with a late deposit landing in Unmatched deposits, stray deposit), the real W-address demo payment (section 10), `/proof` page with real Testnet transactions, README with explicit trust model and known limits, `AGENTS.md` *(optional: Stellar Registry `unverified/` publish only if ahead of schedule)* | Fresh clone builds and runs cleanly on the first try, and the demo acceptance checks in section 10 pass |
| **Phase 5** | Not started | Sun 27 Dec – **Mon 28 Dec** (target submit; hard deadline Tue 29 Dec 21:00 WAT) | Hardening, cross-device pass, dead-code sweep, final checks; **make repo public and submit on DoraHacks only after Hammed approves** | Final sign-off before public repo & submission |

*Buffer rule:* If any phase slips, cut Stellar Registry publishing first and Phase 5 extra polish second—never cut the contract state machine, tests, keeper, or responsive layouts.

---

## 3. Verified CAP-84 (`W...`) Mechanics & Trust Model

Checked live on Stellar Testnet on 12 Dec 2026:

- **Single-merchant, single-token contract isolation:** Each contract instance belongs to **one merchant** and handles **one token** (`merchant` and `token` are set once at `init` and never change). That single contract still gives the merchant unlimited `W...` invoice deposit addresses while eliminating cross-merchant balance mixing (`token_balance - total_held` belongs strictly to that merchant's contract). Invoice display numbers (`INV-0104`) map directly to the contract's sequential `u64` muxed IDs (`104`).
- **Event attribution:** A Soroban token (SAC) `transfer` to a `W...` address credits the plain contract balance and emits `to_muxed_id` in the transfer event. Horizon shows the same id as `destination_muxed_id` on the operation's `asset_balance_changes`, not in effects. Classic `Payment` and `Path Payment` reject `W...` destinations, so only SAC `transfer` is used. v1 supports native XLM only; deposits of any other token are strays.
- **Storage rule:** Muxed addresses cannot be used as Soroban storage keys; the contract stores the `u64` invoice ID and plain contract address separately.
- **Resumable keeper & 7-day RPC window:** Public Testnet RPC keeps events for ~7 days. Every booking stores its ledger and, for `book`, its `(tx_hash, event_index)` in contract storage. The keeper's cursor is **derived from those on-chain bookings** (the contract's last booked ledger and event), not from the browser. Any device recovers where the last one stopped, closing the browser loses nothing, and a rescan is harmless because duplicates are rejected on-chain. Browser storage is only a speed cache. If the gap since the last booking is longer than RPC's 7-day window, the keeper stops with a clear error. *(Changed 15 Dec 2026, Hammed's decision: the keeper is RPC-only. The planned Horizon rescan is dropped because Testnet Horizon cannot list a contract's incoming transfers or give the event index; see `docs/KEEPER.md`.)* The UI separates `Received on-chain (unbooked)`, `Booked by merchant` and `Recorded by contract`.
- **Trust model (stated plainly in the README, in this order):**
  1. **A Soroban contract cannot read past transactions or other contracts' events.** When someone sends tokens to a `W...` address, our contract is not called and cannot see it. So `book` is **the merchant's claim** that a payment happened. The contract checks what it can: the batch never exceeds `token_balance - total_held`, each `(tx_hash, event_index)` is booked once, the payer stays the same, state moves only along allowed transitions, and payouts and refunds go only to stored addresses. It cannot check that the claimed event is real. Docket never calls `book` attribution trustless.
  2. **`pay` is contract-enforced.** The payer signs, the contract itself moves the tokens and records the payment in one transaction. If the transfer fails, nothing is recorded. There is nothing for the merchant to claim, so there is nothing to fake. Docket's pay page and Judge Mode use `pay`.
  3. **The independent check is the Payment Proof Inspector, running in the visitor's own browser.** It reads the public chain (Testnet RPC, then Horizon) and puts the raw transfer event next to Docket's booking, showing `Matches the chain` or `Does not match`. Its code is in the open repo and anyone can also look the transaction up on an explorer. There is **no separate verifier server**: it would break the $0 / no-24/7-server rule and would only move the trust to whoever runs it. The chain is the verifier; the Inspector just reads it for you.
  4. **Payer protection starts once a payment is recorded.** A `pay` payment is protected immediately. A `W...` deposit that has not been booked yet sits under the merchant-controlled `return_stray` until the merchant books it.

---

## 4. Invoice State Machine (7 States, 23 Allowed Transitions)

Every row below becomes a unit test in Phase 1.

**Grace period:** `GRACE_PERIOD_SECS = 259_200` (**72 hours** after `due_date`, contract constant).
**Global `book` guard:** Every `book` call (rows 2–9) requires `merchant` signature, a batch no larger than `MAX_BOOK_BATCH` (20), `amount > 0`, `paid_at <= due_date`, unseen `(tx_hash, event_index)`, the running batch total `<= token_balance - total_held`, `from == payer` once a payer is recorded (first booking records the payer), and checked arithmetic. `book` never checks the current time: whether it is allowed depends on the invoice's state and on `paid_at`.
**Global `pay` guard:** Every `pay(invoice_id, payer, amount)` call (rows 10–15) requires `payer.require_auth()`, the invoice in `Open` or `PartiallyPaid`, `now <= due_date`, `amount > 0`, `payer == recorded payer` once one is recorded (first payment records the payer), and checked arithmetic. The contract then calls the token's `transfer(payer -> contract, amount)` itself and books in the same call. If the transfer fails, the whole call reverts.

### States

| State | Meaning | Terminal? |
|-------|---------|-----------|
| `Open` | Created, nothing booked (`paid = 0`) | No |
| `PartiallyPaid` | `0 < paid < due` (safety net for an accidental short payment) | No |
| `Paid` | `paid == due`, merchant has not withdrawn yet | No |
| `Overpaid` | `paid > due`, surplus not yet refunded | No |
| `Settled` | Merchant withdrew `due` (`held = 0`, `paid == due`) | Yes |
| `Voided` | Merchant cancelled before full payment (`paid < due`) | Yes once `held = 0` |
| `Expired` | Marked by `expire` once `now > due_date + 72h`; only an invoice with `paid < due` can get here | Yes once `held = 0` |

*`held` = funds currently owed by the contract for this invoice (recorded and not yet withdrawn or refunded).*

*`paid` = the net amount recorded for this invoice. Every `pay` and `book` adds to it. It only goes down in `refund_surplus`, which resets it to `due`. `withdraw` and `refund_paid` leave `paid` unchanged and only set `held = 0`.*

*`surplus` is derived, never stored: `paid - due` while the invoice is `Overpaid`, and 0 otherwise.*

*`total_held` = the running sum of `held` over all invoices. Every row that changes `held` changes `total_held` by the same amount: up in rows 2–15, down in rows 16, 17, 22 and 23, unchanged in rows 1 and 18–21.*

### Allowed Transitions

| # | From | To | Call | Extra Guard (beyond the global `book` / `pay` guard) | Effect |
|---|------|----|------|------------------------------------------|--------|
| 1 | none | `Open` | `create_invoice` | Merchant signs, `due > 0`, `due_date > now` | Creates invoice with `paid = 0`, `held = 0` |
| 2 | `Open` | `PartiallyPaid` | `book` | `0 < amount < due` | `held = paid = amount`, records payer |
| 3 | `Open` | `Paid` | `book` | `amount == due` | `held = paid = amount`, records payer |
| 4 | `Open` | `Overpaid` | `book` | `amount > due` | `held = paid = amount`, records payer |
| 5 | `PartiallyPaid` | `PartiallyPaid` | `book` | `paid + amount < due`, `from == payer` | `held += amount`, `paid += amount` |
| 6 | `PartiallyPaid` | `Paid` | `book` | `paid + amount == due`, `from == payer` | `held += amount`, `paid += amount` |
| 7 | `PartiallyPaid` | `Overpaid` | `book` | `paid + amount > due`, `from == payer` | `held += amount`, `paid += amount` |
| 8 | `Paid` | `Overpaid` | `book` | `from == payer` | `held += amount`, `paid += amount` |
| 9 | `Overpaid` | `Overpaid` | `book` | `from == payer` | `held += amount`, `paid += amount` |
| 10 | `Open` | `PartiallyPaid` | `pay` | `0 < amount < due` | Tokens move payer → contract, `held = paid = amount`, records payer |
| 11 | `Open` | `Paid` | `pay` | `amount == due` | Tokens move, `held = paid = amount`, records payer |
| 12 | `Open` | `Overpaid` | `pay` | `amount > due` | Tokens move, `held = paid = amount`, records payer |
| 13 | `PartiallyPaid` | `PartiallyPaid` | `pay` | `paid + amount < due` | Tokens move, `held += amount`, `paid += amount` |
| 14 | `PartiallyPaid` | `Paid` | `pay` | `paid + amount == due` | Tokens move, `held += amount`, `paid += amount` |
| 15 | `PartiallyPaid` | `Overpaid` | `pay` | `paid + amount > due` | Tokens move, `held += amount`, `paid += amount` |
| 16 | `Overpaid` | `Paid` | `refund_surplus` | Anyone can call (`Overpaid` means `paid > due`) | Sends `paid - due` to recorded payer, `paid = due`, `held = due` |
| 17 | `Paid` | `Settled` | `withdraw` | Anyone can call | Sends `due` (all of `held`) to merchant, `held = 0`, `paid` unchanged |
| 18 | `Open` | `Voided` | `void` | Merchant signs | Marks voided, `paid` and `held` unchanged (both 0) |
| 19 | `PartiallyPaid` | `Voided` | `void` | Merchant signs | Marks voided, `paid` and `held` unchanged |
| 20 | `Open` | `Expired` | `expire` | `now > due_date + 72h` | Marks expired, `paid` and `held` unchanged (both 0) |
| 21 | `PartiallyPaid` | `Expired` | `expire` | `now > due_date + 72h` | Marks expired, `paid` and `held` unchanged |
| 22 | `Voided` | `Voided` | `refund_paid` | Anyone can call, `held > 0` | Sends `held` to recorded payer, `held = 0`, `paid` unchanged |
| 23 | `Expired` | `Expired` | `refund_paid` | Anyone can call, `held > 0` | Sends `held` to recorded payer, `held = 0`, `paid` unchanged |

Each recorded payment keeps its source: `Recorded by contract` (`pay`) or `Booked by merchant` (`book`). One invoice can have both, from the same payer.

**A payment that arrives after expiry** is not booked into the invoice. Once an invoice is `Expired`, `book` is rejected whatever the payment's `paid_at` or payer, and `pay` is rejected too. The money is already in the contract's balance, so it counts as unallocated and shows under **Unmatched deposits**. The merchant can leave it there or send it back with `return_stray` (capped at `token_balance - total_held`, see the stray-deposit path). This also covers a payment sent on time to a `W...` address that the keeper had not booked before someone called `expire` (possible once `due_date + 72h` has passed): until then it can still be booked, after that it cannot. Money booked before expiry is not affected: it stays held and the payer recovers it through row 23.

### Rejected Transitions (Each Tested)

- `book` into `Voided` or `Settled` (treated as stray deposit).
- `book` into `Expired`, whatever the `paid_at` or payer (the deposit stays unallocated and shows under Unmatched deposits).
- `book` twice with the same `(tx_hash, event_index)`.
- `book` with `amount <= 0`, a batch total exceeding `token_balance - total_held`, or a batch larger than `MAX_BOOK_BATCH`.
- `book` from a wallet other than the recorded payer (extra treated as stray).
- `book` with `paid_at > due_date` on any state, tested once per `book` row (rows 2–9).
- `book` called by anyone other than the merchant.
- `pay` on `Paid`, `Overpaid`, `Settled`, `Voided` or `Expired` (one test per state).
- `pay` after the due date (`now > due_date`), on both `Open` and `PartiallyPaid`.
- `pay` with `amount <= 0`.
- `pay` from a wallet other than the recorded payer.
- `pay` without the payer's authorisation.
- `pay` where the token transfer fails (for example the payer's balance is too low): the whole call reverts, no state change, no booking.
- `pay` with an amount that would overflow `paid`, `held` or `total_held`.
- `withdraw` from any state except `Paid` (including double withdraw).
- `refund_surplus` from any state except `Overpaid`.
- `refund_paid` from any state except `Voided` or `Expired`, or when `held == 0`.
- `expire` before `due_date + 72h`, or from `Paid`, `Overpaid`, `Settled`, `Voided` or an already `Expired` invoice.
- `void` from `Paid`, `Overpaid`, `Settled`, `Expired` or an already `Voided` invoice.
- `return_stray` above its cap (for the contract's token: `token_balance - total_held`), or by anyone other than the merchant.
- `create_invoice` with `due <= 0`, `due_date <= now`, or by anyone other than the merchant.
- Any call targeting an unknown invoice ID.

### Invariants (Checked After Every Test Call)

1. Sum of `held` across **all** invoices (including `Voided` and `Expired` invoices awaiting `refund_paid`) equals `total_held`.
2. `total_held <= real_token_balance` (the contract's one token).
3. `paid` never decreases except in `refund_surplus`, which sets it to `due`. `withdraw` and `refund_paid` never change it.
4. Each `(tx_hash, event_index)` maps to at most one booking.
5. `held <= paid` always. While an invoice is `Open`, `PartiallyPaid`, `Paid` or `Overpaid`, `held == paid`. In `Settled`, `held == 0`. In `Voided` or `Expired`, `held == paid` until `refund_paid`, then `held == 0`.
6. `paid` matches the state: `Open` has `paid == 0`; `PartiallyPaid`, `Voided` and `Expired` have `paid < due` (and `PartiallyPaid` has `paid > 0`); `Paid` and `Settled` have `paid == due`; `Overpaid` has `paid > due`. Surplus is never stored: it is `paid - due` in `Overpaid` and 0 otherwise.

### Required `pay` Tests (Phase 1 Checklist)

Every test calls `assert_invariants()` at the end:
1. One test per `pay` transition, rows 10–15 (state, `held`, `paid`, payer, and the payer's and contract's token balances).
2. `pay_overpay_then_refund_surplus` — `Open -> Overpaid -> Paid`, payer gets `paid - due` back, then `paid == held == due`.
3. `pay_then_void_then_refund_paid` and `pay_then_expire_then_refund_paid` — payer's balance restored, `held == total_held == 0`.
4. `pay_then_book_mixed_same_payer` and `book_then_pay_mixed_same_payer` — both reach the same totals; each payment keeps its own source label.
5. `reject_book_after_pay_wrong_payer` and `reject_pay_after_book_wrong_payer`.
6. `reject_pay_after_due_date` (Open and PartiallyPaid), `reject_pay_wrong_payer`, `reject_pay_on_each_closed_state` (Paid, Overpaid, Settled, Voided, Expired), `reject_pay_failed_transfer_reverts_everything`, `reject_pay_overflow`.
7. `pay_transfer_is_not_a_stray` — a `pay` never raises `unaccounted`.

### Required `paid` / `held` Accounting Tests (Phase 1 Checklist)

Every test calls `assert_invariants()` at the end:
1. `book_overpay_paths_derive_surplus` — rows 4, 7, 8 and 9 each leave `paid > due` and `held == paid`; surplus read as `paid - due`, and no surplus field exists.
2. `refund_surplus_resets_paid_to_due` — after row 16, `paid == due`, `held == due`, and the payer received exactly `paid - due`.
3. `withdraw_leaves_paid_unchanged` — after row 17, `held == 0` and `paid == due`.
4. `refund_paid_leaves_paid_unchanged` — after rows 22 and 23, `held == 0` and `paid` is what it was.
5. `total_held_follows_every_row` — for each row, `total_held` moves by the same amount as that invoice's `held` (and not at all in rows 1 and 18–21).
6. `book_batch_several_entries_one_invoice` — one `book` call with three entries for the same invoice takes a 250 invoice `Open -> PartiallyPaid -> Paid -> Overpaid` (100, then 150, then 20); each entry is checked against the state left by the one before it, final `paid == 270`, `held == 270`, surplus `20`, and `total_held` rises by 270. A variant where the second entry has the wrong payer rejects the whole batch and changes nothing.

### Required `Expired` & Late-Deposit Tests (Phase 1 Checklist)

Every test calls `assert_invariants()` at the end:
1. `reject_book_into_expired_from_open` — `Open -> expire -> book` with `paid_at <= due_date` is rejected; state, `held` and `paid` unchanged, the deposit counts as unallocated.
2. `reject_book_into_expired_from_partially_paid` — same, from `PartiallyPaid` with the recorded payer; the money already held stays held.
3. `expired_deposit_returned_with_return_stray` — the unbooked deposit is sent back with `return_stray` up to its cap, and not a stroop more.
4. `reject_late_paid_at_all_book_rows` — loops over rows 2–9.

### Security Tests (Phase 1 Checklist)

Run with the rest, each asserting the exact error and that nothing changed:
- A non-merchant cannot `create_invoice`, `book`, `return_stray` or `void`. A non-merchant calling `withdraw` can only ever send the money to the merchant.
- `merchant` and `token` cannot be changed after `init`. `init` twice is rejected.
- Every call on an uninitialised contract is rejected.
- Nobody can `withdraw` or refund more than the invoice's `held`. No double withdraw.
- One invoice's funds cannot be spent for another invoice.
- A deposit of the wrong token does not touch `held` or `total_held`; only `return_stray` can move it.
- A duplicate event and a wrong payer are rejected. Late payments follow the `paid_at` and `due_date` rules.
- A failed token transfer reverts the whole call and leaves state unchanged.
- Amounts that overflow `i128` arithmetic are rejected with an error, never wrapped.
- A TTL bump keeps invoices and bookings readable, and an archived or missing entry is never read as a state (see Storage & TTL).
- Also run `cargo fmt --check`, `cargo clippy -- -D warnings` and `cargo audit` (if the tool is available; if not, say so).

### Stray-Deposit Path

Funds sent with an unknown muxed ID, no muxed ID, the wrong token, a second wallet, a late timestamp (`paid_at > due_date`), or to a `Voided`/`Settled`/`Expired` invoice appear in the dashboard under **Unmatched deposits**, and the merchant can leave them there or return them. `return_stray(token, amount, to)` is merchant-signed. For the contract's own token it is strictly capped at `token_balance - total_held`, so it can never touch recorded invoice funds. Any other token has nothing held, so the merchant can return it in full. A `W...` deposit that was sent on time but never booked before the invoice expired lands here too. The transfer inside a `pay` call is not a stray; the keeper skips transactions that carry the contract's own `PaymentRecorded` event.

---

## 5. Contract Surface & Events

| Function | Caller | Purpose |
|----------|--------|---------|
| `init(merchant, token)` | Deployer (once) | Binds the instance to one merchant and one token. Preferably the contract constructor, so deploy and init are one step nobody can front-run. If it is a separate call it needs the merchant's auth and works exactly once |
| `create_invoice(client, note, due, due_date)` | Merchant | Creates invoice with next `u64` ID in `Open` state |
| `pay(invoice_id, payer, amount)` | Payer | Payer signs; the contract transfers the token payer → contract and records it atomically |
| `book(entries)` | Merchant (keeper) | Books transfer events the merchant claims happened: `{ id, amount, from, paid_at, tx_hash, ledger, event_index }`. Batch capped at `MAX_BOOK_BATCH` (20), all-or-nothing |
| `refund_surplus`, `withdraw`, `refund_paid`, `expire` | Anyone | Moves funds only to stored merchant/payer addresses |
| `void`, `return_stray` | Merchant | Cancels unpaid invoice or returns unmatched funds |
| `extend_ttl(invoice_id)` | Anyone | Keeps that invoice, its bookings and the instance alive (see below) |
| `invoice`, `bookings`, `invoice_count`, `last_booking`, `unaccounted` | Anyone (read-only) | Invoice state (with `paid` and `held`; surplus is derived as `paid - due`, not stored), its payments with source labels, number of invoices, the most recent booked ledger and event (the keeper's cursor), and unallocated balance of the one token |

**Events emitted:** `InvoiceCreated`, `PaymentRecorded` (from `pay`), `Booked` (from `book`), `SurplusRefunded`, `Withdrawn`, `Voided`, `Expired`, `PaidRefunded`, `StrayReturned`.

### Hardening (Phase 1 musts)

- `init` runs exactly once. `merchant` and `token` are immutable after it. Any call on an uninitialised contract is rejected.
- `require_auth` on every privileged call (merchant functions, and the payer in `pay`).
- Checked `i128` arithmetic everywhere. Overflow is an error, never a wrap.
- Refund and withdraw destinations come only from stored state (the recorded payer, the stored merchant). No caller-supplied destination except `return_stray`, which is merchant-signed and capped.
- No unbounded loops. Nothing iterates over all invoices; `total_held` is a running counter, and `book` is capped at `MAX_BOOK_BATCH`.
- A failed token transfer reverts the whole call.

### Storage & TTL

- Invoices, booking receipts and seen-event markers live in **persistent** storage; the merchant, token and counters in instance storage.
- Every call that touches a record extends its TTL. There is also a public `extend_ttl` so anyone can keep an invoice and its receipts alive, and the open dashboard's keeper bumps active records (anything with `held > 0` or not yet terminal).
- Receipts are **not permanent**. They are kept alive by TTL extension and, if one is ever archived, it can be restored with a restore transaction. The README says exactly this.
- A missing or archived entry must **never** read as a state. The contract rejects calls on records it cannot read, and the UI shows "unavailable, restore needed" instead of guessing. (Archived-entry behaviour in contract calls is one of the two early must-tests in Phase 1, confirmed on Testnet and not assumed. That includes checking that `extend_ttl` and restore work.)

---

## 6. Architecture ($0 Stack)

- **Smart contract:** Rust + `soroban-sdk` `=30.0.0` + `stellar-cli` 30.0.1 (single-merchant, single-token contract instance). `soroban-sdk` 30 is flagged not yet audited, and Docket's contract is unaudited too; Docket never claims otherwise.
- **Frontend:** Next.js (App Router, TypeScript) hosted on **Vercel Hobby ($0)**. No backend database, no server secrets, no 24/7 worker.
- **Chain access:** Browser talks directly to Stellar Testnet RPC (`getEvents`, `simulate`, `send`) and Horizon (both CORS-enabled). History comes from RPC only (7-day retention); Horizon is used by the Proof Inspector for a known transaction, not as keeper history (changed 15 Dec 2026).
- **Wallets:** **1-Click Judge Mode** (fresh throwaway keypair per session, funded via Friendbot, signs a real `pay` call) and **Freighter**. The pay page calls `pay` for both. Freighter 5.52+ matters when someone sends to the `W...` address by hand. Whether Freighter signs the `pay` call without trouble is one of the two early must-tests in Phase 1 (section 2).
- **Asset:** Native XLM (built-in SAC) only. One token per contract, set at `init`. USDC is a post-hackathon extension (it needs a payer trustline and a different faucet).
- **Testnet only.** Network passphrase, RPC/Horizon URLs, contract ID and the token live in one config module so Mainnet is a later config change, not a rewrite. The hackathon ships Testnet only (see below).

### Pinned versions

Pin exact versions and commit the lockfiles: `soroban-sdk = "=30.0.0"`, `stellar-cli` 30.0.1 (or the exact version Claude verifies), and `@stellar/stellar-sdk` at one exact patch version that is 17.5.0 or newer (17.5.0 is the one tested in Phase 0), with no `^` or `~`. **On day one, before building on them, Claude checks that each version really exists** (for example `cargo info soroban-sdk`, `npm view @stellar/stellar-sdk versions`, `stellar --version`) and reports anything that differs. The same day it repeats one CAP-84 `W...` payment on Testnet to confirm the behaviour still holds (one was already seen working at ledger 6216642).

### One invoice, one amount, one address (confirmed 14 Dec 2026)
- Each invoice is for one agreed amount and gets its own payment address and stamp. If merchant and client agree to split a payment, the merchant sends separate invoices (for example $100 now and $100 next week), each with its own address and proof.
- Part payments and due-date extensions are not product features, and Docket is not advertised as partial-payment billing. `PartiallyPaid` stays only as a safety net so an accidental short payment is tracked, not lost. A late client simply gets a fresh invoice.
- When a payment comes in short, the pay page says what is still outstanding and that the rest can be paid through the same invoice, or the merchant can send a new one.
- The Judge Walkthrough calls this scenario "accidental short payment".

### Pay link
- The link is `/pay/[contractId]/[invoiceId]` everywhere. No query parameters carry anything that matters.
- Both params are validated: `contractId` must be a valid contract address (`C...`) and `invoiceId` a positive integer that fits `u64`. Anything else gets a plain "invalid link" page.
- The page reads the invoice, amount, token and merchant from the chain. The payment destination is only ever the contract and invoice pair in the URL as read from chain. Nothing else in the URL can change where money goes. The page shows the merchant address and contract ID, and warns if the contract is not a known Docket build (its wasm hash is not in the config list).

### Judge Mode
- A fresh throwaway Testnet keypair is made for each session. Friendbot funds it, and Friendbot is only reachable from the Testnet config.
- The secret key is never logged and never stored beyond the session (memory or `sessionStorage`, never `localStorage`, never sent anywhere). The UI says it is a temporary Testnet wallet that disappears when the tab closes.

### Testnet only (replaces the earlier "Mainnet proof" plan, 14 Dec 2026)
- Testnet is the only network for this hackathon. No Mainnet deploy, no real funds, and no network switch in the app.
- The config stays Mainnet-ready.
- Hammed will look at Mainnet only after Testnet is fully built and tested, and not before he says so.
- Docket never says the contract is audited.

---

## 7. Approved Visual Design & Logo (Locked 12 Dec 2026)

- **Palette:** Pure white background & cards (`#FFFFFF`), subtle surface (`#F8FAFC`), near-black ink (`#09090B`), and **Docket Teal** (`#07705C`, hover `#055A4A`, tint `#ECF6F2`, `#2FD3A8` on dark). Danger red (`#B42318`) used only for `Expired` / errors.
- **Typography:** `Manrope ExtraBold` for headings and amounts, `Inter` for UI copy, `JetBrains Mono` for `W...` addresses, IDs, and tx hashes (tabular numbers everywhere).
- **Locked logo:** First logo — flat two-color stacked ledger-bar **D** with the middle teal bar slid right (representing a matched invoice payment), paired with the `Manrope ExtraBold` **Docket** wordmark.
- **Payment Proof Inspector:** Right-hand invoice panel explicitly displays **Raw chain event** (tx hash, ledger, payer, amount, `to_muxed_id`) alongside **Docket booking** (`Matches the chain` / `Does not match`) for payments the merchant booked. Payments made through `pay` are labelled `Recorded by contract`, because the transfer and the record are one transaction. The panel keeps `Received on-chain (unbooked)`, `Booked by merchant` and `Recorded by contract` clearly apart.
- **Responsiveness & time:** Proper wide desktop, tablet, and mobile layouts (Android & iPhone). Every timestamp formats in the visitor's own local time zone.

---

## 8. Locked Decisions (Ready for Phase 1 on Mon 14 Dec 17:00 WAT)

1. **Single-merchant, single-token contract instance** (`init(merchant, token)`, both immutable; eliminates cross-merchant balance risk; sequential per-merchant `u64` IDs match `INV-0104`).
2. **72-hour grace period.** Once an invoice is `Expired`, nothing new is booked into it; a payment arriving after expiry goes to Unmatched deposits and the merchant can keep or return it. **23 transitions total**: 1 create, 8 `book` into live states, 6 `pay`, and 8 for refund/withdraw/void/expire/refund_paid.
3. **Direct `pay` action** so payments through Docket's own page are enforced by the contract; `book` stays for transfers to the `W...` address from other wallets.
4. **One payer wallet per invoice** for v1 (unambiguous refunds; second-wallet payments route to Unmatched deposits).
5. **Native XLM only** for v1; USDC is post-hackathon.
6. **Resumable dashboard keeper** with its cursor derived from on-chain bookings, RPC-only history (7-day window; Horizon fallback dropped 15 Dec 2026), and an explicit trust model in the README. The Proof Inspector is the independent check; no verifier server.
7. **Pay link `/pay/[contractId]/[invoiceId]`**, validated, nothing else in the URL matters.
8. **Testnet only** for the hackathon. Mainnet is reviewed by Hammed after Testnet is complete.
9. **Target submission Mon 28 Dec 2026**; Stellar Registry publish strictly optional.

---

## 9. Known Limits

- **`book` trusts the merchant.** The contract cannot see past transactions, so a booking is the merchant's claim. The Proof Inspector, reading the public chain in the visitor's browser, is how anyone checks it. `pay` does not have this limit.
- **The contract is unaudited**, and `soroban-sdk` 30 is flagged not yet audited. Do not use it with real funds.
- **Testnet only.** No Mainnet deployment and no real money.
- One payer wallet per invoice, one token (XLM), and `W...` addresses only work from wallets that support them; the pay page is the reliable path.
- Receipts depend on TTL extension; they can be archived if nobody touches them for long, and then need a restore.
- **The keeper only sees the last ~7 days.** It reads events from RPC only, which keeps about 7 days. A `W...` deposit older than that, not yet booked, can no longer be found by the keeper, so the merchant should open the dashboard at least weekly. Payments made through `pay` are not affected. (Added 15 Dec 2026.)
- **A payment sent on time to a `W...` address can still land in Unmatched deposits.** If the keeper does not book it before someone calls `expire` (possible once `due_date + 72h` has passed), it can no longer be booked into that invoice. The merchant can then return it with `return_stray`. This follows from the trust model: the contract cannot see a `W...` deposit, so only the merchant's booking can attach it to an invoice. Payments made through `pay` are not affected.

---

## 10. Demo Requirement & Acceptance Criteria

**The demo and the video must show at least one real Testnet payment sent to an invoice's `W...` (muxed, CAP-84) address, and that invoice moving to `Paid`.** The invoice is booked, shown as `Booked by merchant`, and the Payment Proof Inspector shows `Matches the chain`. This is Docket's standout idea, so it is filmed for real and never faked or replayed from the screen.

The payment is sent from the stellar CLI with a Friendbot-funded Testnet wallet. This was confirmed on Testnet with stellar-cli 30.0.1 (tx `97c033db50ab4f3895c56d3709b9b763cc0d882d465c7ad47454c3c2c4fedb52`, ledger 6252956: 2.5 XLM to a `W...` with id 104). Steps, kept in the README and in `scripts/demo-w-payment` (one command that runs them):

1. Create an invoice in the dashboard and copy its `W...` address. Use an amount you will send exactly, so the invoice ends as `Paid`.
2. Make a payer wallet and fund it from Friendbot: `stellar keys generate demo-payer --network testnet --fund`.
3. Find the native XLM token contract: `stellar contract id asset --asset native --network testnet`.
4. Build the `W...` address from the contract ID and the invoice ID: `stellar strkey decode <C...>` gives the 64-hex contract ID, then `stellar strkey encode '{"muxed_contract":{"contract_id":"<64-hex>","id":<invoice id>}}'`.
5. Send the payment with the token's `transfer`, signing with `demo-payer`: `stellar contract invoke --id native --source-account demo-payer --network testnet --send=yes -- transfer --from <G...> --to <W...> --amount <stroops>`. Pass `--send=yes` so the CLI always submits. Only this `transfer` works: the classic `stellar tx new payment` to a `W...` address is rejected, by CAP-84 design.
6. On screen: the dashboard shows `Received on-chain (unbooked)`. Click **Book**; the invoice moves to `Paid` with the label `Booked by merchant`. Open the Proof Inspector and show `Matches the chain`, with the same transaction hash on a Testnet explorer.
7. Put the transaction hash on the `/proof` page.

### Acceptance criteria

- A fresh clone builds and runs, and one command starts the demo.
- All 23 transitions, every rejection, the invariants and the security list pass in `cargo test`.
- A real Testnet `pay` payment moves an invoice to `Paid`, labelled `Recorded by contract`.
- **A real Testnet payment to an invoice's `W...` address, sent with `scripts/demo-w-payment`, moves the invoice to `Paid`, labelled `Booked by merchant`, and the Proof Inspector shows `Matches the chain`. It appears in the demo, in the video and on `/proof`.**
- A payment arriving after expiry shows under Unmatched deposits and can be returned with `return_stray`.
- Every hash shown anywhere was made by us on Testnet.
