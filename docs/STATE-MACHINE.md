# Docket invoice state machine

This is the contract's specification. Every row and every rejection below is a test in `contract/src/tests/`. It matches section 4 of `docket-build-plan.md` and section 5 of `CLAUDE.md`; if they ever disagree, the plan wins.

## Constants

| Name | Value | Meaning |
|---|---|---|
| `GRACE_PERIOD_SECS` | `259_200` | 72 hours after `due_date` before `expire` is allowed |
| `MAX_BOOK_BATCH` | `20` | Most entries in one `book` call |
| `MAX_CLIENT_BYTES` | `48` | Length cap for the client name |
| `MAX_NOTE_BYTES` | `96` | Length cap for the note |

## Contract-level data

Set once by `init(merchant, token)` (the constructor) and never changed:

- `merchant: Address`
- `token: Address` (native XLM in v1)

Counters (instance storage):

- `invoice_count: u64` (the last id handed out; ids start at 1)
- `total_held: i128` (running sum of `held` over all invoices)
- `last_booking: Option<(u32, u32)>` (ledger and event index of the most recent `book` entry; the keeper's cursor)

## Fields per invoice

| Field | Type | Notes |
|---|---|---|
| `id` | `u64` | Sequential from 1. Equal to the muxed id of the invoice's W address. Shown as `INV-0001` |
| `client` | `String` | At most 48 bytes. Public on-chain |
| `note` | `String` | At most 96 bytes. Public on-chain |
| `due` | `i128` | Amount owed, in stroops, `> 0` |
| `due_date` | `u64` | Unix seconds |
| `created_at` | `u64` | Ledger time at creation |
| `state` | `State` | See below |
| `payer` | `Option<Address>` | Recorded by the first `pay` or `book` |
| `paid` | `i128` | Net amount recorded |
| `held` | `i128` | Amount the contract still owes for this invoice |

- **held** is what the contract currently owes for this invoice: recorded and not yet withdrawn or refunded.
- **paid** is the net amount recorded. Every `pay` and `book` adds to it. It only goes down in `refund_surplus`, which resets it to `due`. `withdraw` and `refund_paid` leave `paid` unchanged and only set `held` to 0.
- **surplus** is derived, never stored: `paid - due` while Overpaid, 0 otherwise.
- **total_held** moves by exactly the same amount as the invoice's `held` in every row: up in rows 2 to 15, down in rows 16, 17, 22 and 23, unchanged in rows 1 and 18 to 21.

Each recorded payment is a `Booking`:

```
Booking { source: Pay | Book, amount, from, paid_at, ledger, tx_hash: Option<BytesN<32>>, event_index: Option<u32> }
```

`paid_at` is the ledger time for `pay` and the claimed event time for `book`. For `pay` the contract cannot know its own transaction hash, so `tx_hash` and `event_index` are empty; the UI finds the transaction through the `PaymentRecorded` event.

## States

| State | Meaning | Terminal |
|---|---|---|
| Open | Created, nothing recorded (`paid == 0`) | no |
| PartiallyPaid | `0 < paid < due` (safety net for an accidental short payment) | no |
| Paid | `paid == due`, merchant has not withdrawn | no |
| Overpaid | `paid > due`, surplus not yet refunded | no |
| Settled | Merchant withdrew `due` (`held == 0`, `paid == due`) | yes |
| Voided | Merchant cancelled before full payment (`paid < due`) | yes once `held == 0` |
| Expired | Marked by `expire` once `now > due_date + 72h`; only reachable with `paid < due` | yes once `held == 0` |

## Global `book` guard (rows 2 to 9)

Every entry must pass all of these, or the whole call fails and nothing changes:

- the merchant signed;
- the batch has at most `MAX_BOOK_BATCH` entries;
- `amount > 0`;
- `paid_at <= due_date` of that invoice;
- the `(tx_hash, event_index)` pair was never booked before (also not earlier in the same batch);
- the running batch total stays within `token_balance - total_held`, checked entry by entry;
- `from == payer` once a payer is recorded; the first booking records the payer;
- all arithmetic is checked `i128`; overflow is an error.

`book` never reads the current time. It is the merchant's **claim** that a transfer happened. The contract cannot read past transactions, so it cannot check the claim against the chain.

## Global `pay` guard (rows 10 to 15)

- `payer.require_auth()`;
- the invoice is Open or PartiallyPaid;
- `now <= due_date`;
- `amount > 0`;
- `payer` equals the recorded payer once one is recorded; the first payment records the payer;
- all arithmetic is checked;
- the contract's own call to the token's `transfer(payer -> contract, amount)` succeeds. If it fails, the whole call reverts.

`pay` is contract-enforced: there is no claim to check.

## The 23 allowed transitions

| # | From | To | Call | Extra guard | Effect |
|---|---|---|---|---|---|
| 1 | none | Open | create_invoice | merchant signs, `due > 0`, `due_date > now`, strings within caps | invoice created, `paid = held = 0`, `id = next` |
| 2 | Open | PartiallyPaid | book | `0 < amount < due` | `held = paid = amount`, payer recorded |
| 3 | Open | Paid | book | `amount == due` | `held = paid = amount`, payer recorded |
| 4 | Open | Overpaid | book | `amount > due` | `held = paid = amount`, payer recorded |
| 5 | PartiallyPaid | PartiallyPaid | book | `paid + amount < due` | `held += amount`, `paid += amount` |
| 6 | PartiallyPaid | Paid | book | `paid + amount == due` | `held += amount`, `paid += amount` |
| 7 | PartiallyPaid | Overpaid | book | `paid + amount > due` | `held += amount`, `paid += amount` |
| 8 | Paid | Overpaid | book | `amount > 0` | `held += amount`, `paid += amount` |
| 9 | Overpaid | Overpaid | book | `amount > 0` | `held += amount`, `paid += amount` |
| 10 | Open | PartiallyPaid | pay | `0 < amount < due` | tokens move payer to contract; `held = paid = amount`, payer recorded |
| 11 | Open | Paid | pay | `amount == due` | tokens move; `held = paid = amount`, payer recorded |
| 12 | Open | Overpaid | pay | `amount > due` | tokens move; `held = paid = amount`, payer recorded |
| 13 | PartiallyPaid | PartiallyPaid | pay | `paid + amount < due` | tokens move; `held += amount`, `paid += amount` |
| 14 | PartiallyPaid | Paid | pay | `paid + amount == due` | tokens move; `held += amount`, `paid += amount` |
| 15 | PartiallyPaid | Overpaid | pay | `paid + amount > due` | tokens move; `held += amount`, `paid += amount` |
| 16 | Overpaid | Paid | refund_surplus | anyone | sends `paid - due` to the recorded payer; `paid = due`, `held = due` |
| 17 | Paid | Settled | withdraw | anyone | sends `due` (all of `held`) to the merchant; `held = 0`, `paid` unchanged |
| 18 | Open | Voided | void | merchant signs | `paid` and `held` unchanged (both 0) |
| 19 | PartiallyPaid | Voided | void | merchant signs | `paid` and `held` unchanged |
| 20 | Open | Expired | expire | anyone, `now > due_date + 72h` | `paid` and `held` unchanged (both 0) |
| 21 | PartiallyPaid | Expired | expire | anyone, `now > due_date + 72h` | `paid` and `held` unchanged |
| 22 | Voided | Voided | refund_paid | anyone, `held > 0` | sends `held` to the recorded payer; `held = 0`, `paid` unchanged |
| 23 | Expired | Expired | refund_paid | anyone, `held > 0` | sends `held` to the recorded payer; `held = 0`, `paid` unchanged |

One invoice may hold payments from both `pay` and `book`, always from the same payer wallet.

### State-by-call matrix

`A` = allowed (subject to the guards above), `-` = rejected with `WrongState`.

| State \ Call | book | pay | refund_surplus | withdraw | void | expire | refund_paid |
|---|---|---|---|---|---|---|---|
| Open | A | A | - | - | A | A | - |
| PartiallyPaid | A | A | - | - | A | A | - |
| Paid | A | - | - | A | - | - | - |
| Overpaid | A | - | A | - | - | - | - |
| Settled | - | - | - | - | - | - | - |
| Voided | - | - | - | - | - | - | A (held > 0) |
| Expired | - | - | - | - | - | - | A (held > 0) |

### Payment after expiry

Once an invoice is Expired, `book` is rejected whatever the `paid_at` or payer, and `pay` is rejected too. Money sent to its W address after that (or sent on time but not booked before `expire` was called) is unallocated and shows under **Unmatched deposits**. The merchant can return it with `return_stray`, capped at `token_balance - total_held`. Money booked before expiry stays held and the payer recovers it through row 23.

## Rejections (each one is a test)

| Case | Error |
|---|---|
| `book` into Voided, Settled or Expired | `WrongState` |
| `book` twice with the same `(tx_hash, event_index)` | `DuplicateEvent` |
| `book` with `amount <= 0` | `InvalidAmount` |
| `book` batch total above `token_balance - total_held` | `ExceedsUnaccounted` |
| `book` with more than `MAX_BOOK_BATCH` entries | `BatchTooLarge` |
| `book` from a wallet other than the recorded payer | `WrongPayer` |
| `book` with `paid_at > due_date` (rows 2 to 9) | `LatePayment` |
| `book` by anyone but the merchant | auth failure |
| `pay` on Paid, Overpaid, Settled, Voided, Expired | `WrongState` |
| `pay` after the due date (Open, PartiallyPaid) | `PastDueDate` |
| `pay` with `amount <= 0` | `InvalidAmount` |
| `pay` from a wallet other than the recorded payer | `WrongPayer` |
| `pay` without the payer's authorisation | auth failure |
| `pay` where the token transfer fails | the token's error; the whole call reverts |
| `pay` that would overflow `paid`, `held` or `total_held` | `Overflow` |
| `withdraw` from any state except Paid | `WrongState` |
| `refund_surplus` from any state except Overpaid | `WrongState` |
| `refund_paid` from any state except Voided or Expired | `WrongState` |
| `refund_paid` with `held == 0` | `NothingHeld` |
| `expire` before `due_date + 72h` | `NotYetExpired` |
| `expire` from Paid, Overpaid, Settled, Voided, Expired | `WrongState` |
| `void` from Paid, Overpaid, Settled, Expired, Voided | `WrongState` |
| `return_stray` of the contract's token above `token_balance - total_held` | `ExceedsUnaccounted` |
| `return_stray` with `amount <= 0` | `InvalidAmount` |
| `return_stray` by anyone but the merchant | auth failure |
| `create_invoice` with `due <= 0` | `InvalidAmount` |
| `create_invoice` with `due_date <= now` | `InvalidDueDate` |
| `create_invoice` with client or note over its cap | `TextTooLong` |
| `create_invoice` by anyone but the merchant | auth failure |
| Any call on an unknown invoice id | `UnknownInvoice` |
| `init` twice | rejected by the host: `init` is the constructor, which only runs at deploy |
| Any call on an uninitialised contract | `NotInitialized` |

Merchant and token have no setter, so they cannot change after `init`.

### Error codes

Codes start at 101 so they never collide with the token contract's own error codes (1 to 13), which surface unchanged when a transfer inside `pay`, a payout or `return_stray` fails.

| Code | Name | Code | Name |
|---|---|---|---|
| 101 | NotInitialized | 109 | LatePayment |
| 102 | UnknownInvoice | 110 | DuplicateEvent |
| 103 | InvalidAmount | 111 | ExceedsUnaccounted |
| 104 | InvalidDueDate | 112 | BatchTooLarge |
| 105 | TextTooLong | 113 | NotYetExpired |
| 106 | WrongState | 114 | NothingHeld |
| 107 | WrongPayer | 115 | Overflow |
| 108 | PastDueDate | | |

Order of checks inside a call: initialised, auth, invoice exists, state, then the amount and time guards, then arithmetic. A call that fails any check changes nothing.

## Invariants (checked after every call in tests by `assert_invariants`)

1. The sum of `held` over all invoices (including Voided and Expired ones still waiting for `refund_paid`) equals `total_held`.
2. `total_held <= ` the contract's real balance of its token.
3. `paid` never decreases except in `refund_surplus`, which sets it to `due`. `withdraw` and `refund_paid` never change it.
4. Each `(tx_hash, event_index)` is booked at most once.
5. `held <= paid`. In Open, PartiallyPaid, Paid and Overpaid, `held == paid`. In Settled, `held == 0`. In Voided or Expired, `held == paid` until `refund_paid`, then `held == 0`.
6. `paid` matches the state: Open has `paid == 0`; PartiallyPaid, Voided and Expired have `paid < due` (PartiallyPaid also `paid > 0`); Paid and Settled have `paid == due`; Overpaid has `paid > due`.

## Stray deposits

Money the contract holds that no invoice owns: a W address with an unknown id, the plain contract address, the wrong token, a second wallet, a payment with `paid_at > due_date`, a payment into a Voided, Settled or Expired invoice, and an on-time W-address payment not booked before the invoice expired. `return_stray(token, amount, to)` is merchant-signed. For the contract's own token it is capped at `token_balance - total_held`. Any other token has nothing held and can be returned in full. The transfer inside a `pay` call is not a stray.

## Storage and TTL

- Invoices, bookings and seen-event markers live in persistent storage. Merchant, token and counters live in instance storage.
- TTL numbers (ledgers, about 5 s each): every write or read that matters extends the entry to `EXTEND_TO = 518_400` (about 30 days) once its TTL drops below `THRESHOLD = 432_000` (about 25 days). The instance is extended the same way on every call. `extend_ttl(id)` is the public way to bump an invoice, its bookings and the instance.
- Receipts are not permanent. They are kept alive by TTL extension and an archived entry can be restored with a restore transaction.
- `extend_ttl` and reads only extend an entry whose TTL has dropped below the threshold, so a call right after a write leaves the TTL unchanged.
- Seen-event markers are not bumped by `extend_ttl` (that would mean looping over all bookings). An archived marker is still in the archive, so a duplicate `book` should still find it once the transaction restores it (follows from the restore behaviour below; not separately tested).
- A missing or archived entry never reads as a state. A call on an unknown id returns `UnknownInvoice`. Since protocol 23, an archived persistent entry is restored inside the transaction that touches it: RPC simulation lists it under `archived_soroban_entries`, and the call then reads the record exactly as stored (seen on Testnet and in the SDK 30 test host; see PROGRESS.md). A transaction built without that restore data fails. The client treats any failed read as "unavailable, restore needed", never as a default state.

## Trust model

1. A Soroban contract cannot read past transactions or other contracts' events. `book` is the merchant's claim. The contract checks what it can (cap against unallocated balance, unique events, same payer, allowed transitions, stored destinations) but cannot check that the claimed event is real.
2. `pay` is contract-enforced: the payer signs, the contract moves the tokens and records the payment in one transaction.
3. The independent check is the Payment Proof Inspector in the visitor's browser, reading the public chain.
4. Payer protection starts once a payment is recorded. An unbooked W-address deposit sits under the merchant-controlled `return_stray`.
