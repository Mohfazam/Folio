import { GoogleGenAI } from "@google/genai";
import { env } from "../config/env.js";
import { plivoClient } from "../providers/plivo/client.js";
import {
  PRIMARY_MODEL,
  FALLBACK_MODEL,
  buildThinkingConfig,
} from "../providers/gemini/generateReply.js";

export type ProviderStatusLevel = "ok" | "degraded" | "down";

export interface PlivoHealthStatus {
  status: ProviderStatusLevel;
  balance: number | null;
  currency: string;
  isTrial: boolean;
  accountType: string | null;
  autoRecharge: boolean | null;
  trialEndsAt: string | null;
  latencyMs: number;
  error: string | null;
}

export interface SarvamHealthStatus {
  status: ProviderStatusLevel;
  creditsRemaining: number | null;
  plan: string | null;
  trialEndsAt: string | null;
  balanceEndpointSupported: boolean;
  latencyMs: number;
  error: string | null;
}

export interface GeminiHealthStatus {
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
}

export interface ProviderHealthReport {
  overallStatus: ProviderStatusLevel;
  checkedAt: string;
  cached: boolean;
  plivo: PlivoHealthStatus;
  sarvam: SarvamHealthStatus;
  gemini: GeminiHealthStatus;
}

const CACHE_TTL_MS = 60_000;
let cachedReport: { report: ProviderHealthReport; expiresAt: number } | null = null;

function extractErrorMessage(err: unknown): string {
  if (!err) return "Unknown error";
  if (err instanceof Error) return err.message;
  return String(err);
}

async function checkPlivoHealth(): Promise<PlivoHealthStatus> {
  const startedAt = Date.now();
  try {
    const account: any = await (plivoClient.accounts as any).get();
    const latencyMs = Date.now() - startedAt;

    const rawCredits = account?.cashCredits ?? account?.cash_credits ?? account?.credit;
    const balance = rawCredits !== undefined && rawCredits !== null ? Number(rawCredits) : null;
    const accountType = (account?.accountType ?? account?.account_type ?? null) as string | null;
    const isTrial = typeof accountType === "string" ? accountType.toLowerCase().includes("trial") : false;
    const autoRechargeRaw = account?.autoRecharge ?? account?.auto_recharge;
    const autoRecharge = typeof autoRechargeRaw === "boolean" ? autoRechargeRaw : null;

    let status: ProviderStatusLevel = "ok";
    let error: string | null = null;
    if (balance !== null && Number.isFinite(balance)) {
      if (balance <= 0) {
        status = "down";
        error = "Plivo balance is $0.00 — outbound calls will fail.";
      } else if (balance < 5) {
        status = "degraded";
        error = `Low Plivo balance ($${balance.toFixed(2)} remaining).`;
      }
    }

    return {
      status,
      balance: balance !== null && Number.isFinite(balance) ? balance : null,
      currency: "USD",
      isTrial,
      accountType,
      autoRecharge,
      trialEndsAt: process.env.PLIVO_TRIAL_ENDS_AT?.trim() || null,
      latencyMs,
      error,
    };
  } catch (err) {
    return {
      status: "down",
      balance: null,
      currency: "USD",
      isTrial: false,
      accountType: null,
      autoRecharge: null,
      trialEndsAt: process.env.PLIVO_TRIAL_ENDS_AT?.trim() || null,
      latencyMs: Date.now() - startedAt,
      error: extractErrorMessage(err),
    };
  }
}

async function checkSarvamHealth(): Promise<SarvamHealthStatus> {
  const startedAt = Date.now();
  const configuredPlan = process.env.SARVAM_PLAN_NAME?.trim() || null;
  const configuredTrialEnd = process.env.SARVAM_TRIAL_ENDS_AT?.trim() || null;

  try {
    // Attempt balance/subscription lookup first
    const balanceRes = await fetch("https://api.sarvam.ai/user/balance", {
      method: "GET",
      headers: {
        "api-subscription-key": env.sarvamApiKey,
      },
      signal: AbortSignal.timeout(5000),
    });

    if (balanceRes.ok) {
      const data: any = await balanceRes.json().catch(() => ({}));
      const credits =
        typeof data?.credits === "number"
          ? data.credits
          : typeof data?.balance === "number"
            ? data.balance
            : typeof data?.remaining_credits === "number"
              ? data.remaining_credits
              : null;

      let status: ProviderStatusLevel = "ok";
      let error: string | null = null;
      if (credits !== null && credits <= 0) {
        status = "down";
        error = "Sarvam credits exhausted.";
      } else if (credits !== null && credits < 500) {
        status = "degraded";
        error = `Low Sarvam credits (${credits} remaining).`;
      }

      return {
        status,
        creditsRemaining: credits,
        plan: data?.plan ?? data?.tier ?? configuredPlan,
        trialEndsAt: data?.trial_ends_at ?? data?.expires_at ?? configuredTrialEnd,
        balanceEndpointSupported: true,
        latencyMs: Date.now() - startedAt,
        error,
      };
    }

    // If /user/balance is 404/405, verify key & credit availability with a minimal TTS probe
    if (balanceRes.status === 404 || balanceRes.status === 405) {
      const probeRes = await fetch("https://api.sarvam.ai/text-to-speech", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-subscription-key": env.sarvamApiKey,
        },
        body: JSON.stringify({
          inputs: ["Hi"],
          target_language_code: "en-IN",
          speaker: "priya",
          model: "bulbul:v3",
        }),
        signal: AbortSignal.timeout(6000),
      });

      const latencyMs = Date.now() - startedAt;
      if (probeRes.ok) {
        return {
          status: "ok",
          creditsRemaining: null,
          plan: configuredPlan,
          trialEndsAt: configuredTrialEnd,
          balanceEndpointSupported: false,
          latencyMs,
          error: null,
        };
      }

      const errBody = await probeRes.text().catch(() => "");
      return {
        status: "down",
        creditsRemaining: probeRes.status === 402 ? 0 : null,
        plan: configuredPlan,
        trialEndsAt: configuredTrialEnd,
        balanceEndpointSupported: false,
        latencyMs,
        error: `Sarvam TTS probe returned ${probeRes.status}: ${errBody.slice(0, 180)}`,
      };
    }

    const body = await balanceRes.text().catch(() => "");
    return {
      status: "down",
      creditsRemaining: balanceRes.status === 402 ? 0 : null,
      plan: configuredPlan,
      trialEndsAt: configuredTrialEnd,
      balanceEndpointSupported: true,
      latencyMs: Date.now() - startedAt,
      error: `Sarvam returned ${balanceRes.status}: ${body.slice(0, 180)}`,
    };
  } catch (err) {
    return {
      status: "down",
      creditsRemaining: null,
      plan: configuredPlan,
      trialEndsAt: configuredTrialEnd,
      balanceEndpointSupported: false,
      latencyMs: Date.now() - startedAt,
      error: extractErrorMessage(err),
    };
  }
}

async function probeGeminiModel(genAI: GoogleGenAI, model: string): Promise<{ ok: boolean; error: string | null }> {
  try {
    const thinkingConfig = buildThinkingConfig(model);
    await genAI.models.generateContent({
      model,
      config: {
        maxOutputTokens: 1,
        ...(thinkingConfig ? { thinkingConfig } : {}),
      },
      contents: [{ role: "user", parts: [{ text: "hi" }] }],
    });
    return { ok: true, error: null };
  } catch (err) {
    return { ok: false, error: extractErrorMessage(err).slice(0, 220) };
  }
}

async function checkGeminiHealth(): Promise<GeminiHealthStatus> {
  const startedAt = Date.now();
  const genAI = new GoogleGenAI({ apiKey: env.geminiApiKey });

  const [primary, fallback] = await Promise.all([
    probeGeminiModel(genAI, PRIMARY_MODEL),
    probeGeminiModel(genAI, FALLBACK_MODEL),
  ]);

  const latencyMs = Date.now() - startedAt;
  let status: ProviderStatusLevel = "ok";
  let error: string | null = null;

  if (!primary.ok && !fallback.ok) {
    status = "down";
    error = primary.error || fallback.error || "Both primary and fallback Gemini models failed.";
  } else if (!primary.ok) {
    status = "degraded";
    error = `Primary model ${PRIMARY_MODEL} failed (${primary.error}); fallback ${FALLBACK_MODEL} is active.`;
  } else if (!fallback.ok) {
    status = "degraded";
    error = `Fallback model ${FALLBACK_MODEL} failed (${fallback.error}).`;
  }

  return {
    status,
    primaryModel: PRIMARY_MODEL,
    fallbackModel: FALLBACK_MODEL,
    primaryOk: primary.ok,
    fallbackOk: fallback.ok,
    primaryError: primary.error,
    fallbackError: fallback.error,
    trialEndsAt: process.env.GEMINI_TRIAL_ENDS_AT?.trim() || null,
    latencyMs,
    error,
  };
}

export async function getProviderHealthReport(forceRefresh = false): Promise<ProviderHealthReport> {
  const now = Date.now();
  if (!forceRefresh && cachedReport && cachedReport.expiresAt > now) {
    return { ...cachedReport.report, cached: true };
  }

  const [plivo, sarvam, gemini] = await Promise.all([
    checkPlivoHealth(),
    checkSarvamHealth(),
    checkGeminiHealth(),
  ]);

  const levels = [plivo.status, sarvam.status, gemini.status];
  const overallStatus: ProviderStatusLevel = levels.includes("down")
    ? "down"
    : levels.includes("degraded")
      ? "degraded"
      : "ok";

  const report: ProviderHealthReport = {
    overallStatus,
    checkedAt: new Date().toISOString(),
    cached: false,
    plivo,
    sarvam,
    gemini,
  };

  cachedReport = {
    report,
    expiresAt: now + CACHE_TTL_MS,
  };

  return report;
}
