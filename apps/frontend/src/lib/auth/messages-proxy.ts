import { smsEnabled } from "@/lib/features";
import { NextResponse } from "next/server";
import { getDashboardAuthContext } from "./dashboard-request";

export async function proxyMessages(request: Request, path: string) {
  if (!smsEnabled) return NextResponse.json({ ok: false, error: "Messaging is currently unavailable" }, { status: 404 });
  const auth = await getDashboardAuthContext();
  if (!auth) return NextResponse.json({ ok: false, error: "You must be signed in" }, { status: 401 });
  const base = (process.env.BACKEND_API_URL?.trim() || process.env.NEXT_PUBLIC_API_URL?.trim() || "http://localhost:4000").replace(/\/+$/, "");
  try {
    const response = await fetch(`${base}/api/${path}${new URL(request.url).search}`, {
      method: request.method,
      headers: { Authorization: `Bearer ${auth.accessToken}`, "Content-Type": "application/json" },
      body: request.method === "POST" ? await request.text() : undefined,
      cache: "no-store",
    });
    return NextResponse.json(await response.json().catch(() => ({ ok: false, error: "Invalid service response" })), { status: response.status });
  } catch {
    return NextResponse.json({ ok: false, error: "Messaging service unavailable" }, { status: 502 });
  }
}
