"use client";

import { useCallback, useEffect, useState } from "react";

type ProviderStatusLevel = "ok" | "degraded" | "down";

interface ProviderStatusPayload {
  ok: boolean;
  overallStatus?: ProviderStatusLevel;
  checkedAt?: string;
  cached?: boolean;
  error?: string;
  plivo?: {
    status: ProviderStatusLevel;
    balance: number | null;
    currency: string;
    isTrial: boolean;
    accountType: string | null;
    autoRecharge: boolean | null;
    trialEndsAt: string | null;
    latencyMs: number;
    error: string | null;
  };
  sarvam?: {
    status: ProviderStatusLevel;
    creditsRemaining: number | null;
    plan: string | null;
    trialEndsAt: string | null;
    balanceEndpointSupported: boolean;
    latencyMs: number;
    error: string | null;
  };
  gemini?: {
    status: ProviderStatusLevel;
    primaryModel: string;
    fallbackModel: string;
    primaryOk: boolean;
    fallbackOk: boolean;
    primaryError: string | null;
    fallbackError: string | null;
    trialEndsAt: string | null;
    latencyMs: number;
    error: string | null;
  };
}

const STATUS_STYLES: Record<ProviderStatusLevel, { badge: string; label: string }> = {
  ok: {
    badge: "border-[#CDE5D4] bg-[#EFF8F1] text-[#34734B]",
    label: "Operational",
  },
  degraded: {
    badge: "border-[#F0DFB8] bg-[#FFFAEC] text-[#8A6826]",
    label: "Degraded / Low Balance",
  },
  down: {
    badge: "border-[#F0D8D4] bg-[#FFF8F7] text-[#A33A32]",
    label: "Down / Action Required",
  },
};

function formatDate(value: string | null | undefined): string {
  if (!value) return "Not set";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(d);
}

export function AdminSystemHealth() {
  const [data, setData] = useState<ProviderStatusPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadHealth = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const res = await fetch(`/api/admin/provider-status${forceRefresh ? "?refresh=1" : ""}`, {
        method: "GET",
        cache: "no-store",
      });
      const json = (await res.json().catch(() => null)) as ProviderStatusPayload | null;
      setData(json ?? { ok: false, error: `HTTP ${res.status}` });
    } catch (err: any) {
      setData({ ok: false, error: err?.message ?? "Network error" });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadHealth(false);
  }, [loadHealth]);

  const overall = data?.overallStatus ?? (data?.ok ? "ok" : "down");
  const overallStyle = STATUS_STYLES[overall];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#EAE7DE] bg-white p-6 shadow-sm">
        <div>
          <span className={`inline-flex rounded-full border px-3 py-1 font-['Space_Grotesk'] text-[12px] font-bold uppercase tracking-[1px] ${overallStyle.badge}`}>
            {loading ? "Probing Providers..." : overallStyle.label}
          </span>
          <h1 className="mt-3 font-['Newsreader'] text-[34px] leading-tight tracking-[-0.6px] text-[#1B1C18]">
            Upstream Provider Health & Credits
          </h1>
          <p className="mt-1 font-['Space_Grotesk'] text-[14px] text-[#525552]">
            Live status, credit balances, trial expiry, and model availability for Plivo, Sarvam AI, and Google Gemini.
          </p>
          {data?.checkedAt && (
            <p className="mt-2 font-['Space_Grotesk'] text-[12px] text-[#696B62]">
              Last checked: {formatDate(data.checkedAt)} {data.cached ? "(cached 60s)" : "(live probe)"}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => void loadHealth(true)}
          disabled={loading || refreshing}
          className="inline-flex h-10 items-center justify-center rounded-md bg-[#1B1C18] px-5 font-['Space_Grotesk'] text-[14px] font-semibold text-white hover:bg-[#34352F] disabled:opacity-50"
        >
          {refreshing ? "Probing Live..." : "Refresh Live Probe"}
        </button>
      </div>

      {data && !data.ok && (
        <div className="rounded-xl border border-[#F0D8D4] bg-[#FFF8F7] p-4 font-['Space_Grotesk'] text-[14px] text-[#A33A32]">
          Failed to probe calling service: {data.error || "Unknown error"}
        </div>
      )}

      {data?.ok && (
        <div className="grid gap-5 md:grid-cols-3">
          {/* Plivo Card */}
          <div className="rounded-2xl border border-[#EAE7DE] bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-['Space_Grotesk'] text-[16px] font-bold text-[#1B1C18]">Plivo Telephony</h2>
              <span className={`rounded-full border px-2.5 py-0.5 font-['Space_Grotesk'] text-[11px] font-bold uppercase ${STATUS_STYLES[data.plivo?.status ?? "down"].badge}`}>
                {STATUS_STYLES[data.plivo?.status ?? "down"].label}
              </span>
            </div>
            <dl className="mt-4 space-y-2.5 font-['Space_Grotesk'] text-[13px]">
              <div className="flex justify-between">
                <dt className="text-[#696B62]">Balance</dt>
                <dd className="font-semibold text-[#1B1C18]">
                  {data.plivo?.balance !== null && data.plivo?.balance !== undefined
                    ? `$${data.plivo.balance.toFixed(2)} ${data.plivo.currency}`
                    : "Unavailable"}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#696B62]">Plan / Account</dt>
                <dd className="font-medium text-[#1B1C18]">
                  {data.plivo?.isTrial ? "Trial" : data.plivo?.accountType || "Production"}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#696B62]">Auto-Recharge</dt>
                <dd className="text-[#1B1C18]">
                  {data.plivo?.autoRecharge === null ? "Unknown" : data.plivo?.autoRecharge ? "Enabled" : "Disabled"}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#696B62]">Trial Ends</dt>
                <dd className="text-[#1B1C18]">{formatDate(data.plivo?.trialEndsAt)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#696B62]">Latency</dt>
                <dd className="text-[#1B1C18]">{data.plivo?.latencyMs ?? 0} ms</dd>
              </div>
            </dl>
            {data.plivo?.error && (
              <p className="mt-4 rounded-lg border border-[#F0D8D4] bg-[#FFF8F7] p-2.5 font-['Space_Grotesk'] text-[12px] text-[#A33A32]">
                {data.plivo.error}
              </p>
            )}
          </div>

          {/* Sarvam Card */}
          <div className="rounded-2xl border border-[#EAE7DE] bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-['Space_Grotesk'] text-[16px] font-bold text-[#1B1C18]">Sarvam AI (STT & TTS)</h2>
              <span className={`rounded-full border px-2.5 py-0.5 font-['Space_Grotesk'] text-[11px] font-bold uppercase ${STATUS_STYLES[data.sarvam?.status ?? "down"].badge}`}>
                {STATUS_STYLES[data.sarvam?.status ?? "down"].label}
              </span>
            </div>
            <dl className="mt-4 space-y-2.5 font-['Space_Grotesk'] text-[13px]">
              <div className="flex justify-between">
                <dt className="text-[#696B62]">Credits Left</dt>
                <dd className="font-semibold text-[#1B1C18]">
                  {data.sarvam?.creditsRemaining !== null && data.sarvam?.creditsRemaining !== undefined
                    ? data.sarvam.creditsRemaining.toLocaleString("en-IN")
                    : data.sarvam?.balanceEndpointSupported
                      ? "Unavailable"
                      : "Verified via Live Probe"}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#696B62]">Plan</dt>
                <dd className="font-medium text-[#1B1C18]">{data.sarvam?.plan || "Standard / API Key"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#696B62]">Trial Ends</dt>
                <dd className="text-[#1B1C18]">{formatDate(data.sarvam?.trialEndsAt)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#696B62]">Latency</dt>
                <dd className="text-[#1B1C18]">{data.sarvam?.latencyMs ?? 0} ms</dd>
              </div>
            </dl>
            {data.sarvam?.error && (
              <p className="mt-4 rounded-lg border border-[#F0D8D4] bg-[#FFF8F7] p-2.5 font-['Space_Grotesk'] text-[12px] text-[#A33A32]">
                {data.sarvam.error}
              </p>
            )}
          </div>

          {/* Gemini Card */}
          <div className="rounded-2xl border border-[#EAE7DE] bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-['Space_Grotesk'] text-[16px] font-bold text-[#1B1C18]">Google Gemini (LLM)</h2>
              <span className={`rounded-full border px-2.5 py-0.5 font-['Space_Grotesk'] text-[11px] font-bold uppercase ${STATUS_STYLES[data.gemini?.status ?? "down"].badge}`}>
                {STATUS_STYLES[data.gemini?.status ?? "down"].label}
              </span>
            </div>
            <dl className="mt-4 space-y-2.5 font-['Space_Grotesk'] text-[13px]">
              <div className="flex justify-between gap-2">
                <dt className="text-[#696B62]">Primary Model</dt>
                <dd className={`font-semibold ${data.gemini?.primaryOk ? "text-[#34734B]" : "text-[#A33A32]"}`}>
                  {data.gemini?.primaryModel} ({data.gemini?.primaryOk ? "OK" : "FAIL"})
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#696B62]">Fallback Model</dt>
                <dd className={`font-semibold ${data.gemini?.fallbackOk ? "text-[#34734B]" : "text-[#A33A32]"}`}>
                  {data.gemini?.fallbackModel} ({data.gemini?.fallbackOk ? "OK" : "FAIL"})
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#696B62]">Trial Ends</dt>
                <dd className="text-[#1B1C18]">{formatDate(data.gemini?.trialEndsAt)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#696B62]">Latency</dt>
                <dd className="text-[#1B1C18]">{data.gemini?.latencyMs ?? 0} ms</dd>
              </div>
            </dl>
            {data.gemini?.error && (
              <p className="mt-4 rounded-lg border border-[#F0D8D4] bg-[#FFF8F7] p-2.5 font-['Space_Grotesk'] text-[12px] text-[#A33A32]">
                {data.gemini.error}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
