import { NextResponse } from "next/server";

export async function GET() {
  const configuredUrl = process.env.CALLING_SERVICE_URL?.trim();
  const serviceSecret = process.env.CALLING_SERVICE_SECRET?.trim();
  if (!configuredUrl || !serviceSecret) {
    return NextResponse.json(
      {
        ok: false,
        configured: false,
        error: "Calling service URL or credentials are not configured",
        activeCalls: [],
        activeCount: 0,
      },
      { status: 503 }
    );
  }

  const baseUrl = configuredUrl.replace(/\/$/, "");
  const headers = { Authorization: `Bearer ${serviceSecret}` };

  const start = Date.now();
  try {
    const [healthRes, activeRes] = await Promise.all([
      fetch(`${baseUrl}/health`, { signal: AbortSignal.timeout(5000) }),
      fetch(`${baseUrl}/active-calls`, {
        headers,
        signal: AbortSignal.timeout(5000),
      }),
    ]);

    const latencyMs = Date.now() - start;
    const health = healthRes.ok ? await healthRes.json() : null;
    const active = activeRes.ok ? await activeRes.json() : null;

    return NextResponse.json({
      ok: healthRes.ok,
      configured: true,
      engineUrl: baseUrl,
      latencyMs,
      health,
      activeCalls: active?.activeCalls || [],
      activeCount: active?.count ?? 0,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        configured: true,
        engineUrl: baseUrl,
        latencyMs: Date.now() - start,
        error: err instanceof Error ? err.message : "Unreachable",
        activeCalls: [],
        activeCount: 0,
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
