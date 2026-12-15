import { test, expect } from "@playwright/test";

test("malformed order JSON is rejected", async ({ request }) => {
  const response = await request.post("/api/orders", { data: "{", headers: { "Content-Type": "application/json" } });
  expect(response.status()).toBe(400);
});

test("retired AI cart item cannot be submitted", async ({ request }) => {
  const response = await request.post("/api/orders", { data: {
    customer: { name: "Test", phone: "1234567890", whatsappPhone: "1234567890", addressLine1: "Test", city: "Test", state: "Test", pincode: "123456" },
    items: [{ productId: "ai:retired", quantity: 1, size: null }]
  } });
  expect(response.status()).toBe(400);
});

test("storefront sends baseline security headers", async ({ request }) => {
  const response = await request.get("/");
  expect(response.headers()["x-content-type-options"]).toBe("nosniff");
  expect(response.headers()["x-frame-options"]).toBe("DENY");
});
