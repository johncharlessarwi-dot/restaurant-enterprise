import { NextRequest, NextResponse } from "next/server";
import { destroySession } from "@/lib/session";
import { isSameOriginMutation } from "@/lib/csrf";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json({ error: "Cross-origin request denied." }, { status: 403 });
  }
  await destroySession();
  return NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
}
