import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json({ error: "AI features are not available in this release." }, { status: 410 });
}
