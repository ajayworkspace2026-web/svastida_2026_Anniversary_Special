import { NextResponse } from "next/server";

const REQUIRED_SERVER_CONFIGURATION = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
] as const;

const OPTIONAL_INTEGRATIONS = [
  "GEMINI_API_KEY",
  "AI_PROVIDER_API_KEY",
  "WHATSAPP_ADMIN_NUMBER",
  "WHATSAPP_ACCESS_TOKEN",
  "WHATSAPP_PHONE_NUMBER_ID",
] as const;

export async function GET() {
  const missingRequired = REQUIRED_SERVER_CONFIGURATION.filter((key) => !process.env[key]);
  const missingOptional = OPTIONAL_INTEGRATIONS.filter((key) => !process.env[key]);

  return NextResponse.json({
    ok: true,
    service: "svastida-fashion-store",
    timestamp: new Date().toISOString(),
    configuration: {
      ready: missingRequired.length === 0,
      missingRequired,
      missingOptional,
      message: missingRequired.length
        ? `Missing required server configuration: ${missingRequired.join(", ")}`
        : "Required server configuration is present.",
    },
  });
}
