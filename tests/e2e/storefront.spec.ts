import { test, expect, type Page } from "@playwright/test";

async function dismissCyberSafetyNotice(page: Page) {
  const notice = page.getByRole("dialog", { name: /stay safe while shopping online/i });
  if (await notice.isVisible().catch(() => false)) {
    await notice.getByRole("button", { name: "I understand" }).click();
    await expect(notice).toHaveCount(0);
  }
}

test("home page renders the luxury storefront shell", async ({ page }) => {
  await page.goto("/");
  await dismissCyberSafetyNotice(page);
  await expect(page).toHaveTitle(/Svastida/i);
  await expect(page.locator("header").getByRole("link", { name: /SVASTIDA/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Wear the extraordinary/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /Create with my fabric/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /Admin Panel/i })).toHaveCount(0);
});

test("customer can navigate the core pages", async ({ page }) => {
  await page.goto("/");
  await dismissCyberSafetyNotice(page);
  for (const path of ["/collections", "/customise", "/about", "/contact", "/cart", "/sree"]) {
    await page.goto(path);
    await expect(page.locator("body")).not.toContainText("Application error");
    await expect(page.locator("body")).not.toContainText("Unhandled Runtime Error");
  }
});

test("mobile navigation opens and closes at a mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await dismissCyberSafetyNotice(page);
  const button = page.getByRole("button", { name: /Open navigation/i });
  await button.click();
  await expect(page.locator("#mobile-navigation")).toBeVisible();
  await expect(page.getByRole("button", { name: /Close navigation/i })).toBeVisible();
  await expect(page.locator("#mobile-navigation").getByText(/Admin Panel/i)).toHaveCount(0);
});

test("cart survives a reload", async ({ page }) => {
  await page.goto("/cart");
  await dismissCyberSafetyNotice(page);
  await page.evaluate(() => {
    localStorage.setItem("svastida-cart", JSON.stringify([
      {
        productId: "test-product",
        slug: "test-product",
        name: "Test Dress",
        unitPrice: 2499,
        quantity: 1,
        size: "M",
        measurements: {},
        imageUrl: null,
        aiDesignUrl: null
      }
    ]));
  });
  await page.reload();
  await dismissCyberSafetyNotice(page);
  await expect(page.getByText("Test Dress", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("₹2,499", { exact: true }).last()).toBeVisible();
});

test("AI designer validates missing fabric without breaking the page", async ({ page }) => {
  await page.goto("/customise");
  await dismissCyberSafetyNotice(page);
  await page.getByRole("button", { name: /Generate 4 design concepts/i }).click();
  await expect(page.getByText("Upload a fabric image first.", { exact: true }).first()).toBeVisible();
});

test("private admin route is not exposed through the storefront", async ({ page }) => {
  await page.goto("/sree");
  await dismissCyberSafetyNotice(page);
  await expect(page.getByRole("heading", { name: /admin sign in/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /Admin Panel/i })).toHaveCount(0);
});

test("cyber safety notice is shown on first visit", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /stay safe while shopping online/i })).toBeVisible();
  await page.getByRole("button", { name: "I understand" }).click();
  await expect(page.getByRole("heading", { name: /stay safe while shopping online/i })).toHaveCount(0);
});

test("Tailor assistant popup opens on a mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await dismissCyberSafetyNotice(page);
  await page.getByRole("button", { name: /open tailor assistant/i }).click();
  await expect(page.getByRole("heading", { name: "Tailor" })).toBeVisible();
});
