import { test, expect } from "@playwright/test";

test("oversized checkout payload is rejected", async ({ request }) => {
  const response = await request.post("/api/orders", { data: { padding: "x".repeat(65536) } });
  expect(response.status()).toBe(413);
});

test("non-string customer fields are rejected", async ({ request }) => {
  const response = await request.post("/api/orders", { data: {
    customer: { name: {}, phone: "1234567890", whatsappPhone: "1234567890", addressLine1: "Test", city: "Test", state: "Test", pincode: "123456" },
    items: [{ productId: "test", quantity: 1 }]
  } });
  expect(response.status()).toBe(400);
});
