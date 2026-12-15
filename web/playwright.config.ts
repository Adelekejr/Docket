import { defineConfig } from "@playwright/test";

const proxy = process.env.HTTPS_PROXY ?? process.env.https_proxy;

/** One smoke test against Stellar Testnet, run on a local `next start`. Never a deploy. */
export default defineConfig({
  testDir: "e2e",
  timeout: 240_000,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: process.env.DOCKET_BASE_URL ?? "http://localhost:3100",
    viewport: { width: 1440, height: 900 },
    proxy: proxy ? { server: proxy, bypass: "localhost,127.0.0.1" } : undefined,
  },
});
