import { NextResponse } from "next/server";
import { getDashboardAuthContext } from "./dashboard-request";
import { whatsappPreviewEnabled } from "@/lib/config/messaging";

export async function proxyWhatsApp(request: Request, action: "templates" | "send" | "campaign" | "reply" | `campaign/${string}`) {
  if (!whatsappPreviewEnabled) return NextResponse.json({ ok: false, error: "WhatsApp unavailable" }, { status: 404 });
  const auth = await getDashboardAuthContext();
  if (!auth) return NextResponse.json({ ok: false, error: "Sign in again" }, { status: 401 });
  const base = (process.env.BACKEND_API_URL?.trim() || process.env.NEXT_PUBLIC_API_URL?.trim() || "http://localhost:4000").replace(/\/+$/, "");
  try {
    const response = await fetch(`${base}/api/messages/whatsapp/${action}`, { method: request.method, headers: { Authorization: `Bearer ${auth.accessToken}`, "Content-Type": "application/json" }, body: request.method !== "GET" ? await request.text() : undefined, cache: "no-store", signal: AbortSignal.timeout(65000) });
    return NextResponse.json(await response.json(), { status: response.status });
  } catch { return NextResponse.json({ ok: false, error: action !== "templates" ? "Send outcome unknown. Check history before retrying." : "Templates unavailable." }, { status: 502 }); }
}
