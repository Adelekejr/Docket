# Docket keeper

The keeper is the merchant's open dashboard. It finds token transfers sent to the contract's W addresses and books them with `book`. It runs only while a dashboard tab is open and visible. There is no server.

Payments made through `pay` need no keeper: the contract recorded them in the same transaction.

## Event index

A booking is identified by `(tx_hash, event_index)`.

**`event_index` is the position of the transfer event among the transaction's contract events, in order, counting from 0.**

- RPC `getEvents` gives it as the suffix of the event id: `<TOID>-<index>`, for example `0026859952375111680-0000000000`. A Soroban transaction has exactly one operation, so the suffix is the position in the transaction.
- RPC `getTransaction` gives the same thing as the position in `events.contractEventsXdr` (flattened).
- Both were checked on Testnet on 15 Dec 2026. Tx `651d8e4f…0a0e` (a `pay`): the SAC transfer is index 0 and Docket's `payment_recorded` is index 1 in both. Tx `6bf4c164…cf3db` (a W transfer): the transfer is index 0 in both.
- `getEvents` also returns fee events (topic `fee`). They sit under pseudo transaction indexes 0 and 1048575 of the ledger. The keeper's filter asks for topic `transfer` only, so they never reach it.

## Where the cursor lives

- The cursor comes from the chain: `last_booking()` returns `(ledger, event_index)` of the most recent booked event. Before the first booking the keeper starts at the contract's deploy ledger (`deployments/testnet.json`).
- Scans start at the cursor's ledger, inclusive. Events booked before are rejected by the contract as `DuplicateEvent` and dropped silently, so a rescan can only cost time, never double-book.
- `localStorage` key `docket:keeper:testnet:<contractId>` caches the last scanned ledger for speed only. Deleting it changes nothing but speed.

## History source

- RPC keeps events for about 7 days (`ledgerRetentionWindow` 120960). The keeper reads `oldestLedger` from `getEvents`. If the cursor is inside the window it replays from the cursor.
- **RPC only (Hammed's decision, 15 Dec 2026).** There is no Horizon fallback. If the cursor is older than RPC's oldest ledger, the scan fails with "history older than about 7 days cannot be scanned" (NETWORK_ERROR, so Failed with that reason). The merchant has to open the dashboard at least once every 7 days or deposits older than that can no longer be found by the keeper. "Rescan all history" can only reach back as far as the RPC window. This is listed under Known limits.
- Why: Testnet Horizon 30.0.1 cannot do the plan's fallback (checked 15 Dec 2026):
  - `/accounts/{id}/operations` and `/payments` reject contract addresses (`account_id` must start with G);
  - `/contracts/...` is 404, and `/operations?contract=` ignores the filter;
  - transaction responses carry no `result_meta_xdr`, so the event index cannot be computed from Horizon.
  Horizon still shows `destination_muxed_id`, `from`, `to` and `amount` per operation in `asset_balance_changes` once you have a transaction hash. The Proof Inspector may use that for a known hash; the keeper does not.

## Classification

For each transfer event of the contract's token to the contract (ordered by ledger, then transaction, then event index):

1. Skip it if its transaction also carries Docket's own `payment_recorded` event: that is a `pay`, already recorded.
2. No `to_muxed_id`: a stray (sent to the plain contract address). Reason `NoInvoiceId`.
3. Otherwise build a `BookEntry` (`id = to_muxed_id`, `paid_at` = the event ledger's close time) and **simulate the contract's `book`** with the growing batch. TypeScript does not re-implement the contract's rules.
   - accepted: the entry joins the batch;
   - `DuplicateEvent`: already booked, dropped silently;
   - any other contract error: a stray, with the contract's error name as the reason (for example `UnknownInvoice`, `LatePayment`, `WrongState`, `WrongPayer`).
4. At most `MAX_BOOK_BATCH` (20) entries are classified per scan. After a booking the keeper scans again, so a larger pile goes through in several batches, one signature each.

Other tokens never reach the keeper: the filter is the network token's contract only. A stray in another token shows only through a "Rescan all history" in Phase 3.

## TTL

Once per record per session, the keeper calls `extend_ttl` for each active invoice (not terminal, or `held > 0`) whose TTL is below the contract's 432,000-ledger threshold. A call above the threshold would change nothing, so it is skipped.

## Polling

The runner scans every 5 seconds while the tab is visible and stops polling while it is hidden.

## State machine

A pure reducer `(state, event) -> state` with the side effects in a separate runner.

| # | From | Event | To |
|---|---|---|---|
| 1 | Idle | START | Scanning |
| 2 | Scanning | SCAN_OK_PENDING (n > 0) | PendingBooking |
| 3 | Scanning | SCAN_OK_NONE | Synced |
| 4 | PendingBooking | BOOK_CLICKED (or automatic in Judge Mode) | Booking |
| 5 | Booking | BOOK_OK | Scanning |
| 6 | Booking | BOOK_REJECTED or USER_DECLINED | PendingBooking |
| 7 | Synced | TICK | Scanning |
| 8 | Scanning, Booking | NETWORK_ERROR (also: history older than the RPC window) | Failed |
| 9 | Failed | RETRY | Scanning |
| 10 | any | STOP | Idle |

**One automatic retry (Hammed, 15 Dec 2026).** A scan that fails on a network or RPC error (for example a rate limit) is tried once more by the runner after a short backoff (2 s) while the state stays Scanning. Only if that second try fails too does the runner send NETWORK_ERROR, so Failed and "The keeper stopped" appear. "History older than the RPC window" is not retried: it cannot succeed. A failed `book` submit is not retried automatically, because it could ask Freighter for a second signature; the person uses Retry. The table is unchanged.

The brief's table had 13 rows. With RPC only (15 Dec 2026), the ScanningHorizon state and its rows (brief rows 2, 5 and 6: GAP_TOO_LARGE, and the two ScanningHorizon scan results) are gone; a gap larger than the window is a NETWORK_ERROR.

Any other `(state, event)` pair is rejected and leaves the state unchanged.

State data carried along:

- `pending`: the entries ready to book (set by SCAN_OK_PENDING, kept through Booking, kept on BOOK_REJECTED and USER_DECLINED so the merchant can try again).
- `strays`: the unmatched deposits found by the last scan.
- `scannedTo`: the last ledger the scan covered.
- `error`: the reason for Failed or for the last rejected booking.

SCAN_OK_PENDING with `n = 0` is not a valid event: the runner sends SCAN_OK_NONE instead, and the reducer rejects SCAN_OK_PENDING with an empty list.
