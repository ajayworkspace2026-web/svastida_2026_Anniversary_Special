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

    const key = request.headers.get("Idempotency-Key");
    if (!key || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key)) {
      return NextResponse.json({ error: "Valid checkout request key required." }, { status: 400 });
    }
    const supabase = getServiceClient();
    const { data, error } = await supabase.rpc("checkout_atomic", {
      p_key: key,
      p_customer: {
        name: clean(customer.name,120), phone: clean(customer.phone,30),
        whatsapp_phone: clean(customer.whatsappPhone,30), email: clean(customer.email,180) || null,
        address_line_1: clean(customer.addressLine1,250), address_line_2: clean(customer.addressLine2,250) || null,
        city: clean(customer.city,100), state: clean(customer.state,100), pincode: clean(customer.pincode,20),
        customer_notes: clean(customer.customerNotes,1000) || null,
      },
      p_items: normalized,
    });
    if (error || !data) throw new Error("Checkout unavailable.");
    if (data.status === "limited") return NextResponse.json({ error: "Too many enquiries. Try again later." }, { status: 429 });
    if (data.status !== "ok") return NextResponse.json({ error: "Checkout request conflicts or items unavailable." }, { status: 409 });
    const order = data as { id: string; order_number: string; replayed: boolean; total: number; items: Array<{ product_name: string; size_label: string | null; quantity: number; unit_price: number; measurements: Record<string,string>; ai_design_url: string | null }> };
    const orderItems = order.items;
    const subtotal = Number(order.total);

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

    if (!order.replayed && adminWhatsapp && process.env.WHATSAPP_ACCESS_TOKEN) {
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
    if (!order.replayed && sheetWebhook) {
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
