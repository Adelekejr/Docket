# AGENTS.md

How to build, run and check Docket. Stellar Testnet only.

## Run the demo (one command)

```
npm run demo
```

Installs with `npm ci`, builds the Next.js app and starts it on http://localhost:3000. Needs Node.js 22.18 or newer. No secrets and no server: the browser talks to Stellar Testnet RPC, Horizon and Friendbot directly. Start with Judge Mode at `/judge` or `/app`.

## Environment variables (names only, no secrets in the repo)

- `NEXT_PUBLIC_DOCKET_CONTRACT_ID` (optional, public): contract instance; default from `deployments/testnet.json`.
- `NEXT_PUBLIC_DOCKET_RPC_URL` (optional, public): Soroban RPC; default `https://soroban-testnet.stellar.org`.
- `NEXT_PUBLIC_PRIVY_APP_ID` (optional, public): Privy App ID for the email or passkey wallet; the value is in `.env.example`. Unset hides that option. There is no Privy app secret, and none may be added.
- `DOCKET_MERCHANT_SECRET` (only for `npm run keeper-book` and `npm run seed-aging`): the demo merchant's Testnet secret. Shell environment only; never commit it.
- `DOCKET_BASE_URL` (only for `npm run smoke` and `web/scripts/screens.ts`): where the app runs; default `http://localhost:3000`.

## Checks

```
npm test                 # unit tests, client and web
npm run typecheck        # TypeScript
npm run e2e              # full run on Testnet, prints hashes
npm run check-proof      # every recorded hash checked against Horizon
npm run smoke            # Playwright against the running app (Testnet)
cd contract && cargo test
```

## Layout

- `contract/`: Soroban contract (soroban-sdk 30.0.0). `machine.rs` is the pure state machine; tests in `src/tests/`.
- `client/`: shared TypeScript library (`src/`) and Testnet scripts (`scripts/`).
- `web/`: Next.js App Router app. Routes: `/`, `/app`, `/app/new`, `/app/deposits`, `/app/proof`, `/pay/[contractId]/[invoiceId]`, `/judge`, `/proof`.
- `deployments/`: contract IDs (`testnet.json`), recorded transactions (`proof.json`, `aging.json`).
- `docs/`: `STATE-MACHINE.md`, `KEEPER.md`, `APP-STATES.md`, screenshots.

## Rules for changes

- Testnet only. Do not add a Mainnet entry or a network switch.
- State machines are documented in `docs/` before code, and every row is tested.
- Never commit secrets. Only safe `NEXT_PUBLIC_*` values go in `.env.example`.
- Every hash shown in the app or docs must be a real transaction this project made; run `npm run check-proof` after editing `deployments/proof.json`.
