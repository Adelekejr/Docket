# Docket progress

This is the build log, written session by session as the work happened. Entries are kept as written at the time, so older ones mention files that no longer exist (the private build brief and plan, removed before publication) and lines like 'in progress' that were later finished. The Cleanup entry at the end explains the removals.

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
Deviations from the build brief:
- `init` is the constructor (`__constructor(merchant, token)`), as the brief prefers. A second init is rejected by the host, so there is no `AlreadyInitialized` code. Tested.
- Error codes start at 101. A failed token transfer surfaced as our code 10 when ours started at 1 (the token's balance error is 10), so the UI could have misread it. Names unchanged; the table is in `docs/STATE-MACHINE.md`.
- Added `PastDueDate` (pay after due date), kept apart from `LatePayment` (book with `paid_at > due_date`).
- Archived entries: the plan says "the contract rejects calls on records it cannot read". On protocol 30 an archived entry is restored inside the transaction that touches it and reads back exactly as stored. The rule that matters (never read as a state, never Settled) holds. No rule was changed; the doc says what really happens.
- stellar-cli 30.0.1's RPC client ignores this sandbox's HTTPS proxy. I ran a small local relay (scratchpad only, not in the repo) and pointed a `testnet-relay` network at it. Nothing about the contract depends on it.
- The commit "Add Expired and late-deposit tests" lists the accounting module before its file landed in the next commit, so that one commit does not compile on its own.
Questions at the time:
- The Testnet merchant key lives in this cloud container's stellar keystore and goes when the container is reclaimed. Phase 2's aging invoices need a merchant key that survives. Should the demo instance be redeployed from your own key, or how should the key be kept?
- Please confirm the decisions in the build brief section 16: batched `book` (max 20, all-or-nothing); `paid` untouched by `withdraw` and `refund_paid`; client and note public on-chain with caps 48/96; added views `bookings`, `invoice_count`, `last_booking` and public `extend_ttl`; `init` as constructor; booking `source` with no tx hash for `pay`; `return_stray` returns other tokens in full; keeper skips `PaymentRecorded` transactions and uses `last_booking`; pay-page warning for unknown wasm hashes; Judge Mode deploys a fresh instance per judge; Expired path shown from pre-seeded transactions; homepage re-written, `design-reference/` not committed.
- The name "Docket" is widely used (see above). Keep it?
- A cloud environment named `docket` (personal) was created to allow the Testnet RPC, Horizon and Friendbot hosts.
Not verified:
- Freighter signing a `pay` call: not testable in this sandbox (no browser extension or wallet). Please try it in your browser against `CC43JTDOZAB767SG7ODIT2BHEGZ2XVRYJPK43QQ3T27R5MPPTU5DEG4C`.
- A Docket record archived on Testnet itself: the network's minimum persistent TTL is 120,960 ledgers (about 7 days), so it could not happen inside Phase 1. Archive behaviour was seen on another contract and in the SDK test host.
- That `extend_ttl` raised a TTL on Testnet: the call succeeded, but the entry was already above the 432,000 threshold, so no change was expected. The bump itself is checked in the unit test.
- A duplicate booking against an archived seen-event marker (reasoned from the restore behaviour, not tested).
- X (Twitter) handle check: x.com is not reachable from this sandbox.

## Phase 2: client, keeper, end-to-end  (15 Dec 2026, WAT)
Done:
- New long-lived Testnet merchant `GC7YH63JO3O4FIYVPXVLMHCUYMHDKASUG2LCYXJWT7RAVL7BW7XRH2AT` (secret only in the `docket` environment variable `DOCKET_MERCHANT_SECRET` and this container's keystore; `git grep` finds it nowhere). Demo instance redeployed from it: `CAU577DGR6ZQHFZEGKMOQWKDIROWYEU7HAO7MAH5KKONCJSKLTP5SJWF`, deploy tx `e6c179beeaeda8e73268337fe960116ecdda467bd52f586473eda0c76e97b4bb` (ledger 6258979), same wasm `e8faa05c...f371`.
- Aging invoices seeded first on the demo instance (`deployments/aging.json`): INV 1 Halden & Oak Studio 3 XLM, on-time W deposit `82406548a56d7a79fd78895aa1f600ef7a3351a040e97ad9fcb2a052943ec618` left unbooked; INV 2 Mira Kovač 5 XLM, short `pay` of 2 XLM `6c3cc5c982ff4744b95def7336d450816bf0f25e646186f36877971d6fce3802`. Read back Open and PartiallyPaid, unaccounted 3 XLM.
- `docs/KEEPER.md` committed before keeper code.
- Spikes:
  - (a) Horizon path: BLOCKED (see Deviations). RPC event_index = position among the tx's contract events = RPC id suffix, checked on real txs.
  - (b) Deploy from wasm hash with the SDK (`createCustomContract`): works in Node. Tx `9a5fc431b958efb62b13cd1132f0af5eb157e202ad96146c6a7ba3ee9010fa74` made `CAHD3WYVP24FUNAOLMBLJ2333COBIT2ZE6JFQZDNE2N5B7RTFR7QYGP4`; create `2825371d...95e8`, pay `2a338a4b...6db9`, Paid. Browser: not verified (Phase 3).
  - (c) `pay` signed by a throwaway key: works, tx `79e21d2677f2ad92ee83f9b00d2222bed6cdcb73946a3149f3076802b4e6d707`.
  - (d) W transfer with the SDK: works, tx `5fde913e3c287a78fd8fabbbe21d811a9a5b0cdf0cb1d0b82a720007428fca04` (event index 0, muxed id 3), then booked `b7b22998...ef327`, Paid.
- Client library `client/src`: config, address and pay-link, errors, tx, contract, token, friendbot, events (RPC), sandbox, keeper reducer, classifier, runner, RPC ports.
- `npm run e2e` on Testnet, fresh instance `CCJUGCFUGETTKGBIBNGQ45GDXQEC5YZFGLWZN6RB3RXTSWKDWPBDQFQH` (deploy `5db309ca76f8987f1eafeb771dd127eef0e87632457a4ba494502a4302f35cd0`):
  - pay 25 XLM `9041f7497196ae5c1813a8b55d11c620c90831ddce71b2d0dacf169432f434b9` Paid, withdraw `169bfcf684c8c6d375cf1cf634b540f19e27463da9c4aac827f83868dcc03f71` Settled.
  - W transfer `07c70a0a494691b8b7b5f89bb26f3850fb6e3a8f9cdcbe0646ac8821c6f5ba01`, keeper booked it, Paid.
  - overpay 13/10 `de0b4e268c955d07cb4da8620c2d97ad7edc090edb420867fd02bd2205b252d2` Overpaid, refund_surplus `986a0e3389441eed61e142f9daaacce71ff42d5e6ef1990c1b4d04a3aaa819f2` Paid.
  - short 5/8 `9932f02dfecf988b82f87d0130a4bfd7a56fb2d822e72a7637f69f4f5205dfd6` PartiallyPaid.
  - strays: plain-contract transfer `a0a6d48c41c038d8e815de9c4653971dcce204fc78e4a69dce5f290e37a952a3` (NoInvoiceId) and W transfer after due date `21eb4ffd57f31e78d54e60f445575a5104b736b31a67169a060f95d48463fa15` (LatePayment), both classified as strays; return_stray `cbc0bc74e85dee32897beb9b1a768f38c50cd206b544e6b87f2b08345e2d616e`, unaccounted back to 0.
- `demo-w-payment` plus `keeper-book`, on instance `CBG65R3MR6RYN243CG43YYMD5763VYSK45PTHVTI3GWYDHVYXVZHKR5Q` (demo merchant, deploy `05a758a87ebfc38256f3e19cdd5dfe6b40a87105c1ebf9bc09e6477c5e9ca6b2`), INV 1 Northwind Print 4 XLM (create `20a0a5c6a00f03604ed641f7db2396fe72235bbc6a6fb1e3e83c5b24e43c6857`): W transfer `d058bb5dd7b8dc91efc82018fd222f4cc13ed4df71444ea1a8e223eda594a2ed`, keeper `book` `368f29f1cb62c43fdb3a13598fc8457ae40b732a9df1f2f37ac8b2e6c3509826`, read back Paid with one `Book` booking. A separate instance was used because the keeper would book the aging deposit on the demo instance; `keeper-book` refuses the demo instance until the aging invoice is expired.
- README holds the W-payment steps (script and stellar-cli). `.env.example` lists the two public variables.
In progress: aging finish. Runs after Fri 18 Dec 2026 08:28:50 WAT: `npm run seed-aging -- finish`, with `DOCKET_MERCHANT_SECRET` (checked 15 Dec 08:47 WAT in a new session: it derives the merchant `GC7YH63J...H2AT`).
Next: Phase 3 (on Hammed's go-ahead).
Tests run:
- `cargo test` (contract) -> 96 passed, 0 failed. `cargo fmt --check` clean. `cargo clippy --all-targets -- -D warnings` clean.
- `npm test` (vitest) -> 4 files, 119 passed: address 17, keeper reducer (full state by event matrix), classifier 6, runner 8.
- `npm run typecheck` -> clean.
- `npm run e2e` -> passed on Testnet (hashes above).
Builds run: none new (contract unchanged since Phase 1; wasm hash the same).
Deviations from the build brief:
- Horizon fallback blocked. Testnet Horizon 30.0.1 rejects contract ids on `/accounts/{C}/operations|payments|effects` (400), has no `/contracts` route (404), ignores `?contract=`, and its transactions have no `result_meta_xdr`, so event_index cannot be computed from Horizon. Horizon does show `destination_muxed_id` once a tx hash is known. For now the keeper stops with "history older than the RPC window" when its cursor is more than about 7 days old. No ScanningHorizon path is built. Needs your decision.
- `demo-w-payment` uses the SDK (Friendbot payer, W address, token `transfer`) instead of calling stellar-cli; the CLI steps are in the README. Added `keeper-book` (not in the brief) to run the keeper from a terminal.
- RPC calls from this sandbox go through a local relay (`NEXT_PUBLIC_DOCKET_RPC_URL=http://127.0.0.1:8765`); not in the repo. Without the override the code uses soroban-testnet.stellar.org.
- Phase tag skipped, as you asked.
Questions at the time:
- Horizon fallback: accept "RPC window only" (dashboard must be opened at least weekly, and older unbooked deposits show as a clear error), or should I look for another history source?
Not verified:
- Browser deploy and Freighter signing (Phase 3).

## Phase 3: the app  (started 15 Dec 2026, WAT)
Done:
- Horizon decision recorded (Hammed, 15 Dec): keeper is RPC-only. `docs/KEEPER.md` (history section, table now 10 rows, ScanningHorizon removed), plan section 3, 6 and Known limits, README Known limits. Reducer, runner and tests updated.
- Homepage design proposal: two options as static mocks (scratchpad only, not committed, no earlier design reference opened). Screenshots at 390 and 1440 px for homepage, dashboard and pay page in `docs/screens/phase-3/proposal/`:
  - Option A "Ledger": white ruled paper, margin column with section numbers, hairlines, flat, receipt-style pay slip.
  - Option B "Console": grey canvas, floating white cards with soft depth, ink hero and panels, bento grid, bottom tab bar on phone.
  Both keep the locked palette, fonts and logo, use example data labelled "Example data", and use "Booked by merchant" / "Recorded by contract".
- Hammed chose Option B (Console) with 7 fixes; all 7 done (white hold-to-pay label, hint under the states grid, phone tab bar clears the list, hero and pay card balance, no client wrapping at 1440, "Built on Stellar Testnet" and no duplicate check on the phone hero, mono labels and ruled tables).
- State docs first: `docs/APP-STATES.md` (wallet, Judge Mode, pay flow), then reducers in `client/src/flows/` with full matrix tests.
- Web app (`web/`, Next.js 16.5.1): tokens, fonts via next/font, spring easing as CSS `linear()` (no animation library), reduced motion everywhere, animation paused off-screen and in hidden tabs.
- Homepage: nav, hero with looping invoice card (Open, address types, payment arrives, Received on-chain, Booked by merchant, Paid, stamp), ledger routes, seven states, proof section, hold-to-pay card, footer. All copy in `web/src/content/home.ts` (placeholder).
- Dashboard: metric cards, keeper status, unbooked bar, invoice table with tabs and search, inspector (trail, W address, pay link, Proof Inspector, actions with disabled reasons), Deposits (strays, return), Proof (all bookings with the Inspector), new-invoice form (public-data notice, byte caps, local due date with zone, QR result).
- Judge Mode (throwaway key in sessionStorage only) and Freighter (deploy or use an existing contract).
- Payer page `/pay/[contractId]/[invoiceId]`: link validation, unknown-wasm warning, can pay / short payment / closed after due date / receipt / voided / expired / not found / unreadable, live watch for Received on-chain (unbooked), QR, Pay with Freighter, Testnet 1-Click Pay (payer key per tab, sessionStorage).
- Screenshots in `docs/screens/phase-3/` at 390, 820, 1440, 1920 (home, dashboard, new invoice, pay open, pay short, pay receipt), plus deposits, proof, phone tab bar in a normal viewport, invalid link. Seeded on a fresh throwaway Judge instance each run, not the demo instance.
In progress: none.
Next: Phase 4 (on Hammed's go-ahead). Aging finish still runs on Fri 18 Dec via the scheduled task; INV-1 untouched.
Tests run:
- `cargo test` (contract) -> 96 passed.
- `npm test` -> client 6 files, 261 passed; web 1 file, 4 passed.
- `npm run typecheck` -> clean (client and web).
- `npm run smoke --workspace web` (Playwright, Testnet, local `next start`) -> 1 passed: Judge Mode, create invoice, Testnet 1-Click `pay`, "Recorded by contract", Paid. Pay tx f9c5822320c26abfbccb978e37baeb8367a1966823dcca00a66b0f6bf3ed0ea8.
- `node web/scripts/screens.ts` -> all shots taken, no horizontal overflow at any width.
- Time zones: pay page opened with the browser set to Africa/Lagos and to America/New_York shows the due date in each zone (screenshots showed UTC only because the test browser runs in UTC).
Builds run: `npx next build` (web) -> passed, 7 routes.
Deviations from the build brief:
- Keeper table has 10 rows, not 13 (Horizon rows removed by Hammed's decision).
- Added dev dependencies @types/react 19.3.4 and @types/react-dom 19.3.0 (not in section 13; needed for TypeScript with React). Asking for approval.
- Wallet table has an extra first state "Detecting" (before the extension answers).
- `/judge` from the hero is a Phase 4 route; it is a 404 until then.
Questions at the time: approve the two type packages; approve the homepage copy (list in the report); the hero now shows one payment (Open to Paid), not 100 + 150; keep or drop the Tavi Rentals part-paid ledger row?
Not verified: real Freighter signing in a browser (no extension in the sandbox); the keeper once stopped during a screenshot run with an unreadable error (likely an RPC rate limit, not reproduced); the error text is now readable.

## Phase 4: walkthrough, proof, docs  (15 Dec 2026, WAT)
Done:
- Before Phase 4 (Hammed, 15 Dec): homepage motion videos `docs/screens/phase-3/homepage-motion-1440.webm` (2.0 MB, 23 s) and `-390.webm` (1.7 MB, 31 s); part-paid row dropped from the homepage ledger; keeper retries a failed scan once after 2 s before Failed (doc first in `docs/KEEPER.md`, 2 new runner tests).
- Freighter checks (extension 5.54.0 built from its public GitHub source; the Chrome Web Store download host is blocked here), loaded into Playwright's Chromium:
  - Payer: connect, then `pay` signed in Freighter's Confirm Transaction popup on Test Net: Recorded by contract, tx `4a08af73d355ed8b674ba3d5850db9951617860f1010d8a9633eab0c779cd58a`.
  - Merchant: connect, "Deploy my Docket contract" (signed in Freighter) made `CASBD4GK6EDXIQ4WLBH4ATJ2LRRUUZTTNLF6B42KI23LR4EL77AJL3HE`, then create_invoice signed in Freighter. So a Freighter user can create their own instance; not Judge Mode only.
  - The check script lives outside the repo (it needs the extension build and its test-only mnemonic library).
- `docs/APP-STATES.md` Judge Walkthrough table, then `client/src/flows/walkthrough.ts` with matrix tests.
- `/judge`: five live scenarios (exact payment, accidental short payment, overpay then surplus refund, payment to the W address booked by the keeper, stray deposit returned) plus the Expired path from `deployments/aging.json`, unrun steps shown as scheduled.
- `/proof`: every recorded transaction (`deployments/proof.json`) with explorer links, and a live Proof Inspector on the real W-address payment (contract `CBG65R3M...HKR5Q`, INV-0001): Paid, Booked by merchant, "Matches the chain".
- `npm run check-proof` decodes each recorded tx from Horizon and checks it exists, succeeded and touched the listed contract. It caught 3 entries I had grouped under the wrong contract; fixed with per-item contract IDs.
- README (what, who, how to run, trust model, known limits, mocked/unfinished, future), AGENTS.md, MIT LICENSE, `npm run demo`, Node engines >= 22.18.
- Screenshots `docs/screens/phase-4/`: judge and proof at 390, 820, 1440, 1920, plus the walkthrough after a live W-address run at 1440 and 390.
In progress: aging finish (scheduled task, Fri 18 Dec 08:40 WAT). INV-1 untouched.
Next: Phase 5 (on Hammed's go-ahead). After 18 Dec: rebuild so `/judge` shows the finished Expired path, run `npm run check-proof`.
Tests run:
- `cargo test` -> 96 passed. `npm test` -> client 285 passed, web 4 passed. `npm run typecheck` -> clean.
- `npm run smoke` (local `next start`, Testnet) -> 2 passed: Judge Mode pay, and all five walkthrough scenarios (1.4 min).
- `npm run check-proof` -> 25 of 25 transactions check out.
- Fresh clone (empty folder, `git clone` of the private remote at 344f2d7): `npm run demo` -> installed (18 s), built, started first try, all routes 200. In that clone: `npm run smoke` 2 passed, `npm test` 285 + 4 passed, typecheck clean, `check-proof` 25/25, `cargo test` 96 passed.
Builds run: `next build` -> passed, 9 routes.
Deviations from the build brief:
- `/judge` adds a "Payment to the W address" scenario next to the brief's list (it is the main demo path).
- Stellar Registry publish skipped (optional, cut first).
Questions at the time: README wording needs your approval (it is new copy); the `/judge` and `/proof` page texts too.
Not verified: Freighter from the Chrome Web Store (we used a build from source of the same version); sending to a W address from Freighter itself; the Expired path's finishing steps (run on 18 Dec).

## Phase 5: hardening  (15 to 18 Dec 2026, WAT)
Done:
- Removed the two homepage-motion .webm files with `git rm` (f2301e2; no history rewrite). `*.webm` and `*.mp4` are now in `.gitignore`.
- README Known limits: the `cargo audit` result (below) and "client name and note are public on-chain". README re-read against the code: commands, env vars, keeper, Inspector and Freighter claims all match. Added a link to the backup list.
- Dead-code sweep: 28 `export` keywords on names used only in their own module removed. No unused files, no TODOs, no `console.log` in app code. Every dependency is imported. clippy and fmt are clean.
- Cross-device pass: `node scripts/screens.ts phase-5`, every route at 390, 820, 1440 and 1920 (44 screenshots in `docs/screens/phase-5/`). No horizontal overflow at any width; checked by eye.
- TTL: every contract instance, invoice record, bookings list and booked-event marker we show (9 Docket contracts, 32 records) and both wasm entries extended to the network maximum (about 180 days, to about 13 Jun 2027) from a throwaway source account: 20 transactions, all successful on Horizon, listed in `docs/TESTNET-BACKUP.md` with each record's new expiry. The demo INV-1 was left alone (about 30 days left, to about 14 Jan 2027) and is extended after the aging finish.
- `docs/TESTNET-BACKUP.md`: every contract ID, wasm hash and transaction hash shown in the docs and pages, with ledger and close time, plus screenshot links.
- Chain re-check: all 40 transaction hashes exist on Horizon and succeeded; 11 contract IDs fetched (10 run the expected wasm, 1 is the native token); both wasm hashes fetched. `stellar contract build` reproduces wasm hash e8faa05c….
- Review fixes (17 Dec 2026): the keeper clamps a scan older than the RPC window to the oldest ledger, carries on and warns "Older payments could not be scanned" (KEEPER.md row 11 RESCAN and `gap` added; reducer and runner tests); "Rescan history" on the Deposits tab; sandbox.ts comment now says Judge Mode keys live in sessionStorage for the tab; "matched without a memo" copy in README and home.ts; homepage example hash has no Copy button and no real hash; placeholder comment gone from home.ts; hero W address wraps in three equal lines; Amount/Received spacing in the invoice table; pay page without Freighter shows Testnet 1-Click Pay first with a short Freighter note (any width; a phone never has the extension). Phase 5 screenshots re-taken.
- Aging finish (18 Dec 2026, 08:40 WAT, scheduled run): `npm run seed-aging -- finish` on the demo contract. expire A `2454ff12…` and B `e15d2bcd…`; booking A's on-time deposit rejected in simulation with WrongState (106); return_stray of 3.00 XLM `f32b12a0…`; refund_paid of B's 2.00 XLM `9730ed99…`. Read-back: both Expired, B held 0, unaccounted 0. Recorded in `deployments/aging.json`.
- INV-1 TTL extended after the finish to ledger 9,421,607 (about 16 Jun 2027), tx `ff97cd37…`; backup list updated with it and the four finish transactions.
- /judge Expired path now shows every step as done, with the contract's answer for the simulated `book` and the read-backs; the scheduled-step code is removed. README Friday note updated (review item 8).
- Submit retries once after TRY_AGAIN_LATER with a 2 s pause (`sendOnceMore` in client/src/tx.ts, 4 tests; review item 9).
- Fixed: the demo contract ID under the Expired path made /judge scroll sideways at 390 (149 px). Cause: in CSS modules a global class in a selector (`.contract .mono`) is renamed, so the rule never applied. Fixed with `:global(.mono)`. Screenshots `docs/screens/phase-5/judge-expired-*.png`, no overflow at any width.
In progress: none.
Next: only on Hammed's word, right before the repo goes public: delete the build brief, the build plan and docs/screens/phase-3/proposal/, and fix links to them.
Tests run (18 Dec, after the aging finish): `npm test` -> client 298 passed, web 4 passed; `npm run typecheck` -> clean; `cargo test` -> 96 passed; `cargo clippy --all-targets -- -D warnings` and `cargo fmt --check` -> clean; `npm run smoke` -> 2 passed; `npm run check-proof` -> 29 of 29.
`cargo audit` -> 1,650 advisories, 227 crates: 2 vulnerabilities (crypto-bigint 0.5.5 RUSTSEC-2026-0387; curve25519-dalek 4.1.3 RUSTSEC-2026-0620) and 2 unmaintained warnings (chrono 0.4.46 RUSTSEC-2026-0543; paste 1.0.15 RUSTSEC-2024-0436). All four come in only through soroban-sdk's `testutils` dev-dependency; `cargo tree --target wasm32v1-none -e normal` shows none in the deployed wasm.
Builds run: `npm run build` (web) -> ok; `stellar contract build` -> ok, hash e8faa05c….
Deviations from the build brief: none.
Questions at the time: ten other CSS-module rules use a global class the same way (`.cr .mono`, `.row .mono`, `.recRow .mono`, `.secHead .label`, `.cnode .mono`, `.pr .mono`, `.steps .mono`, `.featureHead .label`, `.item .label`/`.itemOn .label`, `.head .label`) and have never applied. Turning them on changes approved looks (for example teal section labels); removing them changes nothing on screen. Which?
Not verified: none.

## Email or passkey wallet (Privy), branch feat/privy-wallet  (18 Dec 2026, WAT)
Done:
- Branch `feat/privy-wallet` from main b06b7b1. Not merged, no tag.
- `docs/APP-STATES.md`: the email or passkey wallet state machine (14 rows), its messages, the wallet panel and Withdraw rules, and pay-flow row 10 `PAY_WITH_PRIVY`. Committed before the code.
- `@privy-io/react-auth` pinned at 3.53.1 (lockfile committed). No other dependency.
- Reducer `client/src/flows/privy.ts` with full matrix tests; `PAY_WITH_PRIVY` in the pay flow.
- `web/src/lib/privy.ts`: `privySigner` implements the existing `Signer` (tx hash signed through `signRawHash`, 64-byte signature required, added to the envelope). `client/src/tx.ts` is unchanged.
- `web/src/lib/withdraw.ts`: plain G destinations only (`StrKey.isValidEd25519PublicKey`); spendable = native − selling liabilities − (2 + subentries + sponsoring − sponsored) × base reserve − fee, with base reserve from Horizon's latest ledger and fee from Horizon fee stats; a missing destination gets a plain message; classic native payment built with the existing @stellar/stellar-sdk.
- Privy is mounted only in `/app` and `/pay` layouts, email and passkey only, Ethereum and Solana wallets off. The Stellar wallet is created only after the visitor chooses to sign in and has none. Without `NEXT_PUBLIC_PRIVY_APP_ID` every email or passkey option is hidden (checked: build passes, 0 sign-in buttons on /app and the pay page).
- Pay page: "Sign in with email or passkey", Fund on Testnet when unfunded, "Pay with email or passkey wallet" (calls `pay`), wallet button in the header.
- Onboarding: the same deploy or attach flow as Freighter, signed with the email or passkey wallet (`Merchant.kind` "privy"). A signed-in email or passkey wallet is used before a connected Freighter. Book button works for it.
- Wallet panel: full address with Copy, Testnet XLM balance, Fund on Testnet, Withdraw with a confirm step and explorer link, Sign out. Opens from the address in the dashboard side panel, the phone top bar (900 px and below) and the pay page header.
- README (env var, Known limits, Mocked or unfinished), AGENTS.md env var and `.env.example` updated.
In progress: none.
Next: Hammed's review of the branch.
Tests run: `npm test` -> client 422 passed, web 24 passed (privySigner 5, Withdraw 15); `npm run typecheck` -> clean; `npm run smoke` -> 2 passed; `npm run check-proof` -> 29 of 29.
`npm audit` -> 16 (3 moderate, 13 high). main had 2 moderate (semver through @stellar/freighter-api). The 14 new ones come through Privy's dependencies (ws 8.0.0 to 8.22.2, GHSA-37g9-w4hg-h9qr; zod below 4.6.6, GHSA-mrhx-c7xc-m3w5; and the @reown/appkit packages that depend on them). npm's only fix is Privy 3.17.0, a downgrade off the pinned version, so nothing was changed.
Builds run: `npm run build` -> ok; also ok with `NEXT_PUBLIC_PRIVY_APP_ID` empty.
Screens: pay page and /app onboarding, signed out, at 390, 820, 1440 and 1920; no horizontal overflow. Not committed. In this sandbox Privy's servers are blocked, so Privy never reports ready and the sign-in button shows disabled.
Deviations from the build brief: none. The Privy dependency was added on Hammed's instruction.
Questions at the time: the audit findings above.
Not verified: a live email sign-in in this app; passkey sign-in; Stellar wallet creation from the app; the signed-in wallet panel; Fund, Pay and Withdraw with the email or passkey wallet (Withdraw not verified live); the layout of the signed-in header and panel at each width.
Follow-up (18 Dec 2026): Privy stays at 3.53.1 and the audit findings are accepted (README Known limits line added; `npm audit fix` not run). /judge no longer pulls Privy code: the wallet type, context and `usePrivyWallet` moved to `web/src/lib/privyContext.ts`, which imports nothing from Privy. Only the /app and /pay layouts mount `PrivyWalletProvider`. `npm test` -> client 422, web 24 passed; `npm run typecheck` -> clean; `npm run build` with the App ID set -> ok. First-load JS, measured from each page's HTML script tags and gzipped (Next 16 no longer prints it): / 183.3 kB, /judge 319.5 kB, /proof 311.3 kB, /app 701.7 kB, /pay 700.1 kB. Privy chunks in first load: 0 on /, /judge and /proof, 6 on /app and /pay. /, /judge and /proof make no requests to Privy; Next's link prefetch of /app still downloads Privy chunks there after load, without running them.

## Cleanup  (18 Dec 2026, WAT)
Done:
- `CLAUDE.md` and `docket-build-plan.md` were the private build brief and plan used while building. They were removed before publication. `docs/STATE-MACHINE.md` no longer points at them; it is this repo's contract specification on its own. Older entries above still name them and are left as written.
- README reordered for readers (problem, what Docket does, who it is for, try it with images, then the details); the live demo link added; email sign-in described as tested by hand, passkey as not verified.
Files changed:
- Step 1: `README.md`.
- Step 2: deleted `CLAUDE.md`, `docket-build-plan.md`; changed `docs/STATE-MACHINE.md`, `PROGRESS.md`.
- Step 3: kept five screenshots, moved to `docs/screens/` (home-1440, dashboard-1440, pay-open-390, judge-1440, proof-1440, from phase-5). Deleted every other file under `docs/screens/` (94 files, including `phase-3/proposal/`): phase-3/dashboard-1440.png phase-3/dashboard-1920.png phase-3/dashboard-390.png phase-3/dashboard-820.png phase-3/dashboard-bottom-viewport-390.png phase-3/deposits-1440.png phase-3/home-1440.png phase-3/home-1920.png phase-3/home-390.png phase-3/home-820.png phase-3/new-invoice-1440.png phase-3/new-invoice-1920.png phase-3/new-invoice-390.png phase-3/new-invoice-820.png phase-3/pay-invalid-390.png phase-3/pay-open-1440.png phase-3/pay-open-1920.png phase-3/pay-open-390.png phase-3/pay-open-820.png phase-3/pay-receipt-1440.png phase-3/pay-receipt-1920.png phase-3/pay-receipt-390.png phase-3/pay-receipt-820.png phase-3/pay-short-1440.png phase-3/pay-short-1920.png phase-3/pay-short-390.png phase-3/pay-short-820.png phase-3/proof-1440.png phase-3/proposal/option-a-ledger-dash-1440.png phase-3/proposal/option-a-ledger-dash-390.png phase-3/proposal/option-a-ledger-home-1440.png phase-3/proposal/option-a-ledger-home-390.png phase-3/proposal/option-a-ledger-pay-1440.png phase-3/proposal/option-a-ledger-pay-390.png phase-3/proposal/option-b-console-dash-1440.png phase-3/proposal/option-b-console-dash-390.png phase-3/proposal/option-b-console-home-1440.png phase-3/proposal/option-b-console-home-390.png phase-3/proposal/option-b-console-pay-1440.png phase-3/proposal/option-b-console-pay-390.png phase-4/judge-1920.png phase-4/judge-390.png phase-4/judge-820.png phase-4/judge-run-1440.png phase-4/judge-run-390.png phase-4/proof-1920.png phase-4/proof-390.png phase-4/proof-820.png phase-5/app-proof-1440.png phase-5/app-proof-1920.png phase-5/app-proof-390.png phase-5/app-proof-820.png phase-5/dashboard-1920.png phase-5/dashboard-390.png phase-5/dashboard-820.png phase-5/deposits-1440.png phase-5/deposits-1920.png phase-5/deposits-390.png phase-5/deposits-820.png phase-5/home-1920.png phase-5/home-390.png phase-5/home-820.png phase-5/judge-1440.png phase-5/judge-1920.png phase-5/judge-390.png phase-5/judge-820.png phase-5/judge-expired-1440.png phase-5/judge-expired-1920.png phase-5/judge-expired-390.png phase-5/judge-expired-820.png phase-5/new-invoice-1440.png phase-5/new-invoice-1920.png phase-5/new-invoice-390.png phase-5/new-invoice-820.png phase-5/pay-invalid-1440.png phase-5/pay-invalid-1920.png phase-5/pay-invalid-390.png phase-5/pay-invalid-820.png phase-5/pay-open-1440.png phase-5/pay-open-1920.png phase-5/pay-open-820.png phase-5/pay-receipt-1440.png phase-5/pay-receipt-1920.png phase-5/pay-receipt-390.png phase-5/pay-receipt-820.png phase-5/pay-short-1440.png phase-5/pay-short-1920.png phase-5/pay-short-390.png phase-5/pay-short-820.png phase-5/proof-1440.png phase-5/proof-1920.png phase-5/proof-390.png phase-5/proof-820.png . Deleted `web/scripts/screens.ts` and its `screens` script in `web/package.json`. Changed `README.md` (image paths, backup line, repo layout), `AGENTS.md` (DOCKET_BASE_URL line), `docs/TESTNET-BACKUP.md` (screenshots replaced by a pointer to the live /proof and /judge pages), `PROGRESS.md`.
