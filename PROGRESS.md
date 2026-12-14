# Docket progress

## Phase 1: contract and state machine  (started Tue 15 Dec 2026, 00:20 WAT)
Done:
- Environment: rustc/cargo 1.97.0, target wasm32v1-none added, Node 22.23.5, stellar-cli 30.0.1 built from crates.io (needed `pkg-config libdbus-1-dev libudev-dev` from apt).
- Versions are real releases: soroban-sdk 30.0.0 (crates.io), stellar-cli 30.0.1 (crates.io, newest), @stellar/stellar-sdk 17.5.0 (npm, newest 17.x).
- Testnet RPC reports protocol 30 (`getVersionInfo`: rpc 30.0.1, core 30.0.0).
- State machine doc committed first (`docs/STATE-MACHINE.md`).
- **Milestone: minimal contract on Testnet** (`__constructor(merchant, token)`, `create_invoice`, `pay`, `invoice`, `bookings`):
  - wasm hash `9eb307323c1a098e26816255da413fcad981ddd77df7f638892c8fb6cb01a6ec`, install tx `45c48702c1c8b9abd66bc27333af6cb0ec31b697bbb3ffd35b046b04ab10f8d5`
  - contract `CDYZY23F42KNNXSR3U3HAOLJ7CQ3OY7Z5XJ5HGCSJ7TBKFZ34CIBLTOV`, deploy tx `249cee7fbb2041d6252c4059719518ad5cce2ec8d6752b220da39bb1137417a8` (ledger 6253649)
  - CLI smoke: `create_invoice` (10 XLM) tx `d4acf1c2ea47408cfd944d1d922e39097070d7a9acac433fbbe8ba9d835e2e9f` returned id 1; read back Open, paid 0; `pay` 10 XLM tx `bf262d27c73f1832b518f82c114b1346e038b005a4fc4656ab015ec7947702aa`; read back state Paid, paid = held = 100000000, payer recorded.
- CAP-84 re-check: 1 XLM SAC `transfer` to `WDYZY23F42KNNXSR3U3HAOLJ7CQ3OY7Z5XJ5HGCSJ7TBKFZ34CIBKAAAAAAAAAAAAKUVO` (id 2), tx `b29e37e0a8a75817bb423e381eb30d17101eadf0335a325adae265ddca1043e2`, ledger 6253656. RPC event: topics `["transfer", G..., C..., "native"]`, data `{amount: 10000000, to_muxed_id: 2}`, event id suffix `-0000000000`. Horizon operation `asset_balance_changes[0].destination_muxed_id` = "2". Behaviour still holds.
In progress: early must-tests (Freighter, archived entries).
Next: `machine.rs` with tests, full contract, all section 6 tests, redeploy.
