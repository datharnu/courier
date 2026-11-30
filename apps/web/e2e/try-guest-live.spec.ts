import { expect, test } from "@playwright/test";

/**
 * /app/try/live against the real chain, no mocks, and nothing sent: a fresh guest has 0 QOR, so the page
 * reads its balance, its (absent) keys and current(guest), and refuses to send before any signature is made.
 * Set COURIER_LIVE=1.
 */
test.describe("live /app/try/live (reads only)", () => {
  test.skip(!process.env.COURIER_LIVE, "set COURIER_LIVE=1 to read the testnet");
  test.setTimeout(90_000);

  test("a fresh guest reads the chain and is stopped before sending without funds", async ({ page }) => {
    const failed: string[] = [];
    page.on("requestfailed", (request) => failed.push(request.url()));
    await page.goto("/app/try/live");
    await page.getByRole("button", { name: "Create a guest account" }).click();
    await expect(page.getByTestId("guest-cosmos")).toHaveText(/^qor1/, { timeout: 30_000 });
    await expect(page.getByTestId("balance")).toHaveText("0 QOR", { timeout: 30_000 });
    await expect(page.getByTestId("key-state")).toContainText("ML-DSA-87 not registered · ML-KEM-1024 not registered");
    await page.getByRole("button", { name: "Register your ML-DSA-87 key with proof of possession" }).click();
    await expect(page.getByTestId("error-register")).toContainText("Fund it first");
    await expect(page.getByTestId("tx-list")).toHaveCount(0);
    expect(failed).toEqual([]);
  });
});
