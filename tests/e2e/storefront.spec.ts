import { test, expect } from "@playwright/test";

test("home page renders the luxury storefront shell", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Svastida/i);
  await expect(page.locator("header").getByRole("link", { name: /SVASTIDA/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Wear the extraordinary/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /Create with my fabric/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /Admin Panel/i })).toHaveCount(0);
});

test("customer can navigate the core pages", async ({ page }) => {
  for (const path of ["/collections", "/customise", "/about", "/contact", "/cart", "/sree"]) {
    await page.goto(path);
    await expect(page.locator("body")).not.toContainText("Application error");
    await expect(page.locator("body")).not.toContainText("Unhandled Runtime Error");
  }
});

test("mobile navigation opens and closes", async ({ page, isMobile }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "I understand" }).click();
  if (!isMobile) {
    await expect(page.locator("header nav").getByRole("link", { name: "Collections" })).toBeVisible();
    return;
  }
  const button = page.getByRole("button", { name: /Open navigation/i });
  await button.click();
  await expect(page.locator("#mobile-navigation")).toBeVisible();
  await expect(page.getByRole("button", { name: /Close navigation/i })).toBeVisible();
  await expect(page.locator("#mobile-navigation").getByText(/Admin Panel/i)).toHaveCount(0);
  await page.getByRole("button", { name: /Close navigation/i }).click();
  await expect(page.locator("#mobile-navigation")).not.toBeVisible();
});

test("cart survives a reload", async ({ page }) => {
  await page.goto("/cart");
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
  await expect(page.getByText("Test Dress", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("₹2,499", { exact: true }).last()).toBeVisible();
});

test("manual tailoring entry point is available", async ({ page }) => {
  await page.goto("/customise");
  await page.getByRole("button", { name: "I understand" }).click();
  await expect(page.getByRole("heading", { name: "Made to your measurements." })).toBeVisible();
  await page.getByRole("link", { name: "Browse collections" }).click();
  await expect(page).toHaveURL(/\/collections\/?$/);
});

test("private admin route is not exposed through the storefront", async ({ page }) => {
  await page.goto("/sree");
  await expect(page.getByRole("heading", { name: /admin sign in/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /Admin Panel/i })).toHaveCount(0);
});


test("cyber safety notice is shown on first visit", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /stay safe while shopping online/i })).toBeVisible();
  await page.getByRole("button", { name: "I understand" }).click();
  await expect(page.getByRole("heading", { name: /stay safe while shopping online/i })).toHaveCount(0);
});

test("retired Tailor assistant is absent", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "I understand" }).click();
  await expect(page.getByRole("button", { name: /open tailor assistant/i })).toHaveCount(0);
});
