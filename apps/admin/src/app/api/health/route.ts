import { NextRequest, NextResponse } from "next/server";
import { backendBaseUrl, mainAppBaseUrl } from "@/lib/auth/founders";
import { verifyFounderSession } from "@/lib/auth/session";
import type { DependencyCheck, ServiceHealthLevel, SystemHealthResponse } from "@/types/admin";

type BackendReadyPayload = {
  status?: string;
  uptime?: number;
  timestamp?: string;
  error?: string;
  checks?: {
    database?: {
      status?: string;
      latencyMs?: number;
      error?: string;
    };
    supabaseAuth?: {
      status?: string;
    };
  };
};

type ProviderStatusPayload = {
  ok?: boolean;
  overallStatus?: ServiceHealthLevel;
  checkedAt?: string;
  cached?: boolean;
  error?: string;
  plivo?: {
    status: ServiceHealthLevel;
    balance: number | null;
    currency: string;
    isTrial: boolean;
    accountType: string | null;
    trialEndsAt: string | null;
    latencyMs: number;
    error: string | null;
  };
  sarvam?: {
    status: ServiceHealthLevel;
    creditsRemaining: number | null;
    plan: string | null;
    trialEndsAt: string | null;
    balanceEndpointSupported: boolean;
    latencyMs: number;
    error: string | null;
  };
  gemini?: {
    status: ServiceHealthLevel;
    primaryModel: string;
    fallbackModel: string;
    primaryOk: boolean;
    fallbackOk: boolean;
    trialEndsAt: string | null;
    latencyMs: number;
    error: string | null;
  };
};

function describeError(err: unknown): string {
  if (!(err instanceof Error)) return String(err);
  const cause = err.cause as { code?: string; message?: string } | undefined;
  const code = cause?.code || (err as { code?: string }).code;
  if (err.name === "TimeoutError" || err.name === "AbortError" || code === "ETIMEDOUT") {
    return "Request timed out";
  }
  if (code) return `${code}: ${err.message}`;
  return err.message;
}

function worstStatus(statuses: ServiceHealthLevel[]): ServiceHealthLevel {
  if (statuses.includes("down")) return "down";
  if (statuses.includes("degraded")) return "degraded";
  return "ok";
}

export async function GET(request: NextRequest) {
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

  const nowIso = new Date().toISOString();
  const refresh = request.nextUrl.searchParams.get("refresh") === "1";
  const baseUrl = backendBaseUrl();
  const appUrl = mainAppBaseUrl();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()?.replace(/\/+$/, "") || "";
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    "";

  const dependencies: DependencyCheck[] = [];

  // 1. Probe Folio Express Backend (/health/ready)
  let backendReachable = false;
  let backendReadyData: BackendReadyPayload | null = null;

  if (!baseUrl) {
    dependencies.push({
      id: "backend",
      name: "Folio Backend API",
      category: "core",
      status: "down",
      latencyMs: null,
      checkedAt: nowIso,
      summary: "Not configured",
      error: "BACKEND_API_URL is not set in environment variables.",
    });
  } else {
    const startedAt = Date.now();
    try {
      const res = await fetch(`${baseUrl}/health/ready`, {
        method: "GET",
        cache: "no-store",
        signal: AbortSignal.timeout(8_000),
      });
      const latencyMs = Date.now() - startedAt;
      backendReadyData = (await res.json().catch(() => null)) as BackendReadyPayload | null;
      backendReachable = res.status < 500 || Boolean(backendReadyData);

      const readyOk = res.ok && backendReadyData?.status === "ready";
      dependencies.push({
        id: "backend",
        name: "Folio Backend API",
        category: "core",
        status: readyOk ? "ok" : res.status === 503 ? "degraded" : "down",
        latencyMs,
        checkedAt: nowIso,
        summary: readyOk
          ? `HTTP ${res.status} · Ready`
          : `HTTP ${res.status} · ${backendReadyData?.status ?? "Unhealthy"}`,
        details: {
          endpoint: baseUrl,
          uptimeSeconds:
            typeof backendReadyData?.uptime === "number"
              ? Math.round(backendReadyData.uptime)
              : null,
        },
        error: readyOk ? null : backendReadyData?.error || `Backend returned HTTP ${res.status}`,
      });
    } catch (err) {
      dependencies.push({
        id: "backend",
        name: "Folio Backend API",
        category: "core",
        status: "down",
        latencyMs: Date.now() - startedAt,
        checkedAt: nowIso,
        summary: "Unreachable",
        details: { endpoint: baseUrl },
        error: `Failed to reach ${baseUrl}: ${describeError(err)}`,
      });
    }
  }

  // 2. Database (Neon PostgreSQL) via backend readiness check
  const dbCheck = backendReadyData?.checks?.database;
  if (!baseUrl || !backendReachable || !dbCheck) {
    dependencies.push({
      id: "database",
      name: "Database (Neon PostgreSQL)",
      category: "core",
      status: "down",
      latencyMs: null,
      checkedAt: nowIso,
      summary: "Unavailable",
      error: !baseUrl
        ? "Cannot check database without BACKEND_API_URL."
        : "Cannot check database because Folio Backend API is unreachable.",
    });
  } else {
    const connected = dbCheck.status === "connected";
    dependencies.push({
      id: "database",
      name: "Database (Neon PostgreSQL)",
      category: "core",
      status: connected ? "ok" : "down",
      latencyMs: typeof dbCheck.latencyMs === "number" ? dbCheck.latencyMs : null,
      checkedAt: nowIso,
      summary: connected ? "Connected" : "Disconnected",
      error: connected ? null : dbCheck.error || "Database connectivity check failed.",
    });
  }

  // 3 & 4 & 5. Run Supabase Auth probe, Support/SMTP pipeline probe, Main foolioo.app probe,
  // and Upstream Calling Providers probe in parallel.
  const [supabaseResult, supportResult, webAppResult, providersResult] = await Promise.all([
    (async (): Promise<DependencyCheck> => {
      const backendAuthStatus = backendReadyData?.checks?.supabaseAuth?.status;
      if (!supabaseUrl) {
        return {
          id: "auth",
          name: "Auth Service (Supabase)",
          category: "core",
          status: backendAuthStatus === "configured" ? "ok" : "degraded",
          latencyMs: null,
          checkedAt: nowIso,
          summary:
            backendAuthStatus === "configured"
              ? "Backend configured (local URL unset)"
              : "Not configured",
          error: "NEXT_PUBLIC_SUPABASE_URL is not configured on admin.",
        };
      }

      const startedAt = Date.now();
      try {
        const res = await fetch(`${supabaseUrl}/auth/v1/health`, {
          method: "GET",
          headers: supabaseKey ? { apikey: supabaseKey } : undefined,
          cache: "no-store",
          signal: AbortSignal.timeout(6_000),
        });
        const latencyMs = Date.now() - startedAt;
        const ok = res.ok;
        return {
          id: "auth",
          name: "Auth Service (Supabase)",
          category: "core",
          status: ok ? "ok" : "degraded",
          latencyMs,
          checkedAt: nowIso,
          summary: ok ? `HTTP ${res.status} · Healthy` : `HTTP ${res.status}`,
          details: {
            backendAuth: backendAuthStatus ?? "unknown",
          },
          error: ok ? null : `Supabase Auth health returned HTTP ${res.status}`,
        };
      } catch (err) {
        return {
          id: "auth",
          name: "Auth Service (Supabase)",
          category: "core",
          status: "down",
          latencyMs: Date.now() - startedAt,
          checkedAt: nowIso,
          summary: "Unreachable",
          error: describeError(err),
        };
      }
    })(),

    (async (): Promise<DependencyCheck> => {
      if (!baseUrl || !backendReachable) {
        return {
          id: "support-smtp",
          name: "Support & Email Proxy (support@foolioo.app)",
          category: "core",
          status: "down",
          latencyMs: null,
          checkedAt: nowIso,
          summary: "Unavailable",
          error: "Support & SMTP delivery routes are unreachable while backend is down.",
        };
      }

      const startedAt = Date.now();
      try {
        const res = await fetch(`${baseUrl}/api/support/tickets?limit=1&offset=0`, {
          method: "GET",
          headers: { Authorization: `Bearer ${session.accessToken}` },
          cache: "no-store",
          signal: AbortSignal.timeout(8_000),
        });
        const latencyMs = Date.now() - startedAt;
        if (res.ok) {
          return {
            id: "support-smtp",
            name: "Support & Email Proxy (support@foolioo.app)",
            category: "core",
            status: "ok",
            latencyMs,
            checkedAt: nowIso,
            summary: "Support API & ticket store ready",
            error: null,
          };
        }
        const errPayload = (await res.json().catch(() => null)) as { error?: string } | null;
        return {
          id: "support-smtp",
          name: "Support & Email Proxy (support@foolioo.app)",
          category: "core",
          status: "degraded",
          latencyMs,
          checkedAt: nowIso,
          summary: `HTTP ${res.status}`,
          error: errPayload?.error || `Support API returned HTTP ${res.status}`,
        };
      } catch (err) {
        return {
          id: "support-smtp",
          name: "Support & Email Proxy (support@foolioo.app)",
          category: "core",
          status: "down",
          latencyMs: Date.now() - startedAt,
          checkedAt: nowIso,
          summary: "Probe failed",
          error: describeError(err),
        };
      }
    })(),

    (async (): Promise<DependencyCheck> => {
      const startedAt = Date.now();
      try {
        const res = await fetch(appUrl, {
          method: "GET",
          redirect: "manual",
          cache: "no-store",
          signal: AbortSignal.timeout(8_000),
        });
        const latencyMs = Date.now() - startedAt;
        const ok = res.status >= 200 && res.status < 400;
        return {
          id: "main-app",
          name: "Main Web App (foolioo.app)",
          category: "core",
          status: ok ? "ok" : "degraded",
          latencyMs,
          checkedAt: nowIso,
          summary: `HTTP ${res.status} · ${ok ? "Reachable" : "Unexpected status"}`,
          details: { url: appUrl },
          error: ok ? null : `${appUrl} responded with HTTP ${res.status}`,
        };
      } catch (err) {
        return {
          id: "main-app",
          name: "Main Web App (foolioo.app)",
          category: "core",
          status: "down",
          latencyMs: Date.now() - startedAt,
          checkedAt: nowIso,
          summary: "Unreachable",
          details: { url: appUrl },
          error: `Failed to reach ${appUrl}: ${describeError(err)}`,
        };
      }
    })(),

    (async (): Promise<DependencyCheck[]> => {
      if (!baseUrl || !backendReachable) {
        return [
          {
            id: "providers-proxy",
            name: "Voice & AI Providers (Plivo, Sarvam, Gemini)",
            category: "provider",
            status: "down",
            latencyMs: null,
            checkedAt: nowIso,
            summary: "Unavailable",
            error: "Cannot probe upstream providers while Folio Backend API is unreachable.",
          },
        ];
      }

      const startedAt = Date.now();
      try {
        const res = await fetch(
          `${baseUrl}/api/admin/provider-status${refresh ? "?refresh=1" : ""}`,
          {
            method: "GET",
            headers: { Authorization: `Bearer ${session.accessToken}` },
            cache: "no-store",
            signal: AbortSignal.timeout(14_000),
          },
        );
        const totalLatency = Date.now() - startedAt;
        const data = (await res.json().catch(() => null)) as ProviderStatusPayload | null;

        if (!res.ok || !data || data.ok === false) {
          return [
            {
              id: "providers-proxy",
              name: "Voice & AI Providers (Plivo, Sarvam, Gemini)",
              category: "provider",
              status: res.status === 503 ? "degraded" : "down",
              latencyMs: totalLatency,
              checkedAt: nowIso,
              summary: `HTTP ${res.status}`,
              error: data?.error || `Provider status endpoint returned HTTP ${res.status}`,
            },
          ];
        }

        const checkedTimestamp = data.checkedAt || nowIso;
        const providerChecks: DependencyCheck[] = [];

        if (data.plivo) {
          providerChecks.push({
            id: "plivo",
            name: "Plivo Telephony",
            category: "provider",
            status: data.plivo.status,
            latencyMs: data.plivo.latencyMs,
            checkedAt: checkedTimestamp,
            summary:
              data.plivo.balance !== null
                ? `$${data.plivo.balance.toFixed(2)} ${data.plivo.currency} (${data.plivo.isTrial ? "Trial" : data.plivo.accountType || "Production"})`
                : data.plivo.isTrial
                  ? "Trial account"
                  : "Status checked",
            details: {
              balance:
                data.plivo.balance !== null
                  ? `$${data.plivo.balance.toFixed(2)} ${data.plivo.currency}`
                  : "Unavailable",
              account: data.plivo.isTrial ? "Trial" : data.plivo.accountType || "Production",
              cached: Boolean(data.cached),
            },
            error: data.plivo.error,
          });
        }

        if (data.sarvam) {
          providerChecks.push({
            id: "sarvam",
            name: "Sarvam AI (STT & TTS)",
            category: "provider",
            status: data.sarvam.status,
            latencyMs: data.sarvam.latencyMs,
            checkedAt: checkedTimestamp,
            summary:
              data.sarvam.creditsRemaining !== null
                ? `${data.sarvam.creditsRemaining.toLocaleString("en-IN")} credits`
                : data.sarvam.plan || "Live probe verified",
            details: {
              plan: data.sarvam.plan || "Standard",
              cached: Boolean(data.cached),
            },
            error: data.sarvam.error,
          });
        }

        if (data.gemini) {
          providerChecks.push({
            id: "gemini",
            name: "Google Gemini (LLM)",
            category: "provider",
            status: data.gemini.status,
            latencyMs: data.gemini.latencyMs,
            checkedAt: checkedTimestamp,
            summary: `${data.gemini.primaryModel} (${data.gemini.primaryOk ? "OK" : "FAIL"})`,
            details: {
              primary: `${data.gemini.primaryModel} (${data.gemini.primaryOk ? "OK" : "FAIL"})`,
              fallback: `${data.gemini.fallbackModel} (${data.gemini.fallbackOk ? "OK" : "FAIL"})`,
              cached: Boolean(data.cached),
            },
            error: data.gemini.error,
          });
        }

        return providerChecks;
      } catch (err) {
        return [
          {
            id: "providers-proxy",
            name: "Voice & AI Providers (Plivo, Sarvam, Gemini)",
            category: "provider",
            status: "down",
            latencyMs: Date.now() - startedAt,
            checkedAt: nowIso,
            summary: "Probe failed",
            error: describeError(err),
          },
        ];
      }
    })(),
  ]);

  dependencies.push(supabaseResult, supportResult, webAppResult, ...providersResult);

  const coreStatuses = dependencies
    .filter((d) => d.category === "core")
    .map((d) => d.status);
  const overallStatus = worstStatus(
    coreStatuses.length > 0 ? coreStatuses : dependencies.map((d) => d.status),
  );

  const payload: SystemHealthResponse = {
    ok: true,
    overallStatus,
    checkedAt: nowIso,
    backendConfigured: Boolean(baseUrl),
    backendReachable,
    dependencies,
  };

  return NextResponse.json(payload, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
