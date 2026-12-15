import { test, expect } from "@playwright/test";
test("anonymous request cannot access admin dashboard", async ({ page }) => {
  await page.goto("/sree/dashboard");
  await expect(page).toHaveURL(/\/sree\/?$/);
});
