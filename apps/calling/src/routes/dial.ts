import type { Request, Response } from "express";
import { initiateOutboundCall } from "../providers/plivo/dial.js";
import { activeCallRegistry } from "../session/ActiveCallRegistry.js";
import { metricsCollector } from "../monitoring/metricsCollector.js";
import { isSarvamBulbulV3Speaker } from "../providers/sarvam/voices.js";

// Timestamp tracking to prevent rapid duplicate double-triggers (< 3 seconds)
let lastDialTimestamp = 0;
let lastDialPhone = "";

export async function dialRoute(req: Request, res: Response) {
  const params = { ...req.query, ...req.body };
  const phoneNumber = (params.phoneNumber as string) || (params.to as string) || undefined;
  const clientId = (params.clientId as string) || undefined;
  const contactId = (params.contactId as string) || undefined;
  const campaignId = (params.campaignId as string) || undefined;
  const queueEntryId = (params.queueEntryId as string) || undefined;
  const maxDurationSeconds = params.maxDurationSeconds;
  const instructions = (params.instructions as string) || undefined;
  const rawContext = params.context;
  const configuredGreeting = rawContext?.campaign
    ? undefined
    : (rawContext?.agentSettings?.greeting as string) ||
      (rawContext?.business?.greeting as string) ||
      undefined;
  const rawGreetingText =
    (params.greetingText as string) ||
    (params.greeting as string) ||
    configuredGreeting;
  // Guard: strip accidental test-call opener strings on campaign calls so real persona/brand is used
  const isTestGreetingLeak =
    Boolean(campaignId) &&
    typeof rawGreetingText === "string" &&
    /\bthis is test from\b/i.test(rawGreetingText);
  const greetingText = isTestGreetingLeak ? undefined : rawGreetingText;
  const callbackUrl = process.env.CALLBACK_URL?.trim();
  const recordCall =
    params.recordCall === true ||
    (typeof params.recordCall === "string" && params.recordCall.trim().toLowerCase() === "true");
  const agentSettings = rawContext && typeof rawContext === "object" && !Array.isArray(rawContext)
    ? (rawContext as Record<string, any>).agentSettings
    : undefined;
  const language =
    (typeof params.language === "string" ? params.language : undefined) ||
    (agentSettings && typeof agentSettings.language === "string" ? agentSettings.language : undefined) ||
    undefined;

  if (agentSettings && typeof agentSettings === "object" && !Array.isArray(agentSettings)) {
    if (agentSettings.voiceId && !isSarvamBulbulV3Speaker(agentSettings.voiceId)) {
      return res.status(400).json({
        ok: false,
        error: `Unsupported voiceId for the configured Sarvam Bulbul v3 model: ${String(agentSettings.voiceId)}`,
        code: "UNSUPPORTED_VOICE_ID",
      });
    }
    if (agentSettings.speechRate !== undefined &&
      (typeof agentSettings.speechRate !== "number" || !Number.isFinite(agentSettings.speechRate) || agentSettings.speechRate < 0.8 || agentSettings.speechRate > 1.25)) {
      return res.status(400).json({
        ok: false,
        error: "Agent speechRate must be a number between 0.8 and 1.25.",
        code: "INVALID_SPEECH_RATE",
      });
    }
  }

  // Support structured context passed directly or via business/campaign/contact keys
  const context =
    params.context ||
    (params.business || params.campaign || params.contact
      ? {
          business: params.business,
          campaign: params.campaign,
          contact: params.contact,
          additionalInstructions: instructions,
        }
      : undefined);

  const now = Date.now();

  if (!callbackUrl || !(process.env.WEBHOOK_SECRET?.trim() || process.env.CALLING_WEBHOOK_SECRET?.trim())) {
    return res.status(503).json({
      ok: false,
      error: "CALLBACK_URL and WEBHOOK_SECRET must be configured before outbound calling",
    });
  }

  try {
    const callback = new URL(callbackUrl);
    const production = process.env.NODE_ENV === "production" || Boolean(process.env.RAILWAY_ENVIRONMENT);
    if (
      !["http:", "https:"].includes(callback.protocol) ||
      callback.username ||
      callback.password ||
      (production && callback.protocol !== "https:")
    ) {
      return res.status(503).json({ ok: false, error: "CALLBACK_URL must be a valid HTTPS URL in production" });
    }
  } catch {
    return res.status(503).json({ ok: false, error: "CALLBACK_URL must be a valid HTTP(S) URL" });
  }

  // ── Input validation ────────────────────────────────────────────
  // In production, phoneNumber must be explicitly provided. Silently falling
  // back to MY_TEST_PHONE_NUMBER could cause accidental calls to the dev's phone.
  const isProduction = process.env.NODE_ENV === "production" || process.env.RAILWAY_ENVIRONMENT;
  if (!phoneNumber && isProduction) {
    return res.status(400).json({
      ok: false,
      error: "Missing required field: phoneNumber. You must provide a destination phone number.",
      code: "MISSING_PHONE_NUMBER",
    });
  }

  // Strict E.164 validation: must start with + followed by country code (1-9) and 6-14 digits
  const targetPhone = phoneNumber || (params.to as string) || undefined;
  if (targetPhone && !/^\+[1-9]\d{6,14}$/.test(targetPhone.replace(/[\s\-()]/g, ""))) {
    return res.status(400).json({
      ok: false,
      error: `Invalid phone number format: "${targetPhone}". Expected strict E.164 format with country code (e.g., +91XXXXXXXXXX).`,
      code: "INVALID_PHONE_NUMBER",
    });
  }
  if (
    queueEntryId &&
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(queueEntryId)
  ) {
    return res.status(400).json({ ok: false, error: "Invalid queueEntryId" });
  }
  if (
    maxDurationSeconds !== undefined &&
    (!Number.isInteger(maxDurationSeconds) ||
      typeof maxDurationSeconds !== "number" ||
      maxDurationSeconds < 30 ||
      maxDurationSeconds > 900)
  ) {
    return res.status(400).json({ ok: false, error: "maxDurationSeconds must be an integer between 30 and 900" });
  }

  if (phoneNumber && phoneNumber === lastDialPhone && now - lastDialTimestamp < 3000) {
    return res.status(429).json({
      ok: false,
      error: "Duplicate dial request debounced. Please wait a few seconds before trying again.",
      code: "DEBOUNCED",
    });
  }

  try {
    lastDialTimestamp = now;
    if (phoneNumber) lastDialPhone = phoneNumber;
    metricsCollector.recordCallInitiated(phoneNumber);

    const result = await initiateOutboundCall({
      phoneNumber,
      clientId,
      contactId,
      campaignId,
      queueEntryId,
      maxDurationSeconds: typeof maxDurationSeconds === "number" ? maxDurationSeconds : undefined,
      instructions,
      context,
      greetingText,
      callbackUrl,
      recordCall,
      language,
    });

    res.json(result);
  } catch (err: any) {
    console.error("[dialRoute] Dial error:", err?.message ?? err);

    if (err?.code === "CALL_ALREADY_ACTIVE") {
      return res.status(409).json({
        ok: false,
        error: err.message,
        code: "CALL_ALREADY_ACTIVE",
        existingCall: err.existingCall
          ? {
              requestId: err.existingCall.requestId,
              plivoCallId: err.existingCall.plivoCallId,
              phase: err.existingCall.phase,
              startedAt: err.existingCall.startedAt,
            }
          : undefined,
      });
    }

    metricsCollector.recordCallEnded("failed", 0, err?.message);

    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : "Dial failed",
    });
  }
}

export function activeCallsRoute(_req: Request, res: Response) {
  const active = activeCallRegistry.getAllActive().map((c) => ({
    requestId: c.requestId,
    plivoCallId: c.plivoCallId,
    phoneNumber: c.phoneNumber,
    clientId: c.clientId,
    contactId: c.contactId,
    phase: c.phase,
    startedAt: c.startedAt,
    lastActivityAt: c.lastActivityAt,
  }));

  res.json({
    ok: true,
    count: active.length,
    activeCalls: active,
  });
}
