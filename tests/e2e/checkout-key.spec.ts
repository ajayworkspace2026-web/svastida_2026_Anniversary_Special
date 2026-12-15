import { test, expect } from "@playwright/test";
test("checkout rejects missing or invalid request keys", async ({ request }) => {
  const data = { customer: { name: "Test", phone: "1234567890", whatsappPhone: "1234567890", addressLine1: "Test", city: "Test", state: "Test", pincode: "123456" }, items: [{ productId: "00000000-0000-4000-8000-000000000001", quantity: 1 }] };
  for (const headers of [{ "Idempotency-Key": "" }, { "Idempotency-Key": "invalid" }]) {
    const response = await request.post("/api/orders", { data, headers });
    expect(response.status()).toBe(400);
  }
});
