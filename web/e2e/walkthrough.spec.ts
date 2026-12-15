import { expect, test } from "@playwright/test";

const SCENARIOS = ["Exact payment", "Accidental short payment", "Overpay, then surplus refund", "Payment to the W address", "Stray deposit"];

test("Judge Walkthrough: every live scenario finishes on Testnet", async ({ page }) => {
  test.setTimeout(900_000);
  await page.goto("/judge");
  await page.getByRole("button", { name: "Start Judge Mode" }).click();
  await expect(page.getByRole("button", { name: "Run this scenario" })).toBeVisible({ timeout: 120_000 });

  for (const title of SCENARIOS) {
    await page.getByRole("navigation", { name: "Scenarios" }).getByRole("button", { name: new RegExp(title) }).click();
    await page.getByRole("button", { name: "Run this scenario" }).click();
    const item = page.getByRole("navigation", { name: "Scenarios" }).getByRole("button", { name: new RegExp(title) });
    await expect(item).toContainText(/Done|Stopped/, { timeout: 180_000 });
    await expect(item, `${title} stopped: ${await page.getByRole("alert").allInnerTexts()}`).toContainText("Done");
    const hashes = await page.locator("section a[href*='/tx/']").evaluateAll((links) => links.map((a) => a.getAttribute("href")!.split("/tx/")[1]));
    console.log(`${title}: ${hashes.join(" ")}`);
  }

  await page.getByRole("button", { name: /Expired path/ }).click();
  await expect(page.getByRole("heading", { name: "Expired path" })).toBeVisible();
});
