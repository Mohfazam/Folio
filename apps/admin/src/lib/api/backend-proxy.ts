import "server-only";

import { NextResponse } from "next/server";
import { backendBaseUrl } from "@/lib/auth/founders";
import { verifyFounderSession } from "@/lib/auth/session";

export async function proxyFounderBackendRequest(options: {
  path: string;
  method: "GET" | "PATCH" | "POST";
  body?: unknown;
  timeoutMs?: number;
  unreachableMessage: string;
}): Promise<NextResponse> {
  const session = await verifyFounderSession();
  if (!session.ok) {
    return NextResponse.json(
      {
        ok: false,
        error:
          session.reason === "unauthorized"
            ? "Founder access required."
            : "Sign in with an approved founder account.",
      },
      { status: session.reason === "unauthorized" ? 403 : 401 },
    );
  }

  const baseUrl = backendBaseUrl();
  if (!baseUrl) {
    return NextResponse.json(
      { ok: false, error: "BACKEND_API_URL is not configured." },
      { status: 503 },
    );
  }

  try {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${session.accessToken}`,
    };
    if (options.method !== "GET") {
      headers["Content-Type"] = "application/json";
    }

    const response = await fetch(`${baseUrl}${options.path}`, {
      method: options.method,
      headers,
      body: options.method === "GET" ? undefined : JSON.stringify(options.body ?? {}),
      cache: "no-store",
      signal: AbortSignal.timeout(options.timeoutMs ?? 12_000),
    });

    const payload = await response.json().catch(() => null);
    return NextResponse.json(payload ?? { ok: false, error: "Invalid backend response." }, {
      status: response.status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error(`[admin-proxy] ${options.method} ${options.path} failed:`, error);
    return NextResponse.json(
      { ok: false, error: options.unreachableMessage },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
