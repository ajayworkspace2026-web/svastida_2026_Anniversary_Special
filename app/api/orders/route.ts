import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { buildClickToChatUrl, buildOrderMessage, normalizeWhatsAppNumber, sendWhatsAppCloudText } from "@/lib/whatsapp";

type IncomingItem = {
  productId: string;
  quantity: number;
  size: string | null;
  measurements?: Record<string, string>;
  aiDesignUrl?: string | null;
};

type RequestBody = {
  customer: {
    name: string;
    phone: string;
    whatsappPhone: string;
    email?: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    pincode: string;
    customerNotes?: string;
  };
  items: IncomingItem[];
};

function getServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) throw new Error("Server database credentials are not configured.");

  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function clean(value: unknown, max = 500) {
  return String(value ?? "").trim().slice(0, max);
}

function validPhone(value: string) {
  return /^[0-9+()\-\s]{8,20}$/.test(value) && /^\d{8,15}$/.test(value.replace(/\D/g, ""));
}

export async function POST(request: Request) {
  try {
    const reader = request.body?.getReader();
    const decoder = new TextDecoder();
    let raw = "";
    let bytes = 0;
    if (reader) {
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          bytes += value.byteLength;
          if (bytes > 65536) {
            await reader.cancel();
            return NextResponse.json({ error: "Order request is too large." }, { status: 413 });
          }
          raw += decoder.decode(value, { stream: true });
        }
        raw += decoder.decode();
      } finally {
        reader.releaseLock();
      }
    }
    let body: RequestBody;
    try { body = JSON.parse(raw); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }
    if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid order request." }, { status: 400 });
    const customer = body.customer;
    const items = Array.isArray(body.items) ? body.items : [];

    if (!customer || !items.length || items.length > 30) {
      return NextResponse.json({ error: "Invalid order request." }, { status: 400 });
    }

    const required = [
      customer.name,
      customer.phone,
      customer.whatsappPhone,
      customer.addressLine1,
      customer.city,
      customer.state,
      customer.pincode,
    ];

    if (required.some((value) => typeof value !== "string" || !clean(value))) {
      return NextResponse.json({ error: "Please complete all required customer details." }, { status: 400 });
    }

    if (!validPhone(clean(customer.phone)) || !validPhone(clean(customer.whatsappPhone))) {
      return NextResponse.json({ error: "Please enter valid phone numbers." }, { status: 400 });
    }

    if (items.some((item) => !item || typeof item !== "object" || typeof item.productId !== "string" || item.productId.startsWith("ai:") || item.aiDesignUrl || (item.measurements != null && (typeof item.measurements !== "object" || Array.isArray(item.measurements) || Object.keys(item.measurements).length > 20 || Object.entries(item.measurements).some(([key, value]) => key.length > 60 || typeof value !== "string" || value.length > 120))))) {
      return NextResponse.json({ error: "Invalid cart item or retired AI design." }, { status: 400 });
    }

    const normalized = items.map((item) => ({
      productId: clean(item.productId, 80),
      quantity: Number(item.quantity),
      size: item.size ? clean(item.size, 40) : null,
      measurements: item.measurements ?? {},
      aiDesignUrl: item.aiDesignUrl ? clean(item.aiDesignUrl, 1000) : null,
    }));

    if (normalized.some((item) => !item.productId || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10)) {
      return NextResponse.json({ error: "One or more cart items are invalid." }, { status: 400 });
    }

    const supabase = getServiceClient();
    const productIds = [...new Set(
      normalized
        .filter((item) => !item.productId.startsWith("ai:"))
        .map((item) => item.productId),
    )];

    let products: Array<{
      id: string;
      slug: string;
      name: string;
      price: number;
      sale_price: number | null;
      status: string;
      sizes: string[];
    }> = [];

    if (productIds.length) {
      const { data, error: productError } = await supabase
        .from("products")
        .select("id,slug,name,price,sale_price,status,sizes")
        .in("id", productIds)
        .eq("status", "active");

      if (productError || !data || data.length !== productIds.length) {
        return NextResponse.json({ error: "One or more products are unavailable." }, { status: 409 });
      }

      products = data;
    }

    const byId = new Map(products.map((product) => [product.id, product]));

    const orderItems = normalized.map((item) => {
      const product = byId.get(item.productId);
      if (!product) throw new Error("A selected product is no longer available.");
      const unitPrice = Number(product.sale_price ?? product.price);

      if (Array.isArray(product.sizes) && product.sizes.length > 0) {
        if (!item.size) throw new Error(`Please select a size for ${product.name}.`);
        if (!product.sizes.includes(item.size)) throw new Error(`Size ${item.size} is unavailable for ${product.name}.`);
      }

      return {
        product_id: product.id,
        product_name: product.name,
        product_slug: product.slug,
        unit_price: unitPrice,
        quantity: item.quantity,
        size_label: item.size,
        measurements: item.measurements,
        ai_design_url: null,
      };
    });

    const subtotal = orderItems.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);

    const { data: customerRow, error: customerError } = await supabase
      .from("customers")
      .insert({
        name: clean(customer.name, 120),
        phone: clean(customer.phone, 30),
        whatsapp_phone: clean(customer.whatsappPhone, 30),
        email: clean(customer.email, 180) || null,
        address_line_1: clean(customer.addressLine1, 250),
        address_line_2: clean(customer.addressLine2, 250) || null,
        city: clean(customer.city, 100),
        state: clean(customer.state, 100),
        pincode: clean(customer.pincode, 20),
      })
      .select("id")
      .single();

    if (customerError || !customerRow) throw new Error("Could not save customer information.");

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .insert({
        order_number: "",
        customer_id: customerRow.id,
        customer_name: clean(customer.name, 120),
        phone: clean(customer.phone, 30),
        whatsapp_phone: clean(customer.whatsappPhone, 30),
        email: clean(customer.email, 180) || null,
        address_line_1: clean(customer.addressLine1, 250),
        address_line_2: clean(customer.addressLine2, 250) || null,
        city: clean(customer.city, 100),
        state: clean(customer.state, 100),
        pincode: clean(customer.pincode, 20),
        customer_notes: clean(customer.customerNotes, 1000) || null,
        subtotal,
        total: subtotal,
      })
      .select("id,order_number")
      .single();

    if (orderError || !order) {
      await supabase.from("customers").delete().eq("id", customerRow.id);
      throw new Error("Could not create your order.");
    }

    const { error: itemError } = await supabase
      .from("order_items")
      .insert(orderItems.map((item) => ({ order_id: order.id, ...item })));

    if (itemError) {
      await supabase.from("orders").delete().eq("id", order.id);
      await supabase.from("customers").delete().eq("id", customerRow.id);
      throw new Error("Could not save order items.");
    }

    const { data: settings } = await supabase
      .from("site_settings")
      .select("whatsapp_admin_number,brand_name")
      .eq("id", true)
      .single();

    const message = buildOrderMessage({
      brandName: settings?.brand_name ?? "Svastida",
      orderNumber: order.order_number,
      customer: {
        name: clean(customer.name, 120),
        phone: clean(customer.phone, 30),
        whatsappPhone: clean(customer.whatsappPhone, 30),
        addressLine1: clean(customer.addressLine1, 250),
        addressLine2: clean(customer.addressLine2, 250),
        city: clean(customer.city, 100),
        state: clean(customer.state, 100),
        pincode: clean(customer.pincode, 20),
        customerNotes: clean(customer.customerNotes, 1000),
      },
      items: orderItems.map((item) => ({
        productName: item.product_name,
        size: item.size_label,
        quantity: item.quantity,
        unitPrice: item.unit_price,
        measurements: item.measurements,
        aiDesignUrl: item.ai_design_url,
      })),
      total: subtotal,
    });

    const adminWhatsapp = normalizeWhatsAppNumber(
      settings?.whatsapp_admin_number ?? process.env.WHATSAPP_ADMIN_NUMBER ?? "",
    );
    const whatsappUrl = buildClickToChatUrl(adminWhatsapp, message);

    if (adminWhatsapp && process.env.WHATSAPP_ACCESS_TOKEN) {
      const apiResult = await sendWhatsAppCloudText(adminWhatsapp, message);
      if (apiResult.sent) {
        await supabase
          .from("orders")
          .update({
            whatsapp_api_sent_at: new Date().toISOString(),
            whatsapp_api_message_id: apiResult.messageId ?? null,
            whatsapp_api_error: null,
          })
          .eq("id", order.id);
      } else if (apiResult.error && apiResult.error !== "WhatsApp Cloud API is not configured.") {
        await supabase
          .from("orders")
          .update({ whatsapp_api_error: apiResult.error })
          .eq("id", order.id);
      }
    }

    const sheetWebhook = process.env.GOOGLE_SHEETS_WEBHOOK_URL;
    if (sheetWebhook) {
      try {
        const sheetResponse = await fetch(sheetWebhook, {
          method: "POST",
          signal: AbortSignal.timeout(8000),
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token: process.env.GOOGLE_SHEETS_WEBHOOK_SECRET ?? "",
            enquiryId: order.order_number,
            createdAt: new Date().toISOString(),
            customer: {
              name: clean(customer.name, 120),
              phone: clean(customer.phone, 30),
              whatsappPhone: clean(customer.whatsappPhone, 30),
              email: clean(customer.email, 180),
              addressLine1: clean(customer.addressLine1, 250),
              addressLine2: clean(customer.addressLine2, 250),
              city: clean(customer.city, 100),
              state: clean(customer.state, 100),
              pincode: clean(customer.pincode, 20),
              notes: clean(customer.customerNotes, 1000),
            },
            items: orderItems,
            total: subtotal,
          }),
        });

        if (!sheetResponse.ok) {
          console.error("Google Sheets webhook rejected enquiry", order.order_number);
        }
      } catch (sheetError) {
        console.error("Google Sheets webhook failed", sheetError);
      }
    }

    return NextResponse.json({
      orderNumber: order.order_number,
      whatsappUrl,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to place the order." },
      { status: 500 },
    );
  }
}
