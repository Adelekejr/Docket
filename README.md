# Docket

The full README is written in Phase 4. Until then this file holds the steps that already work.

## A real payment to an invoice's W address (Testnet)

Each invoice has its own CAP-84 muxed contract address (it starts with W). A wallet or exchange pays it with the token's `transfer`; the contract is not called, so the merchant's keeper books it.

1. `npm install`
2. Send a payment from a fresh Friendbot-funded payer:
   `npm run demo-w-payment -- <contractId> <invoiceId> [amountInStroops]`
   It builds the W address from the contract id and the invoice id, sends the native token's `transfer` to it, and prints the transaction hash. Without an amount it sends what the invoice still owes.
3. Book it as the merchant (needs `DOCKET_MERCHANT_SECRET`, the merchant's Testnet secret, in the environment, never in a file in this repo):
   `npm run keeper-book -- <contractId> <deployLedger>`
   The invoice moves to Paid, labelled Booked by merchant.

The same payment with stellar-cli 30.0.1:

```
stellar keys generate demo-payer --network testnet --fund
stellar strkey decode <C...>     # gives the contract's 64-hex id
stellar strkey encode '{"muxed_contract":{"contract_id":"<64-hex>","id":<invoiceId>}}'
stellar contract invoke --id native --source-account demo-payer --network testnet --send=yes \
  -- transfer --from <demo-payer G...> --to <W...> --amount <stroops>
```

A classic `stellar tx new payment` to a W address is rejected by design; only the token `transfer` works.

## Known limits

- **The keeper only sees the last ~7 days.** It reads events from Testnet RPC, which keeps about 7 days of history. A payment sent to a W address and not booked within that window can no longer be found by the keeper, so the merchant should open the dashboard at least once a week. Payments made through Docket's pay page (`pay`) are recorded by the contract and are not affected.
