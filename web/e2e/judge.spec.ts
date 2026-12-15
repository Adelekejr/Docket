import { expect, test } from "@playwright/test";

test("Judge Mode: create an invoice, pay it with pay, see it recorded", async ({ page }) => {
  await page.goto("/app");
  await page.getByRole("button", { name: "Start Judge Mode" }).click();
  await expect(page.getByRole("button", { name: "End Judge Mode" })).toBeVisible({ timeout: 120_000 });

  await page.goto("/app/new");
  await page.getByLabel(/^Client/).fill("Northwind Print");
  await page.getByLabel(/^Note/).fill("Smoke test, label run");
  await page.getByLabel(/^Amount/).fill("12.5");
  await page.getByRole("button", { name: "Create invoice" }).click();
  const payLink = page.getByRole("link", { name: "Open pay page" });
  await expect(payLink).toBeVisible({ timeout: 60_000 });

  await page.goto((await payLink.getAttribute("href"))!);
  await expect(page.getByText("Northwind Print")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Testnet 1-Click Pay" }).click();
  await expect(page.getByText(/^Recorded by contract: 12\.50 XLM/)).toBeVisible({ timeout: 90_000 });
  await expect(page.getByRole("heading", { name: "Paid" })).toBeVisible({ timeout: 30_000 });
  const hash = await page.getByRole("link", { name: "View transaction ↗" }).getAttribute("href");
  console.log("pay transaction:", hash);
});
