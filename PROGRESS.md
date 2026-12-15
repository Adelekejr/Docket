# Docket progress

## Phase 1: contract and state machine  (Tue 15 Dec 2026, 00:20 to 01:00 WAT)
Done:
- Environment: rustc/cargo 1.97.0, wasm32v1-none target, Node 22.23.5, stellar-cli 30.0.1 (built from crates.io; needed apt `pkg-config libdbus-1-dev libudev-dev`). Testnet RPC, Horizon and Friendbot reachable after a `docket` cloud environment allowing those three hosts was created for this session.
- Pinned versions exist: soroban-sdk 30.0.0, stellar-cli 30.0.1 (newest on crates.io), @stellar/stellar-sdk 17.5.0 (newest 17.x on npm). Testnet RPC `getVersionInfo`: protocol 30, rpc 30.0.1, core 30.0.0.
- `docs/STATE-MACHINE.md` committed before any contract code.
- Milestone, minimal contract (`init` as constructor, `create_invoice`, `pay`) on Testnet: contract `CDYZY23F42KNNXSR3U3HAOLJ7CQ3OY7Z5XJ5HGCSJ7TBKFZ34CIBLTOV`, deploy tx `249cee7fbb2041d6252c4059719518ad5cce2ec8d6752b220da39bb1137417a8`. CLI smoke: create tx `d4acf1c2ea47408cfd944d1d922e39097070d7a9acac433fbbe8ba9d835e2e9f`, pay tx `bf262d27c73f1832b518f82c114b1346e038b005a4fc4656ab015ec7947702aa`, read back Paid.
- CAP-84 re-check: SAC `transfer` of 1 XLM to a W address (id 2), tx `b29e37e0a8a75817bb423e381eb30d17101eadf0335a325adae265ddca1043e2`, ledger 6253656. RPC event topics `["transfer", G..., C..., "native"]`, data `{amount, to_muxed_id: 2}`, event id suffix `-0000000000`. Horizon `asset_balance_changes[0].destination_muxed_id` = "2". Still holds.
- Archived-entry must-test on Testnet (on an older third-party contract, `CBB6RE3RL6EQMXCC5VUIIVMP6TVXWX7GUJN2LTWKZAXRXUPMVIRXRX6C`, whose instance had expired: last modified ledger 6060009, `liveUntilLedgerSeq` 0):
  - Simulating a call that touches it succeeds; RPC returns `transactionData.ext.v1.archived_soroban_entries = [0, 1]`, i.e. protocol 23+ restores the archived entries inside the same transaction. The call did not fail and did not read a default.
  - `stellar contract restore` on its instance: tx `7d00ebaaf12e2a54c89e82dcda2648500df88de9918b1a87d05758f64d2f8fc4`, new TTL ledger 6374644. Restore works.
  - The SDK 30 test host does the same (an expired persistent entry is restored on access); the contract test asserts an archived invoice reads back exactly as stored, never as a default or Settled.
- Full contract: pure `machine.rs`, `book` (batched, capped at 20), `refund_surplus`, `withdraw`, `refund_paid`, `void`, `expire`, `return_stray`, `extend_ttl`, views `invoice`, `bookings`, `invoice_count`, `last_booking`, `unaccounted`. Checked arithmetic, stored destinations only, no loops over invoices, TTL extend to 518,400 ledgers below a 432,000 threshold.
- Full contract live on Testnet: contract `CC43JTDOZAB767SG7ODIT2BHEGZ2XVRYJPK43QQ3T27R5MPPTU5DEG4C`, wasm `e8faa05cb5d257f3ea939d7701f72aeb75f3f9570b0c1693696ebfb8f381f371`, install tx `b55d7bfca021cf69cad56a488f5b064804c1621f044bdeab659b6ea0f1b7136a`, deploy tx `c09e42127f1f2a97f7e4f3f39b6286373d1e06a1138304a94618e01fda3398f0` (ledger 6253812). Smoke run:
  - INV 1 (5 XLM): create `3f3adc290de3dbe0bbae0d08c911344b04840738e6498fcfa3c10de71eca4f89`, pay `651d8e4f6cb80e88efcb789caf0a6b913a9a9e594fe757e4081e73c2043a9a0e`, withdraw `f8a83fbfb457d6dde58e787def93837084dbb3009389ab8c8d17ef09075cbbd9`, read back Settled (held 0, paid 5 XLM).
  - INV 2 (2 XLM): create `2876f88ec50cac31a37b6a118393b2035d8ff81d0ac7b1167cd1d6f95f8db846`; 2 XLM SAC transfer to its W address `WC43JTDOZAB767SG7ODIT2BHEGZ2XVRYJPK43QQ3T27R5MPPTU5DEAAAAAAAAAAAAKPLW`, tx `6bf4c16414f2f6cb8289ac49df627ba1d77eb718ab4db6ee84b2b8dad90cf3db` (ledger 6253820, event index 0); `book` tx `65054a0a390db6f384d8bcc540d26193950e395919960a1b107fc29be50ab6e5`; read back Paid; a second `book` of the same event simulated to `Error(Contract, #110)` (DuplicateEvent); `last_booking` = [6253820, 0]; `unaccounted` = 0.
  - `extend_ttl(1)` tx `cf52a74a75cbf9c9886994779a09b0d62fb3f06b3dc145cee61bceeb07a70d46` succeeded.
- `deployments/testnet.json` holds the full contract and the milestone contract.
- Name check: "docket" is heavily used on GitHub (2,735 repos with it in the name; top: Docketeer 878 stars, netvarun/docket 708, chrisguidry/docket 152). npm `docket` is taken (v1.1.0, "Build a docket of tasks as you work."). Nothing registered.
In progress: none.
Next: Phase 2 (on Hammed's go-ahead).
Tests run:
- `cargo test` (in `contract/`) -> 96 passed, 0 failed: machine 4, transitions 23 (t01 to t23), rejections 23, matrix 1 (49 cells), pay 20, Expired 4, accounting 7, security 8, auth 5, random walk 1 (200 steps, fixed seed). `assert_invariants` runs at the end of every contract test and after every random-walk step.
- `cargo fmt --check` -> clean.
- `cargo clippy -- -D warnings` -> clean; also clean with `--all-targets`.
- `cargo audit` (cargo-audit installed for this) -> 2 vulnerabilities, 2 unmaintained warnings, all through soroban-sdk 30.0.0's host-side dependencies (soroban-env-host): crypto-bigint 0.5.5 (RUSTSEC-2026-0387), curve25519-dalek 4.1.3 (RUSTSEC-2026-0620), chrono 0.4.46 and paste 1.0.15 unmaintained. `cargo tree --target wasm32v1-none` shows none of them in the contract wasm. Fixing them would need a soroban-sdk change, which is pinned.
Builds run: `stellar contract build` -> docket.wasm 17,560 bytes, hash `e8faa05c...f371`, same as the deployed wasm.
Deviations from CLAUDE.md:
- `init` is the constructor (`__constructor(merchant, token)`), as the brief prefers. A second init is rejected by the host, so there is no `AlreadyInitialized` code. Tested.
- Error codes start at 101. A failed token transfer surfaced as our code 10 when ours started at 1 (the token's balance error is 10), so the UI could have misread it. Names unchanged; the table is in `docs/STATE-MACHINE.md`.
- Added `PastDueDate` (pay after due date), kept apart from `LatePayment` (book with `paid_at > due_date`).
- Archived entries: the plan says "the contract rejects calls on records it cannot read". On protocol 30 an archived entry is restored inside the transaction that touches it and reads back exactly as stored. The rule that matters (never read as a state, never Settled) holds. No rule was changed; the doc says what really happens.
- stellar-cli 30.0.1's RPC client ignores this sandbox's HTTPS proxy. I ran a small local relay (scratchpad only, not in the repo) and pointed a `testnet-relay` network at it. Nothing about the contract depends on it.
- The commit "Add Expired and late-deposit tests" lists the accounting module before its file landed in the next commit, so that one commit does not compile on its own.
Open questions for Hammed:
- The Testnet merchant key lives in this cloud container's stellar keystore and goes when the container is reclaimed. Phase 2's aging invoices need a merchant key that survives. Should the demo instance be redeployed from your own key, or how should the key be kept?
- Please confirm the decisions in CLAUDE.md section 16: batched `book` (max 20, all-or-nothing); `paid` untouched by `withdraw` and `refund_paid`; client and note public on-chain with caps 48/96; added views `bookings`, `invoice_count`, `last_booking` and public `extend_ttl`; `init` as constructor; booking `source` with no tx hash for `pay`; `return_stray` returns other tokens in full; keeper skips `PaymentRecorded` transactions and uses `last_booking`; pay-page warning for unknown wasm hashes; Judge Mode deploys a fresh instance per judge; Expired path shown from pre-seeded transactions; homepage re-written, `design-reference/` not committed.
- The name "Docket" is widely used (see above). Keep it?
- A cloud environment named `docket` (personal) was created to allow the Testnet RPC, Horizon and Friendbot hosts.
Not verified:
- Freighter signing a `pay` call: not testable in this sandbox (no browser extension or wallet). Please try it in your browser against `CC43JTDOZAB767SG7ODIT2BHEGZ2XVRYJPK43QQ3T27R5MPPTU5DEG4C`.
- A Docket record archived on Testnet itself: the network's minimum persistent TTL is 120,960 ledgers (about 7 days), so it could not happen inside Phase 1. Archive behaviour was seen on another contract and in the SDK test host.
- That `extend_ttl` raised a TTL on Testnet: the call succeeded, but the entry was already above the 432,000 threshold, so no change was expected. The bump itself is checked in the unit test.
- A duplicate booking against an archived seen-event marker (reasoned from the restore behaviour, not tested).
- X (Twitter) handle check: x.com is not reachable from this sandbox.
