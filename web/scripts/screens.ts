/**
 * Phase 3 screenshots: seeds a throwaway Judge Mode merchant on Testnet with example invoices,
 * then captures the app at 390, 820, 1440 and 1920 px into docs/screens/phase-3/.
 * Needs `npm run start --workspace web` on port 3100. Never touches the demo instance.
 */
import { Keypair } from "@stellar/stellar-sdk";
import { chromium, type Browser } from "@playwright/test";
import { TESTNET } from "@docket/client/config";
import { DocketContract } from "@docket/client/contract";
import { fund } from "@docket/client/friendbot";
import { deployInstance, throwawayWallet } from "@docket/client/sandbox";
import { keypairSigner } from "@docket/client/tx";

const BASE = process.env.DOCKET_BASE_URL ?? "http://localhost:3100";
const OUT = new URL("../../docs/screens/phase-3/", import.meta.url).pathname;
const WIDTHS = [390, 820, 1440, 1920];
const XLM = 10_000_000n;

async function seed() {
  const merchantKey = Keypair.random();
  await fund(TESTNET, merchantKey.publicKey());
  const merchant = keypairSigner(merchantKey);
  const deployed = await deployInstance(TESTNET, merchant);
  const contract = new DocketContract(TESTNET, deployed.result);
  const payer = await throwawayWallet(TESTNET);
  const week = BigInt(Math.floor(Date.now() / 1000) + 7 * 86_400);
  const create = async (client: string, note: string, xlm: bigint) =>
    (await contract.createInvoice(merchant, { client, note, due: xlm * XLM, dueDate: week })).result;

  const settled = await create("Halden & Oak Studio", "Brand refresh, round two", 250n);
  await contract.pay(payer, settled, 250n * XLM);
  await contract.withdraw(merchant, settled);
  const paid = await create("Lumen Bakery Co.", "Menu boards and window print", 80n);
  await contract.pay(payer, paid, 80n * XLM);
  const short = await create("Mira Kovač", "Portrait session", 120n);
  await contract.pay(payer, short, 50n * XLM);
  const over = await create("Northwind Print", "Catalogue proofs", 40n);
  await contract.pay(payer, over, 45n * XLM);
  const voided = await create("Tavi Rentals", "Equipment hire, March", 300n);
  await contract.void(merchant, voided);
  const open = await create("Tavi Rentals", "Equipment hire, April", 180n);

  return {
    judge: JSON.stringify({ secret: merchantKey.secret(), contractId: deployed.result, deployLedger: deployed.ledger }),
    contractId: deployed.result,
    open,
    paid,
    short,
  };
}

async function shoot(browser: Browser, name: string, path: string, width: number, judge: string | null, waitMs: number, atBottom = false) {
  const page = await browser.newPage({ viewport: { width, height: width > 600 ? 900 : 844 }, deviceScaleFactor: 2 });
  if (judge) await page.addInitScript((value) => sessionStorage.setItem("docket:judge:testnet", value), judge);
  await page.goto(BASE + path, { waitUntil: "load" });
  for (let y = 0; y < 9000; y += 450) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(110);
  }
  await page.evaluate((bottom) => window.scrollTo(0, bottom ? document.body.scrollHeight : 0), atBottom);
  await page.waitForTimeout(waitMs);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await page.screenshot({ path: `${OUT}${name}-${width}.png`, fullPage: !atBottom });
  console.log(`${name}-${width}.png${overflow > 0 ? `  horizontal overflow ${overflow}px` : ""}`);
  await page.close();
}

const data = await seed();
console.log(`seeded contract ${data.contractId}`);
const proxy = process.env.HTTPS_PROXY ?? process.env.https_proxy;
const browser = await chromium.launch(proxy ? { proxy: { server: proxy, bypass: "localhost,127.0.0.1" } } : {});
const pay = (id: bigint) => `/pay/${data.contractId}/${id}`;
for (const width of WIDTHS) {
  await shoot(browser, "home", "/", width, null, 1200);
  await shoot(browser, "dashboard", "/app", width, data.judge, 9000);
  await shoot(browser, "new-invoice", "/app/new", width, data.judge, 3000);
  await shoot(browser, "pay-open", pay(data.open), width, null, 5000);
  await shoot(browser, "pay-short", pay(data.short), width, null, 5000);
  await shoot(browser, "pay-receipt", pay(data.paid), width, null, 7000);
}
await shoot(browser, "deposits", "/app/deposits", 1440, data.judge, 8000);
await shoot(browser, "proof", "/app/proof", 1440, data.judge, 10000);
await shoot(browser, "dashboard-bottom-viewport", "/app", 390, data.judge, 9000, true);
await shoot(browser, "pay-invalid", "/pay/not-a-contract/1", 390, null, 800);
await browser.close();
