import { expect, test } from "@playwright/test";

test("AI endpoints are disabled", async ({ request }) => {
  for (const path of ["/api/ai/chat", "/api/ai/design"]) {
    const response = await request.post(path);
    expect(response.status()).toBe(410);
  }
});

test("safety notice can be dismissed and stays dismissed", async ({ page }) => {
  await page.goto("/");
  const notice = page.getByRole("dialog", { name: "Stay safe while shopping online." });
  await expect(notice).toBeVisible();
  await notice.getByRole("button", { name: "I understand" }).click();
  await expect(notice).toHaveCount(0);
  await page.reload();
  await expect(notice).toHaveCount(0);
});

test("custom tailoring replaces AI designer", async ({ page }) => {
  await page.goto("/customise");
  await page.getByRole("button", { name: "I understand" }).click();
  await expect(page.getByRole("heading", { name: "Made to your measurements." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open Tailor assistant" })).toHaveCount(0);
  await page.getByRole("link", { name: "Request a custom quote" }).click();
  await expect(page).toHaveURL(/\/contact\/?$/);
});
