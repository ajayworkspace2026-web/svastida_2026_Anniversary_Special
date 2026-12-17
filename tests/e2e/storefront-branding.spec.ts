import { expect, test } from "@playwright/test";

test("storefront uses the Svastidaa wordmark and peacock favicon", async ({ page, request }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "I understand" }).click();

  const wordmarks = [
    page.locator("header").getByRole("img", { name: "Svastidaa", exact: true }),
    page.locator("footer").getByRole("img", { name: "Svastidaa", exact: true }),
  ];
  for (const logo of wordmarks) {
    await logo.scrollIntoViewIfNeeded();
    await expect(logo).toBeVisible();
    await expect(logo).toHaveJSProperty("complete", true);
    await expect.poll(() => logo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  }

  await expect(page.locator("footer").getByRole("link", { name: /Instagram/i }))
    .toHaveAttribute("href", "https://www.instagram.com/svastidaa/");
  await expect(page.locator('head link[rel="icon"]')).toHaveAttribute("href", /^\/favicon\.ico(?:\?.*)?$/);
  const favicon = await request.get("/favicon.ico");
  expect(favicon.ok()).toBeTruthy();
  expect((await favicon.body()).subarray(0, 4)).toEqual(Buffer.from([0, 0, 1, 0]));
});
